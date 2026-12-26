#!/usr/bin/env bash
# ENGINE-MIX E4-1 cloud job (* Engines - heat). bash ci/engmix/run.sh <abs out dir>
# P = this commit's tree, M = brutus-3 8c0eaed12d (the base). No browser, node only.
set -u
OUT="${1:?out dir}"; mkdir -p "$OUT"
ROOT="$(git rev-parse --show-toplevel)"; BASE=8c0eaed12d
GATES=ENGMIX,JOIN,ENGUNITS,ENGCONFIG,ENGID,ENGINE,ENGINEDIALS,PROPFIT,PARTS,PRICE,TECH,SAVE,COOL,HEATNET,STOL,AUDIOENG,DESIGN,GEOPARITY
cd "$ROOT/flyDiy" && node tools/build.js > "$OUT/build_P.log" 2>&1; echo "build P exit $?" | tee "$OUT/summary.txt"
node "$ROOT/ci/engmix/engmix_ab.js" specs . "$OUT/specs.json" | tee -a "$OUT/summary.txt"
node "$ROOT/ci/engmix/engmix_ab.js" dump tools/flight_core.js "$OUT/specs.json" "$OUT/P.txt"
M="$ROOT/../engmix_M"; rm -rf "$M"; git -C "$ROOT" worktree add -f "$M" "$BASE" > /dev/null 2>&1
cd "$M/flyDiy" && node tools/build.js > "$OUT/build_M.log" 2>&1; echo "build M exit $?" | tee -a "$OUT/summary.txt"
node "$ROOT/ci/engmix/engmix_ab.js" dump "$M/flyDiy/tools/flight_core.js" "$OUT/specs.json" "$OUT/M.txt"
node "$ROOT/ci/engmix/engmix_ab.js" diff "$OUT/M.txt" "$OUT/P.txt" > "$OUT/ab.txt"; head -1 "$OUT/ab.txt" | tee -a "$OUT/summary.txt"
cd "$ROOT/flyDiy" && node tools/_engmix_check.js > "$OUT/engmix.log" 2>&1; tail -1 "$OUT/engmix.log" | tee -a "$OUT/summary.txt"
cd "$ROOT/flyDiy" && node tools/run_gates.js --no-build --only=$GATES --jobs=2 > "$OUT/gates_P.log" 2>&1; echo "gates P exit $?" | tee -a "$OUT/summary.txt"
cd "$M/flyDiy" && node tools/run_gates.js --no-build --only=${GATES#ENGMIX,} --jobs=2 > "$OUT/gates_M.log" 2>&1; echo "gates M exit $?" | tee -a "$OUT/summary.txt"
grep -h -E "^(GATE )?[A-Z0-9]+:? *(PASS|FAIL)|PASS|FAIL\(" "$OUT/gates_P.log" | tail -40 > "$OUT/gates_P.lines"
grep -h -E "^(GATE )?[A-Z0-9]+:? *(PASS|FAIL)|PASS|FAIL\(" "$OUT/gates_M.log" | tail -40 > "$OUT/gates_M.lines"
echo DONE | tee -a "$OUT/summary.txt"
