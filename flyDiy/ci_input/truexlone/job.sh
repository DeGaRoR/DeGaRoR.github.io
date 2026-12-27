#!/usr/bin/env bash
# ci input truex-lone-1 (not for merging): the two truexg-2a card gates with no verdict, run ALONE on the T-RUEX ready
# itself (claude/ready/planes-truex-2-1 a7f8b74c38, master d33acdc92a + T-RUEX): DERIVED (one of 18 shards cut at its
# 1800 s timeout beside another lane) and PARKED (OOM-killed beside a DERIVED shard). --jobs=1, nothing else running.
# From flyDiy/: bash ci_input/truexlone/job.sh <out>
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
st "HEAD $(git rev-parse HEAD)"
node tools/build.js > "$OUT/build.txt" 2>&1; st "build exit $?"
for g in PARKED DERIVED; do
  node tools/run_gates.js --no-build --only=$g --jobs=1 > "$OUT/gate_$g.txt" 2>&1; st "$g exit $?"
done
{ echo "DONE truex-lone-1"; cat "$OUT/steps.txt"; echo
  for g in PARKED DERIVED; do echo "== $g"; grep -E "^GATE [A-Z]+: |^$g +(PASS|FAIL)" "$OUT/gate_$g.txt" | sort | uniq -c; grep -hE "^ *FAIL" "$OUT/gate_$g.txt" | cut -c1-300 | head -20; done
  echo DONE-SUM; } > "$OUT/summary.txt"
