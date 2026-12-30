#!/bin/bash
# REDS job wheelloop-3 (30 Dec, WS-899 for Engines + A0): the hands-off swing's moments - the fin's and every wheel's side
# force about the CG - on the C172 and the Cub, swirl as is and new (the pair 8c23bbe1d5 + the debug wheel readout
# claude/pilot-wheeldbg-1); node only
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "wheelloop-3 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd flyDiy
for f in src/core/30_solver.js ../ci/wheelloop-3/probe.js; do node --check $f >> "$S" 2>&1; echo "CHECK $f | exit $?" >> "$S"; done
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
timeout 1800 node ../ci/wheelloop-3/probe.js . > "$OUT/probe.txt" 2>&1; echo "PROBE | exit $?" >> "$S"; cut -c1-330 "$OUT/probe.txt" | head -90 >> "$S"
cd ..; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE wheelloop-3" >> "$S"
