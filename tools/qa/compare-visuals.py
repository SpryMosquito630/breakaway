#!/usr/bin/env python3
"""Compare reviewed PNG hashes and semantic metrics without third-party dependencies.
Usage: python3 tools/qa/compare-visuals.py MANIFEST CANDIDATE_DIR METRICS_JSON
Never updates a manifest. A changed PNG needs human visual review; exact hashes are
intentionally strict and may change with browser/font/platform versions.
"""
import hashlib
import json
from pathlib import Path
import sys

manifest_path, candidate, metrics_path = map(Path, sys.argv[1:])
manifest = json.loads(manifest_path.read_text())
metrics = json.loads(metrics_path.read_text())
failures = []
if metrics.get("sourceFingerprintStable") is False:
    failures.append("Sources changed during capture; repeat the matrix")
expected = {row['name']: row for row in manifest['captures']}
actual = {row['name']: row for row in metrics['results']}
for name, golden in expected.items():
    image = candidate / f'{name}.png'
    if not image.is_file():
        failures.append(f'{name}: missing image')
    elif hashlib.sha256(image.read_bytes()).hexdigest() != golden['sha256']:
        failures.append(f'{name}: pixels changed; review required')
    row = actual.get(name)
    if row is None:
        failures.append(f'{name}: missing semantic metrics')
        continue
    for field in ['documentOverflow', 'overflow', 'undersized', 'unnamed', 'contrast']:
        if row.get(field):
            failures.append(f'{name}: {field}: {row[field]}')
    if row.get('videoCount'):
        failures.append(f'{name}: unexpected media player mounted')
for name in actual.keys() - expected.keys():
    failures.append(f'{name}: unreviewed capture')
if metrics.get('consoleErrors'):
    failures.append(f"Browser errors: {metrics['consoleErrors']}")
print(json.dumps({'status': 'review-required' if failures else 'pass', 'captures': len(expected), 'failures': failures}, indent=2))
sys.exit(bool(failures))
