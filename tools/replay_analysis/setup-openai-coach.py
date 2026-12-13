#!/usr/bin/env python3
"""One-use, loopback-only OpenAI credential entry. Never contacts a provider."""
import argparse
import hmac
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import tempfile
import time

ROOT = Path(__file__).resolve().parents[2]
ENV_FILE = ROOT / 'work/replay-service/coach.env.local'
DEFAULT_MODEL = 'gpt-6-luna'
MAX_BODY = 4096


def save_settings(path, api_key, model=DEFAULT_MODEL):
    """Atomically replace only two allowlisted fields; preserve other lines verbatim."""
    if not isinstance(api_key, str) or not re.fullmatch(r'sk-[A-Za-z0-9_-]{20,509}', api_key):
        raise ValueError('Paste the complete OpenAI secret API key.')
    if not re.fullmatch(r'[A-Za-z0-9._-]{1,100}', model):
        raise ValueError('The configured model is invalid.')
    if path.is_symlink() or any(parent.is_symlink() for parent in path.parents):
        raise ValueError('Use a regular local credential file, not a symbolic link.')
    original = path.read_text() if path.exists() else ''
    replacements = {'OPENAI_API_KEY': api_key, 'OPENAI_MODEL': model}
    updated, seen = [], set()
    for line in original.splitlines(keepends=True):
        key = line.partition('=')[0].strip()
        if key in replacements:
            if key not in seen:
                updated.append(key + '=' + replacements[key] + '\n')
                seen.add(key)
        else:
            updated.append(line)
    if updated and not updated[-1].endswith(('\n', '\r')):
        updated[-1] += '\n'
    updated.extend(key + '=' + value + '\n' for key, value in replacements.items() if key not in seen)
    path.parent.mkdir(parents=True, exist_ok=True)
    descriptor, temporary = tempfile.mkstemp(prefix='.coach-setup-', dir=path.parent)
    try:
        with os.fdopen(descriptor, 'w') as target:
            os.fchmod(target.fileno(), 0o600)
            target.write(''.join(updated))
            target.flush()
            os.fsync(target.fileno())
        os.replace(temporary, path)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


class SetupServer(HTTPServer):
    def __init__(self, path=ENV_FILE, port=0, lifetime=1200):
        super().__init__(('127.0.0.1', port), SetupHandler)
        self.env_file = path
        self.csrf = secrets.token_urlsafe(32)
        self.saved = False
        self.expires = time.monotonic() + lifetime
        self.timeout = 1
        self.origin = 'http://127.0.0.1:' + str(self.server_port)

    def get_request(self):
        connection, address = super().get_request()
        connection.settimeout(3)
        return connection, address

    def handle_error(self, _request, _address):
        pass  # A disconnected browser must not produce request diagnostics.


