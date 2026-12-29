#!/usr/bin/env python3
"""Fail when any QA area scores below the previous baseline."""
import json
import sys
from pathlib import Path

baseline = json.loads(Path(sys.argv[1]).read_text())
latest = json.loads(Path(sys.argv[2]).read_text())
prev = baseline["scores"]
now = latest["scores"]
failed = []
for area, old in prev.items():
    score = now.get(area)
    print(f"{area}: previous {old}, now {score}")
    if score is None:
        failed.append(f"{area}: score missing")
    elif old is not None and score < old:
        failed.append(f"{area}: {score} is below previous {old}")
if failed:
    print("QA gate dropped:")
    for line in failed:
        print(" -", line)
    sys.exit(1)
print("QA gate held or improved in every area.")
