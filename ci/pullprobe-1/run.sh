#!/bin/bash
# REDS job pullprobe-1 (30 Dec, WS-899 for A0): where the hands-off ground loop comes from - the C172 and the Cub, calm,
# pedal 0, from Jolene's HOME line-up to 25 m/s or 45 s, the propeller's four moments switched by PAR.propFx (the solver's
# own A/B), a flat world for the last case; node only, nothing in the game changed (ci/pullprobe-1/probe.js)
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "pullprobe-1 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd flyDiy
node --check ../ci/pullprobe-1/probe.js >> "$S" 2>&1; echo "CHECK probe | exit $?" >> "$S"
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"; tail -2 "$OUT/build.log" | cut -c1-200 >> "$S"
timeout 2400 node ../ci/pullprobe-1/probe.js . > "$OUT/probe.txt" 2>&1; echo "PROBE | exit $?" >> "$S"
grep -E "^#####|END |DONE probe|Error|at " "$OUT/probe.txt" | head -60 | cut -c1-300 >> "$S"
cd ..; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE pullprobe-1" >> "$S"
