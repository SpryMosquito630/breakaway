"""One bounded worker handshake: preflight first, atomic reservation, provider last."""
import selectors
import os
import subprocess
import sys
import time

READY = 'BREAKAWAY_AI_READY_V1'
PERMIT = 'BREAKAWAY_AI_DISPATCH_V1'


class CachedResult(Exception):
    def __init__(self, value):
        self.value = value


def before_provider():
    print(READY, flush=True)
    if sys.stdin.readline().strip() != PERMIT:
        raise RuntimeError('AI dispatch was not authorized.')


def run_worker(command, timeout, reserve):
    deadline = time.monotonic() + timeout
    process = subprocess.Popen(command + ['--dispatch-gate'], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                               stderr=subprocess.DEVNULL)
    try:
        with selectors.DefaultSelector() as selector:
            selector.register(process.stdout, selectors.EVENT_READ)
            line = b''
            while b'\n' not in line:
                events = selector.select(max(0, deadline - time.monotonic()))
                if not events:
                    raise subprocess.TimeoutExpired(command, timeout)
                chunk = os.read(process.stdout.fileno(), 256)
                if not chunk: break
                line += chunk
                if len(line) > 128:
                    raise RuntimeError('Invalid AI worker handshake.')
        if line == (READY + '\n').encode():
            reserve()
            if time.monotonic() >= deadline:
                raise subprocess.TimeoutExpired(command, timeout)
            process.stdin.write((PERMIT + '\n').encode())
            process.stdin.flush()
        elif line:
            raise RuntimeError('Invalid AI worker handshake.')
        process.communicate(timeout=max(.01, deadline - time.monotonic()))
        return process.returncode
    finally:
        if process.poll() is None:
            process.kill()
        process.wait()
        if process.stdin: process.stdin.close()
        if process.stdout: process.stdout.close()
