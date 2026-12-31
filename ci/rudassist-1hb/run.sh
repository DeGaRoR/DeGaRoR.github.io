#!/bin/bash
# REDS job rudassist-1hb (rudassist-1h's job script made run_gates_long.js itself - it is not in the tree; 31 Dec, WS-291, REDS's restatement): GATE RUDDERASSIST alone through run_gates_long --jobs=1 (its air
# mutants run inside its row A0), then FLIGHTREC and COMMITHYGIENE alone; node --check of the gate first; node only
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "rudassist-1hb HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd flyDiy
for f in tools/_rudderassist_check.js src/core/39d_rudder_assist.js; do node --check $f >> "$S" 2>&1; echo "CHECK $f | exit $?" >> "$S"; done
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
sed 's/1800_000/10800_000/g' tools/run_gates.js > tools/run_gates_long.js; echo "LONG COPY | 10800_000 count $(grep -c 10800_000 tools/run_gates_long.js)" >> "$S"
timeout 10800 node tools/run_gates_long.js --jobs=1 --only=RUDDERASSIST > "$OUT/gate_RUDDERASSIST.txt" 2>&1; echo "RUNGATES_LONG RUDDERASSIST | exit $? | $(grep -m1 "GATE RUDDERASSIST" "$OUT/gate_RUDDERASSIST.txt" | cut -c1-300)" >> "$S"
for g in FLIGHTREC COMMITHYGIENE; do timeout 2400 node tools/run_gates.js --jobs=1 --only=$g > "$OUT/gate_$g.txt" 2>&1; echo "RUNGATES $g | exit $? | $(grep -m1 "GATE $g" "$OUT/gate_$g.txt" | cut -c1-300)" >> "$S"; done
grep -E "^  [0-9A]|^      " "$OUT/gate_RUDDERASSIST.txt" | cut -c1-330 >> "$S"
cd ..; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE rudassist-1hb" >> "$S"
