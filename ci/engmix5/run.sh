#!/usr/bin/env bash
# ENGINE-MIX E4-2 (* Engines - heat): P = this tree, M = brutus-3 8c0eaed12d. bash ci/engmix5/run.sh <abs out dir>
# The card A/B now includes ONE SECOND OF FLIGHT per card (standing + climb thrust, full throttle: burn, nodes, rpm).
set -u
OUT="${1:?out dir}"; mkdir -p "$OUT"
ROOT="$(git rev-parse --show-toplevel)"; BASE=8c0eaed12d
GATES=ENGMIX,JOIN,ENGUNITS,ENGCONFIG,ENGID,ENGINE,ENGINEDIALS,PROPFIT,PARTS,PRICE,TECH,SAVE,COOL,HEATNET,STOL,AUDIOENG,DESIGN,GEOPARITY
cd "$ROOT/flyDiy" && node tools/build.js > "$OUT/build_P.log" 2>&1; echo "build P exit $?" | tee "$OUT/summary.txt"
node "$ROOT/ci/engmix5/engmix_ab.js" specs . "$OUT/specs.json" | tee -a "$OUT/summary.txt"
node "$ROOT/ci/engmix5/engmix_ab.js" dump tools/flight_core.js "$OUT/specs.json" "$OUT/P.txt"
node tools/_engmix_check.js > "$OUT/engmix.log" 2>&1; echo "engmix exit $?" | tee -a "$OUT/summary.txt"; tail -1 "$OUT/engmix.log" | tee -a "$OUT/summary.txt"
M="$ROOT/../engmix_M"; rm -rf "$M"; git -C "$ROOT" worktree add -f "$M" "$BASE" > /dev/null 2>&1
cd "$M/flyDiy" && node tools/build.js > "$OUT/build_M.log" 2>&1; echo "build M exit $?" | tee -a "$OUT/summary.txt"
node "$ROOT/ci/engmix5/engmix_ab.js" dump "$M/flyDiy/tools/flight_core.js" "$OUT/specs.json" "$OUT/M.txt"
node "$ROOT/ci/engmix5/engmix_ab.js" diff "$OUT/M.txt" "$OUT/P.txt" > "$OUT/ab.txt"; head -1 "$OUT/ab.txt" | tee -a "$OUT/summary.txt"
cd "$ROOT/flyDiy" && node tools/run_gates.js --no-build --only=$GATES --jobs=2 > "$OUT/gates_P.log" 2>&1; echo "gates P exit $?" | tee -a "$OUT/summary.txt"
cd "$M/flyDiy" && node tools/run_gates.js --no-build --only=${GATES#ENGMIX,} --jobs=2 > "$OUT/gates_M.log" 2>&1; echo "gates M exit $?" | tee -a "$OUT/summary.txt"
grep -h -E "^[A-Z0-9]+ +(PASS|FAIL)|^BATTERY" "$OUT/gates_P.log" > "$OUT/gates_P.lines"; grep -h -E "^[A-Z0-9]+ +(PASS|FAIL)|^BATTERY" "$OUT/gates_M.log" > "$OUT/gates_M.lines"
echo DONE | tee -a "$OUT/summary.txt"
