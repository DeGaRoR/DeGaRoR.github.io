#!/bin/bash
# REDS job travelprobe-3 (30 Dec, WS-899 for A0): the try page's checks and the real-travel probe - node --check of every file
# the rudder assist and ?travel=real touch, the build, GATE RUDDERASSIST whole, GATE FLIGHTREC through run_gates, then
# ci/travelprobe-3/probe.js: the C172 and the Cub, today's authority against real travel - (a) the flare, (b) the roll,
# (c) the crosswind take-off with the assist, (a) also at a forward CG; node only, nothing in the game changed by the probe
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "travelprobe-3 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd flyDiy
for f in src/core/39d_rudder_assist.js tools/_rudderassist_check.js src/viewer/input.js src/viewer/input_panel.js src/viewer/sim_host.js src/viewer/sim_link.js src/viewer/app.js tools/build.js tools/run_gates.js src/core/90_node_exports.js ../ci/travelprobe-3/probe.js; do
  node --check $f >> "$S" 2>&1; echo "CHECK $f | exit $?" >> "$S"; done
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"; tail -2 "$OUT/build.log" | cut -c1-200 >> "$S"
RA_TRACE=1 timeout 2400 node tools/_rudderassist_check.js > "$OUT/gate.txt" 2>&1; echo "GATE RUDDERASSIST | exit $?" >> "$S"; grep -v "^      trace" "$OUT/gate.txt" | cut -c1-300 >> "$S"
timeout 2400 node tools/run_gates.js --jobs=1 --only=FLIGHTREC > "$OUT/run_gates_flightrec.txt" 2>&1; echo "RUNGATES FLIGHTREC | exit $? | $(grep 'FLIGHTREC' "$OUT/run_gates_flightrec.txt" | tail -2 | tr '\n' ' ' | cut -c1-300)" >> "$S"
timeout 2400 node ../ci/travelprobe-3/probe.js . > "$OUT/probe.txt" 2>&1; echo "PROBE | exit $?" >> "$S"; cut -c1-300 "$OUT/probe.txt" | head -80 >> "$S"
cd ..; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE travelprobe-3" >> "$S"
