#!/usr/bin/env python3
"""Runs the shared knowledge ladder's own load oracle (expected_load in the ladder prototype's checks.py) over every
load decision the hive map's checks make, and reports any disagreement. Synthetic data only.

  LOAD_CASES=/tmp/load-cases.json node checks.js
  python3 ladder_crosscheck.py /tmp/load-cases.json path/to/knowledge-ladder/checks.py
"""
import importlib.util
import json
import sys
from collections import Counter


sys.dont_write_bytecode = True               # leave no __pycache__ beside the ladder's checks.py


def main(cases_path, ladder_checks):
    spec = importlib.util.spec_from_file_location("ladder_checks", ladder_checks)
    ladder = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ladder)          # defines functions and tables; runs nothing (main() is guarded)
    data = json.load(open(cases_path))
    bad, seen = [], Counter()
    for w in data["worlds"]:
        st = {"principals": w["principals"], "spaces": w["spaces"], "positions": w["positions"], "at": w["at"],
              "_reads": {tuple(x) for x in w["reads"]}, "_src": {tuple(x) for x in w["src"]},
              "_instruct": {(k, f): m for k, f, m in w["instruct"]}}
        pos = {p["version"]: p for p in st["positions"]}
        for caller, version, cc, load, code in w["decisions"]:
            want = ladder.expected_load(st, caller, pos[version], cc)
            seen[want[1]] += 1
            if (load, code) != want:
                bad.append(f"{w['variant']} t={w['t']} {caller} {version} {cc}: map {code}, ladder {want[1]}")
    total = sum(seen.values())
    print(f"{total} load decisions in {len(data['worlds'])} world snapshots; {total - len(bad)} match the ladder's oracle")
    for k, v in seen.most_common():
        print(f"  {k}: {v}")
    for b in bad[:20]:
        print("MISMATCH", b)
    return 1 if bad or not total else 0


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    sys.exit(main(sys.argv[1], sys.argv[2]))
