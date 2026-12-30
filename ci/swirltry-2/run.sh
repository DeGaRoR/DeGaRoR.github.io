#!/bin/bash
# REDS job swirltry-2 (30 Dec, WS-899 for A0): the PAIR - Engines' ?swirl=new (FLYDIY_SWIRL=new, read at makeSim) with the
# rudder assist and the real travel (claude/pilot-swirltry-2 = rudassist-1f + swirlnew-1): the hands-off engine-pull probe
# (pullprobe-1's a-h, the fin's own yaw printed, finShare at 1 s) and the real-travel probe (travelprobe-2's: today and real travel, (c) the
# crosswind = the user's pair under real travel), both under swirl=new; node only
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "swirltry-2 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd flyDiy
for f in src/core/30_solver.js src/core/39d_rudder_assist.js src/viewer/app.js src/viewer/input.js src/viewer/sim_link.js src/viewer/sim_host.js tools/run_gates.js ../ci/swirltry-2/pull.js ../ci/swirltry-2/travel.js; do
  node --check $f >> "$S" 2>&1; echo "CHECK $f | exit $?" >> "$S"; done
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"; tail -2 "$OUT/build.log" | cut -c1-200 >> "$S"
FLYDIY_SWIRL=new timeout 2400 node ../ci/swirltry-2/pull.js . > "$OUT/pull_new.txt" 2>&1; echo "PULL swirl=new | exit $?" >> "$S"
grep -E "^#####|END |DONE probe|Error" "$OUT/pull_new.txt" | head -40 | cut -c1-300 >> "$S"
FLYDIY_SWIRL=new timeout 2400 node ../ci/swirltry-2/travel.js . > "$OUT/travel_new.txt" 2>&1; echo "TRAVEL swirl=new | exit $?" >> "$S"
cut -c1-300 "$OUT/travel_new.txt" | head -80 >> "$S"
cd ..; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE swirltry-2" >> "$S"
