#!/usr/bin/env python3
"""Explicit-project deployment. Defaults to printing a plan; never reads local secrets."""
import argparse
import json
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
from core import safe_project

ROOT = Path(__file__).resolve().parents[2]
REPLAY_FILES = ('coaching.py', 'coaching_worker.py', 'detector.py', 'worker.py', 'shot_review.py', 'food_image.py', 'target_tracking.py', 'dispatch_gate.py', 'bootstrap_pose.py', 'requirements.txt', 'requirements-joints.txt')
HOSTED_FILES = ('app.py', 'core.py', 'ledger.py', 'worker.py', 'chat.py', 'chat_provider.py', 'chat_worker.py', 'requirements.txt')


def stage(directory):
    directory = Path(directory)
    for folder, files in [('replay_analysis', REPLAY_FILES), ('hosted_analysis', HOSTED_FILES)]:
        target = directory / 'tools' / folder
        target.mkdir(parents=True, exist_ok=True)
        for name in files:
            shutil.copyfile(ROOT / 'tools' / folder / name, target / name)
    shutil.copyfile(Path(__file__).with_name('Dockerfile'), directory / 'Dockerfile')
    (directory / '.dockerignore').write_text('*\n!Dockerfile\n!tools/\n!tools/**\n')
    (directory / '.gcloudignore').write_text('.git\n**/__pycache__\n*.pyc\n')
    return sorted(str(path.relative_to(directory)) for path in directory.rglob('*') if path.is_file())


