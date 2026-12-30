#!/bin/bash
# REDS job spitnose-2 (30 Dec, A0): why the user's Spitfire card stands on its nose at full power - by hand (W d vs T h on
# the brakes) and flown (Engines' harness stick 0 / back; the real take-off setting 1,175 hp, 3,357 kg, stick back / 0);
# today's game (the Brutus-5 final + the debug wheel readout, claude/pilot-wheeldbg-1); node only
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "spitnose-2 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd flyDiy
node --check ../ci/spitnose-2/probe.js >> "$S" 2>&1; echo "CHECK probe | exit $?" >> "$S"
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
timeout 1200 node ../ci/spitnose-2/probe.js . > "$OUT/probe.txt" 2>&1; echo "PROBE | exit $?" >> "$S"; cut -c1-300 "$OUT/probe.txt" | head -140 >> "$S"
cd ..; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE spitnose-2" >> "$S"