class SetupHandler(BaseHTTPRequestHandler):
    def log_message(self, *_args):
        pass  # Never log URLs, headers, request bodies, or credentials.

    def reply(self, status, content, content_type='application/json', nonce=None):
        payload = content.encode() if isinstance(content, str) else json.dumps(content).encode()
        self.send_response(status)
        self.send_header('Content-Type', content_type)
        self.send_header('Content-Length', str(len(payload)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('X-Frame-Options', 'DENY')
        self.send_header('Content-Security-Policy', "default-src 'none'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; " + ("script-src 'nonce-" + nonce + "'; style-src 'nonce-" + nonce + "'" if nonce else "script-src 'none'"))
        self.send_header('Connection', 'close')
        self.end_headers()
        self.wfile.write(payload)
        self.close_connection = True

    def allowed(self):
        return (self.client_address[0] == '127.0.0.1'
                and self.headers.get_all('Host') == [self.server.origin.removeprefix('http://')]
                and not self.server.saved and time.monotonic() < self.server.expires)

    def do_GET(self):
        if not self.allowed():
            return self.reply(403, {'error': 'This setup request is unavailable.'})
        if self.path != '/setup':
            return self.reply(404, {'error': 'Open the printed setup address.'})
        nonce = secrets.token_urlsafe(24)
        page = '''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Connect OpenAI Coach</title>
<style nonce="NONCE">body{font:18px/1.55 system-ui;background:#f6f5f1;color:#20231f;max-width:560px;margin:12vh auto;padding:24px}h1{font-size:32px;line-height:1.15}label{display:block;margin:28px 0 8px}input,button{font:inherit;box-sizing:border-box;width:100%;padding:14px;border:1px solid #aaa;border-radius:8px}button{margin-top:16px;background:#243d2d;color:white;cursor:pointer}p{color:#4d554e}#status{min-height:28px}</style>
<main><h1>Connect OpenAI Coach</h1><p>Paste your secret API key below. This page saves it only on this Mac for the local Coach server.</p><form id="form" autocomplete="off"><label for="key">OpenAI secret key</label><input id="key" type="password" autocomplete="new-password" spellcheck="false" autocapitalize="none" required maxlength="512"><button id="save">Save key on this Mac</button></form><p id="status" role="status" aria-live="polite"></p><p>This step makes no AI request. The setup page closes its connection after saving.</p></main>
<script nonce="NONCE">const form=document.getElementById('form'),field=document.getElementById('key'),status=document.getElementById('status'),button=document.getElementById('save');
form.addEventListener('submit',async event=>{event.preventDefault();button.disabled=true;let value=field.value.trim();field.value='';status.textContent='Saving locally…';try{const pending=fetch('/save',{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json','X-CSRF-Token':'CSRF'},body:JSON.stringify({apiKey:value})});value='';const response=await pending;const result=await response.json();if(!response.ok)throw Error(result.error||'Could not save.');form.remove();status.textContent='Saved on this Mac. You can close this tab and return to Codex.';}catch(error){value='';field.value='';status.textContent=error.message==='Failed to fetch'?'Setup expired or disconnected. Return to Codex for a fresh page.':error.message;button.disabled=false;}});window.addEventListener('pagehide',()=>{field.value=''});</script></html>'''
        self.reply(200, page.replace('NONCE', nonce).replace("'CSRF'", repr(self.server.csrf)), 'text/html; charset=utf-8', nonce)

    def do_POST(self):
        if (not self.allowed() or self.path != '/save'
                or self.headers.get_all('Origin') != [self.server.origin]
                or len(self.headers.get_all('X-CSRF-Token') or []) != 1
                or not hmac.compare_digest(self.headers.get('X-CSRF-Token', ''), self.server.csrf)
                or self.headers.get('Content-Type') != 'application/json'
                or self.headers.get('Transfer-Encoding') is not None):
            return self.reply(403, {'error': 'This setup request is unavailable.'})
        lengths = self.headers.get_all('Content-Length') or []
        if len(lengths) != 1 or not lengths[0].isdigit() or not 0 < int(lengths[0]) <= MAX_BODY:
            return self.reply(413, {'error': 'Paste only the secret key.'})
        try:
            data = json.loads(self.rfile.read(int(lengths[0])))
            if not isinstance(data, dict) or set(data) != {'apiKey'}:
                raise ValueError('Paste only the secret key.')
            save_settings(self.server.env_file, data['apiKey'])
        except (ValueError, TypeError, UnicodeError):
            return self.reply(400, {'error': 'Paste the complete OpenAI secret API key.'})
        except OSError:
            return self.reply(500, {'error': 'Could not save the local credential file. Return to Codex.'})
        self.server.saved = True
        self.reply(200, {'saved': True})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=0)
    args = parser.parse_args()
    ignored = subprocess.run(['git', 'check-ignore', '--quiet', str(ENV_FILE)], cwd=ROOT, capture_output=True)
    if ignored.returncode:
        raise SystemExit('The local credential file must be ignored by Git before setup.')
    with SetupServer(port=args.port) as server:
        print('Open this address on this Mac: ' + server.origin + '/setup', flush=True)
        while not server.saved and time.monotonic() < server.expires:
            server.handle_request()
        print('OpenAI key saved locally; setup closed.' if server.saved else 'Setup expired; nothing saved.', flush=True)


if __name__ == '__main__':
    main()