def commands(args):
    project = safe_project(args.project)
    image = f'{args.region}-docker.pkg.dev/{project}/analysis/worker:{args.tag}'
    service_account = f'breakaway-analysis@{project}.iam.gserviceaccount.com'
    environment = {
        'GOOGLE_CLOUD_PROJECT': project,
        'GEMINI_MODEL': args.model,
    }
    # Only explicit updates: never replace existing media auth/app allowlist/limits.
    if args.auth_ready:
        environment['HOSTED_AUTH_READY'] = 'true'
    if args.app_id:
        environment['FIREBASE_ALLOWED_APP_IDS'] = args.app_id
    if getattr(args, 'chat_ready', False):
        environment['HOSTED_CHAT_READY'] = 'true'
    elif getattr(args, 'chat_disabled', False):
        environment['HOSTED_CHAT_READY'] = 'false'
    for name in ('provider', 'openai_model'):
        value = getattr(args, 'chat_' + name, None)
        if value:
            environment['CHAT_' + name.upper()] = value
    if getattr(args, 'chat_guests', False):
        environment['HOSTED_CHAT_ALLOW_UNATTESTED_GUESTS'] = 'true'
    for name in ('user_daily', 'ip_daily', 'global_daily', 'global_tokens', 'daily_microusd', 'monthly_microusd'):
        value = getattr(args, 'chat_' + name, None)
        if value is not None:
            environment['CHAT_' + name.upper()] = str(value)
    build_account = f'projects/{project}/serviceAccounts/breakaway-build@{project}.iam.gserviceaccount.com'
    build = ['gcloud', 'builds', 'submit', '--project=' + project, '--region=' + args.region,
             '--tag=' + image, '--service-account=' + build_account,
             '--gcs-source-staging-dir=gs://' + project + '-build/source',
             '--gcs-log-dir=gs://' + project + '-build/logs', '--quiet']
    deploy = ['gcloud', 'run', 'deploy', 'breakaway-analysis', '--project=' + project, '--region=' + args.region,
              '--image=' + image, '--service-account=' + service_account, '--allow-unauthenticated',
              '--cpu=1', '--memory=2Gi', '--concurrency=1', '--min=0', '--max=1', '--max-instances=1',
              '--timeout=120s', '--execution-environment=gen2', '--quiet']
    if any('|' in value for value in environment.values()):
        raise ValueError('Unsupported environment delimiter.')
    deploy.append('--update-env-vars=^|^' + '|'.join(name + '=' + value for name, value in environment.items()))
    secrets = []
    if args.secret_version:
        if not str(args.secret_version).isdigit():
            raise ValueError('A pinned numeric secret version is required.')
        secrets.append('GEMINI_API_KEY=breakaway-gemini-key:' + args.secret_version)
    if getattr(args, 'chat_openai_secret_version', None):
        if not str(args.chat_openai_secret_version).isdigit():
            raise ValueError('A pinned numeric chat secret version is required.')
        secrets.append('CHAT_OPENAI_API_KEY=breakaway-openai-coach-key:' + args.chat_openai_secret_version)
    if secrets:
        deploy.append('--update-secrets=' + ','.join(secrets))
    if getattr(args, 'no_traffic', False):
        deploy.append('--no-traffic')
    if getattr(args, 'traffic_tag', None):
        if not re.fullmatch(r'[a-z][a-z0-9-]{0,62}', args.traffic_tag):
            raise ValueError('Use a valid Cloud Run traffic tag.')
        deploy.append('--tag=' + args.traffic_tag)
    return environment, build, deploy


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--project', required=True)
    parser.add_argument('--region', default='us-west1', choices=['us-west1'])
    parser.add_argument('--tag', default='initial')
    parser.add_argument('--model', required=True)
    parser.add_argument('--app-id')
    parser.add_argument('--auth-ready', action='store_true')
    parser.add_argument('--secret-version')
    readiness = parser.add_mutually_exclusive_group()
    readiness.add_argument('--chat-ready', action='store_true')
    readiness.add_argument('--chat-disabled', action='store_true')
    parser.add_argument('--chat-provider', choices=['openai'])
    parser.add_argument('--chat-openai-model', choices=['gpt-6-luna'])
    parser.add_argument('--chat-openai-secret-version')
    parser.add_argument('--chat-guests', action='store_true', help='Explicit bounded lower-trust Expo Go anonymous chat only; never media.')
    parser.add_argument('--chat-user-daily', type=int)
    parser.add_argument('--chat-ip-daily', type=int)
    parser.add_argument('--chat-global-daily', type=int)
    parser.add_argument('--chat-global-tokens', type=int)
    parser.add_argument('--chat-daily-microusd', type=int)
    parser.add_argument('--chat-monthly-microusd', type=int)
    parser.add_argument('--apply', action='store_true')
    parser.add_argument('--no-traffic', action='store_true', help='Create an isolated revision without moving default traffic.')
    parser.add_argument('--traffic-tag', help='Cloud Run tag for the isolated revision URL (distinct from image --tag).')
    args = parser.parse_args()
    if args.auth_ready and (not args.app_id or not args.secret_version):
        parser.error('Ready mode requires an attested app ID and pinned server secret version.')
    environment, build, deploy = commands(args)
    from chat import ChatLimits
    ChatLimits(**{name: getattr(args, 'chat_' + name) for name in ('user_daily', 'ip_daily', 'global_daily', 'global_tokens', 'daily_microusd', 'monthly_microusd')
                  if getattr(args, 'chat_' + name) is not None})
    if args.chat_ready and not (args.chat_provider and args.chat_openai_model and args.chat_openai_secret_version):
        parser.error('Chat activation requires an explicit reviewed provider/model and pinned separate server secret.')
    if args.chat_guests and not args.chat_ready:
        parser.error('--chat-guests requires explicit --chat-ready.')
    with tempfile.TemporaryDirectory(prefix='breakaway-build-') as context:
        manifest = stage(context)
        print(json.dumps({'project': args.project, 'runtime_updates': environment, 'preserves_existing_runtime_env_and_secrets': True,
                          'media_auth_update': 'enabled_by_flag' if args.auth_ready else 'existing_value_preserved',
                          'source_manifest': manifest, 'build': build, 'deploy': deploy}, indent=2))
        if not args.apply:
            return
        description = subprocess.check_output(['gcloud', 'projects', 'describe', args.project, '--format=json'], text=True)
        if json.loads(description).get('name') != 'Breakaway Analysis':
            raise SystemExit('Refusing deployment outside the explicitly named Breakaway Analysis project.')
        subprocess.run(build + [context], check=True)
        collections = [] if args.chat_ready and not args.auth_ready else ['analysis_jobs', 'analysis_results', 'analysis_usage', 'analysis_pose_usage']
        if args.chat_ready:
            collections += ['chat_jobs', 'chat_results', 'chat_usage']
        for collection in collections:
            subprocess.run(['gcloud', 'firestore', 'fields', 'ttls', 'update', 'expires_at',
                            '--collection-group=' + collection, '--database=(default)',
                            '--enable-ttl', '--async', '--project=' + args.project, '--quiet'], check=True)
        subprocess.run(deploy, check=True)


if __name__ == '__main__':
    main()
