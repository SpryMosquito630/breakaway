#!/usr/bin/env python3
"""Check a disposable canonical copy; never alter local sync duplicates or source files."""
import json
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

def main():
    listed = subprocess.check_output(
        ["git", "ls-files", "-c", "-o", "--exclude-standard", "-z"], cwd=ROOT
    ).decode().split("\0")
    with tempfile.TemporaryDirectory(prefix="breakaway-canonical-") as temp:
        dest = Path(temp)
        copied = 0
        for relative in sorted(set(listed)):
            if not relative:
                continue
            path = Path(relative)
            if path.parts[0] in {"node_modules", "output", "outputs", "work", ".expo", ".playwright-cli", "ios", "android"}:
                continue
            if any(" 2." in part for part in path.parts):
                continue
            source = ROOT / path
            if not source.is_file() or source.is_symlink():
                continue
            target = dest / path
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source, target)
            copied += 1
        (dest / "node_modules").symlink_to(ROOT / "node_modules", target_is_directory=True)
        tests = [str(p.relative_to(dest)) for p in sorted((dest / "tests").glob("*.test.ts"))]
        commands = [
            [str(dest / "node_modules/.bin/tsc"), "--noEmit", "--pretty", "false"],
            [str(dest / "node_modules/.bin/tsx"), "--test", "--test-concurrency=4", *tests],
        ]
        format_files = sorted({
            *[str(p.relative_to(dest)) for p in dest.glob("*.json")],
            *[str(p.relative_to(dest)) for p in dest.glob("*.js")],
            *[str(p.relative_to(dest)) for folder in ["src", "tests"] for p in (dest / folder).rglob("*") if p.suffix in {".ts", ".tsx"}],
            *[str(p.relative_to(dest)) for p in (dest / "tools").rglob("*.cjs")],
            "App.tsx", "index.ts",
        })
        commands.append([str(dest / "node_modules/.bin/prettier"), "--check", *format_files])
        logs = ROOT / "work/canonical-check"
        logs.mkdir(parents=True, exist_ok=True)
        results = []
        for name, command in zip(["typecheck", "tests", "format"], commands):
            result = subprocess.run(command, cwd=dest, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
            (logs / f"{name}.log").write_text(result.stdout)
            results.append({"check": name, "exitCode": result.returncode})
            print(f"{name}: {'PASS' if result.returncode == 0 else 'FAIL'}", flush=True)
            print(result.stdout[-1800:], flush=True)
        report = {"source": str(ROOT), "copiedFiles": copied, "testFiles": len(tests), "excluded": ["unchanged sync copies named * 2.*", "ignored/generated paths", "symlinks"], "results": results}
        (logs / "result.json").write_text(json.dumps(report, indent=2) + "\n")
        return int(any(r["exitCode"] for r in results))

if __name__ == "__main__":
    raise SystemExit(main())
