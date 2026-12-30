#!/bin/bash
# REDS job swirltry-6 (WS-899): the pair's four probes under FLYDIY_SWIRL=new (claude/ready/swirlnew-6 7e1a23bc62): hands-off pull (a-h + fin yaw +
# finShare), real travel (flare / roll / crosswind), wash1 (Twin Otter, boomed push-pull, C172 + mirror), wash2 (plain
# push-pull centreline fin + the stock single); wash1/wash2 fly swirl as is AND new themselves; node only
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "swirltry-6 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd flyDiy
for f in src/core/30_solver.js src/core/39d_rudder_assist.js src/viewer/app.js src/viewer/input.js tools/run_gates.js ../ci/swirltry-6/*.js; do node --check $f >> "$S" 2>&1; echo "CHECK $f | exit $?" >> "$S"; done
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
# the pair's own gates, A0's page rule (node --check + FLIGHTREC + RUDDERASSIST green on the PAIR): RUDDERASSIST is a
# run_gates_long gate (REDS 31 Dec, 1441 s on W4): the long copy lifts the 1800 s spawn cap to 10800 s, nothing else
sed 's/job\.gate\.timeout || 1800_000/10800_000/' tools/run_gates.js > tools/run_gates_long.js; cmp -s tools/run_gates.js tools/run_gates_long.js && echo "LONG COPY UNCHANGED (the cap line moved)" >> "$S"
for g in RUDDERASSIST FLIGHTREC; do timeout 4000 node tools/run_gates_long.js --jobs=1 --only=$g > "$OUT/gate_$g.txt" 2>&1; echo "RUNGATES_LONG $g | exit $? | $(grep -m1 "GATE $g:" "$OUT/gate_$g.txt" | cut -c1-300)" >> "$S"; done; rm -f tools/run_gates_long.js
for p in pull travel; do FLYDIY_SWIRL=new timeout 2400 node ../ci/swirltry-6/$p.js . > "$OUT/${p}_new.txt" 2>&1; echo "$p swirl=new | exit $?" >> "$S"; done
grep -E "^#####|END |finShare" "$OUT/pull_new.txt" | cut -c1-300 >> "$S"; cut -c1-300 "$OUT/travel_new.txt" | head -60 >> "$S"
for p in wash1 wash2; do timeout 2400 node ../ci/swirltry-6/$p.js . > "$OUT/$p.txt" 2>&1; echo "$p | exit $?" >> "$S"; sed -n '/^##### SUMMARY/,$p' "$OUT/$p.txt" | cut -c1-300 >> "$S"; done
cd ..; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE swirltry-6" >> "$S"
