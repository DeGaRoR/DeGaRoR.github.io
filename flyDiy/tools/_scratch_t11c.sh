#!/bin/bash
# SCRATCH, never for master (Pilot, 10 Dec 2026): stopping on slopes and taxi times, t11 against master. No time limit. One log a run in $OUT
cd "$(dirname "$0")" || exit 1; OUT=${OUT:-/tmp/t11c}; mkdir -p "$OUT/cores"; K=$OUT/cores; J=${JOBS:-$(($(nproc)-1))}; [ "$J" -ge 1 ] || J=1
git cat-file -e 99a97bb1b 2>/dev/null || git fetch -q origin master; git show 99a97bb1b:flyDiy/tools/flight_core.js > "$K/m.js" || exit 1; node _scratch_rec.js flight_core.js "$K/t11.js" || exit 1; node _scratch_tilespec.js > "$OUT/TILE.log" 2>&1 || { cat "$OUT/TILE.log"; exit 1; }
r(){ local f=$1; shift; while [ "$(jobs -rp | wc -l)" -ge "$J" ]; do wait -n; done; { "$@" > "$OUT/$f.log" 2>&1; echo "exit $?" >> "$OUT/$f.log"; } & }
for s in w12 w15; do for p in tile cub; do for c in t11 m; do r ST_${c}_${p}_$s env CORE=$K/$c.js node _scratch_stops.js $c $p $s; done; done; done
for p in cub dc3 tile; do for s in HOME w15 w14; do for c in t11 m; do r TT_${c}_${p}_$s env CORE=$K/$c.js node _scratch_tt.js $c $p $s; done; done; done
wait; rm -rf "$K"; echo done > "$OUT/DONE"
