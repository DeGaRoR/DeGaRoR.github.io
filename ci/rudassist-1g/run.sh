#!/bin/bash
# REDS job rudassist-1g (31 Dec, WS-291): 1g's gate (the heading's limit at the strength) through run_gates --jobs=1,
# + node --check of the assist's files and FLIGHTREC; node only
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "rudassist-1g HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd flyDiy
for f in src/core/39d_rudder_assist.js tools/_rudderassist_check.js src/viewer/input.js src/viewer/input_panel.js src/viewer/sim_host.js src/viewer/sim_link.js src/viewer/app.js tools/run_gates.js; do node --check $f >> "$S" 2>&1; echo "CHECK $f | exit $?" >> "$S"; done
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
for g in RUDDERASSIST FLIGHTREC; do timeout 2400 node tools/run_gates.js --jobs=1 --only=$g > "$OUT/gate_$g.txt" 2>&1; echo "RUNGATES $g | exit $? | $(grep -m1 "GATE $g" "$OUT/gate_$g.txt" | cut -c1-300)" >> "$S"; done
grep -E "FAIL|^  2c|^  3 |^  A0|Jodel calm" -A4 "$OUT/gate_RUDDERASSIST.txt" | cut -c1-260 | head -40 >> "$S"
cd ..; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE rudassist-1g" >> "$S"
