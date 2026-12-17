#!/usr/bin/env python3
"""Load only server coaching settings from an ignored file, without shell expansion."""
import argparse
import os
from pathlib import Path
import re
import runpy

ALLOWED = {'GEMINI_API_KEY', 'GEMINI_MODEL', 'OPENAI_API_KEY', 'OPENAI_MODEL', 'SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'ALLOW_DEV_AI', 'COACH_DEV_PAIRING', 'COACH_PREVIEW_INVITE_ENABLED', 'COACH_USER_DAILY_LIMIT', 'ANALYSIS_USER_DAILY_LIMIT', 'ANALYSIS_UNLIMITED_USER_ID', 'AI_GLOBAL_DAILY_LIMIT'}


def load_settings(path):
    """Parse an allowlist without executing shell syntax or logging credential values."""
    try:
        lines = path.read_text().splitlines()
    except OSError:
        raise SystemExit('Create the ignored coaching env file from tools/replay_analysis/coach.env.example first.') from None
    values = {}
    for line in lines:
        line = line.strip()
        if not line or line.startswith('#'):
            continue
        key, separator, value = line.partition('=')
        key, value = key.strip(), value.strip()
        if not separator or key not in ALLOWED:
            raise SystemExit('Use only documented server settings in the coaching env file.')
        if len(value) >= 2 and value[0] == value[-1] and value[0] in ('"', "'"):
            value = value[1:-1]
        if value:
            values[key] = value
    return values


def validate_provider(values, provider=None):
    gemini = bool(values.get('GEMINI_API_KEY', '').strip() and re.fullmatch(r'[A-Za-z0-9._-]{1,100}', values.get('GEMINI_MODEL', '')))
    openai = bool(values.get('OPENAI_API_KEY', '').strip() and values.get('OPENAI_MODEL', '').strip())
    if provider == 'openai' and not openai:
        raise SystemExit('Breakaway Coach needs OPENAI_API_KEY and OPENAI_MODEL in the ignored coaching env file. ChatGPT subscriptions do not supply API credentials.')
    if not (gemini or openai):
        raise SystemExit('Set GEMINI_API_KEY and GEMINI_MODEL, or OPENAI_API_KEY and OPENAI_MODEL, in the ignored coaching env file first.')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--env-file', type=Path, default=Path('work/replay-service/coach.env.local'))
    parser.add_argument('--provider', choices=['openai'])
    args, server_args = parser.parse_known_args()
    values = load_settings(args.env_file)
    validate_provider(values, args.provider)
    if args.provider == 'openai':
        # Breakaway is available to younger players; its combined launcher uses OpenAI only.
        for key in ('GEMINI_API_KEY', 'GEMINI_MODEL'):
            values.pop(key, None)
            os.environ.pop(key, None)
    os.environ.update(values)
    import sys
    sys.argv = [str(Path(__file__).with_name('server.py')), *server_args]
    runpy.run_path(sys.argv[0], run_name='__main__')


if __name__ == '__main__':
    main()
