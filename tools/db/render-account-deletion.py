#!/usr/bin/env python3
"""Render opt-in atomic SQL for review; never connects to a database."""
from pathlib import Path
root = Path(__file__).resolve().parents[2]
print('begin;\n' + (root / 'supabase/schemas/account_deletion.sql').read_text() + '\ncommit;')
