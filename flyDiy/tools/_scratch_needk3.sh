#!/bin/bash
# SCRATCH, never for master (Pilot, 13 Dec 2026). From flyDiy/tools. NEED-K's p14 (no downhill credit) = this ref's build, the cases the
# capped cloud runs and the box (stopped for the user's QUIET) did not reach. ONE PROCESS PER CASE: PLANE=<key>, CASEF=<json file of cases>.
# CAPPED: every flight process ends by FCAP seconds (default 4800); one JSON line a flight in p14_<plane>_<n>.log.
cd "$(dirname "$0")" || exit 1; OUT=${OUT:-/tmp/needk}; mkdir -p "$OUT"; J=${JOBS:-$(($(nproc)-1))}; [ "$J" -ge 1 ] || J=1; FCAP=${FCAP:-4800}
case "$PLANE" in beaver_tile*) node _scratch_tilespec.js > "$OUT/TILE.log" 2>&1 || echo "the tile did not build" >> "$OUT/TILE.log";; esac
n=$(node -e "console.log(JSON.parse(require('fs').readFileSync('$CASEF','utf8')).length)")
for i in $(seq 0 $((n-1))); do
  while [ "$(jobs -rp | wc -l)" -ge "$J" ]; do wait -n; done
  c=$(node -e "console.log(JSON.stringify([JSON.parse(require('fs').readFileSync('$CASEF','utf8'))[$i]]))")
  { CASES="$c" CORE=$PWD/flight_core.js timeout "$FCAP" node _scratch_needk.js p14 "$PLANE" > "$OUT/p14_${PLANE}_$i.log" 2>&1; echo "exit $?" >> "$OUT/p14_${PLANE}_$i.log"; } &
done
wait; echo done > "$OUT/DONE"
