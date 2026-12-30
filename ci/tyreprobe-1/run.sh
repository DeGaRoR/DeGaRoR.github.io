#!/bin/bash
# REDS job tyreprobe-1 (30 Dec, WS-901 for A0): do the tyres give their stiffness at walking pace - the C172 rolled at 2 / 5 /
# 10 / 20 m/s with a 460 N m couple, the solver's own per-wheel readout (PAR.wheelDbg, debug only, this branch); node only
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "tyreprobe-1 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd flyDiy
for f in src/core/30_solver.js ../ci/tyreprobe-1/probe.js; do node --check $f >> "$S" 2>&1; echo "CHECK $f | exit $?" >> "$S"; done
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"; tail -2 "$OUT/build.log" | cut -c1-200 >> "$S"
timeout 1200 node ../ci/tyreprobe-1/probe.js . > "$OUT/probe.txt" 2>&1; echo "PROBE | exit $?" >> "$S"; cut -c1-330 "$OUT/probe.txt" | head -80 >> "$S"
cd ..; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE tyreprobe-1" >> "$S"
