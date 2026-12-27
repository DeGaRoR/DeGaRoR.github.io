#!/usr/bin/env bash
# ENGINE-MIX (* Engines - heat), on brutus-3 e1957d192a (physics landed). bash ci/engmix6/run.sh <abs out dir>
#   M  = brutus-3 e1957d192a                       (../engmix_M)
#   P1 = fa4fa17e27 = the READY: E4-1 merged        (../engmix_P1)
#   P2 = this tree = baa46d6676 + ci: E4-1 + E4-2   (the flight)
# Card A/B with one second of flight per card, each P against M; GATE ENGMIX on P1 and P2; engine/card gates on all three.
set -u
OUT="${1:?out dir}"; mkdir -p "$OUT"; S="$OUT/summary.txt"; : > "$S"
ROOT="$(git rev-parse --show-toplevel)"; AB="$ROOT/ci/engmix6/engmix_ab.js"
GATES=JOIN,ENGUNITS,ENGCONFIG,ENGID,ENGINE,ENGINEDIALS,PROPFIT,PARTS,PRICE,TECH,SAVE,COOL,HEATNET,STOL,AUDIOENG,DESIGN,GEOPARITY
for X in M:e1957d192a P1:fa4fa17e27; do n=${X%%:*}; r=${X#*:}; d="$ROOT/../engmix_$n"; rm -rf "$d"; git -C "$ROOT" worktree add -f "$d" "$r" > /dev/null 2>&1; echo "tree $n $(git -C "$d" rev-parse --short HEAD)" | tee -a "$S"; done
bld() { (cd "$1/flyDiy" && node tools/build.js > "$OUT/build_$2.log" 2>&1); echo "build $2 exit $?" | tee -a "$S"; }
bld "$ROOT/../engmix_M" M; bld "$ROOT/../engmix_P1" P1; bld "$ROOT" P2
(cd "$ROOT/flyDiy" && node "$AB" specs . "$OUT/specs.json") | tee -a "$S"
for n in M P1; do node "$AB" dump "$ROOT/../engmix_$n/flyDiy/tools/flight_core.js" "$OUT/specs.json" "$OUT/$n.txt"; done
node "$AB" dump "$ROOT/flyDiy/tools/flight_core.js" "$OUT/specs.json" "$OUT/P2.txt"
for n in P1 P2; do node "$AB" diff "$OUT/M.txt" "$OUT/$n.txt" > "$OUT/ab_$n.txt"; echo "AB $n: $(head -1 "$OUT/ab_$n.txt")" | tee -a "$S"; done
(cd "$ROOT/../engmix_P1/flyDiy" && node tools/_engmix_check.js > "$OUT/engmix_P1.log" 2>&1); echo "engmix P1 exit $? $(tail -1 "$OUT/engmix_P1.log")" | tee -a "$S"
(cd "$ROOT/flyDiy" && node tools/_engmix_check.js > "$OUT/engmix_P2.log" 2>&1); echo "engmix P2 exit $? $(tail -1 "$OUT/engmix_P2.log")" | tee -a "$S"
for X in M:"$ROOT/../engmix_M" P1:"$ROOT/../engmix_P1" P2:"$ROOT"; do n=${X%%:*}; d=${X#*:}
  (cd "$d/flyDiy" && node tools/run_gates.js --no-build --only=$GATES --jobs=2 > "$OUT/gates_$n.log" 2>&1); echo "gates $n exit $?" | tee -a "$S"
  grep -h -E "^[A-Z0-9]+ +(PASS|FAIL|SKIP)|^BATTERY" "$OUT/gates_$n.log" > "$OUT/gates_$n.lines" || true; done
echo DONE | tee -a "$S"
