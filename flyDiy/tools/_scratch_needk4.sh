#!/bin/bash
# SCRATCH, never for master (Pilot, 14 Dec 2026). From flyDiy/tools. NEED-K-2 (this ref's build: taxi4-2b on master aa4c9e6d2 + NEED-K with
# the judge's floor) against master aa4c9e6d2, on the long strips (w2, w12, w13). PLANES="a,b", CASEF=<json cases>; ONE PROCESS PER
# (plane, case, side), JOBS at a time; every process capped by FCAP s. Logs: <side>_<plane>_<n>.log, one JSON line a flight.
cd "$(dirname "$0")" || exit 1; OUT=${OUT:-/tmp/needk}; mkdir -p "$OUT"; J=${JOBS:-$(($(nproc)-1))}; [ "$J" -ge 1 ] || J=1; FCAP=${FCAP:-2400}
K=$OUT/cores; mkdir -p "$K"; git cat-file -e aa4c9e6d2 2>/dev/null || git fetch -q origin master; git show aa4c9e6d2:flyDiy/tools/flight_core.js > "$K/core_m173.js" || exit 1
case ",$PLANES," in *,beaver_tile*) node _scratch_tilespec.js > "$OUT/TILE.log" 2>&1 || echo "the tile did not build" >> "$OUT/TILE.log";; esac
n=$(node -e "console.log(JSON.parse(require('fs').readFileSync('$CASEF','utf8')).length)")
for p in ${PLANES//,/ }; do for i in $(seq 0 $((n-1))); do for side in nk2 m173; do
  c=$(node -e "const c=JSON.parse(require('fs').readFileSync('$CASEF','utf8'))[$i];console.log(/^dc3/.test('$p')&&!/^(w15|w2)\$/.test(c[2])?'':JSON.stringify([c]))")
  [ -n "$c" ] || continue
  while [ "$(jobs -rp | wc -l)" -ge "$J" ]; do wait -n; done
  [ $side = nk2 ] && CORE=$PWD/flight_core.js || CORE=$K/core_m173.js
  { CASES="$c" CORE=$CORE timeout "$FCAP" node _scratch_needk.js $side "$p" > "$OUT/${side}_${p}_$i.log" 2>&1; echo "exit $?" >> "$OUT/${side}_${p}_$i.log"; } &
done; done; done
wait; rm -rf "$K"; echo done > "$OUT/DONE"
