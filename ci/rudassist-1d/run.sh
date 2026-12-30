#!/bin/bash
# REDS job rudassist-1d (30 Dec, WS-291 piece 1: the runway direction, the mode and the strength): Pilot's rudder assist on the ground - the syntax of every touched file, the build,
# GATE RUDDERASSIST read whole (OFF = today to the bit, the hands-off take-offs Cub / Jodel / C172 calm and 3 m/s across at
# OFF / LIGHT / FULL, the feet win, the planted rows), then the gate through run_gates --jobs=1 (the door)
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "rudassist-1d HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd flyDiy
for f in src/core/39d_rudder_assist.js tools/_rudderassist_check.js src/viewer/input.js src/viewer/input_panel.js src/viewer/sim_host.js src/viewer/sim_link.js src/viewer/app.js tools/build.js tools/run_gates.js src/core/90_node_exports.js; do
  node --check $f >> "$S" 2>&1; echo "CHECK $f | exit $?" >> "$S"; done
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"; tail -3 "$OUT/build.log" >> "$S"
timeout 1500 node tools/_rudderassist_check.js > "$OUT/gate.txt" 2>&1; echo "GATE | exit $?" >> "$S"; cut -c1-300 "$OUT/gate.txt" >> "$S"
timeout 1500 node tools/run_gates.js --jobs=1 --only=RUDDERASSIST > "$OUT/run_gates.txt" 2>&1; echo "RUNGATES | exit $? | $(grep 'RUDDERASSIST' "$OUT/run_gates.txt" | tail -2 | tr '\n' ' ')" >> "$S"
cd ..; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE rudassist-1d" >> "$S"
