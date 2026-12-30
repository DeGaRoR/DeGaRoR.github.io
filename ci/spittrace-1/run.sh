#!/bin/bash
# REDS job spittrace-1 (30 Dec, WS-899 for Engines + A0): swirlnew-3's Spitfire red flag traced (live / -1 / -3, the cap's
# readouts, the wheels' yaw moment) + the Cub with its tail held down to 0.7 Vs; on swirlnew-3 5fa9843a85 + the debug wheel
# readout (claude/pilot-wheeldbg-1, a clean merge); node only
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "spittrace-1 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd flyDiy
for f in src/core/30_solver.js ../ci/spittrace-1/probe.js; do node --check $f >> "$S" 2>&1; echo "CHECK $f | exit $?" >> "$S"; done
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
timeout 1800 node ../ci/spittrace-1/probe.js . > "$OUT/probe.txt" 2>&1; echo "PROBE | exit $?" >> "$S"; cut -c1-300 "$OUT/probe.txt" | head -150 >> "$S"
cd ..; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE spittrace-1" >> "$S"
