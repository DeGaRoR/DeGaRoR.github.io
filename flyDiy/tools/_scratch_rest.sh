#!/bin/bash
# SCRATCH, never for master (Pilot, 10 Dec 2026). From flyDiy/tools. No time limit on any flight; results in $OUT, one file a run.
cd "$(dirname "$0")" || exit 1; OUT=${OUT:-/tmp/t4rest}; mkdir -p "$OUT"; P9=$PWD/flight_core.js; K=$OUT/cores; mkdir -p "$K"; J=${JOBS:-$(($(nproc)-1))}; [ "$J" -ge 1 ] || J=1
git cat-file -e 78778e528 2>/dev/null || git fetch -q origin master; git show 78778e528:flyDiy/tools/flight_core.js > "$K/core_m.js" || exit 1; node _scratch_cores.js "$P9" "$K" || exit 1
r(){ local f=$1; shift; while [ "$(jobs -rp | wc -l)" -ge "$J" ]; do wait -n; done; { "$@" > "$OUT/$f.log" 2>&1; echo "exit $?" >> "$OUT/$f.log"; } & }
node _scratch_tilespec.js > "$OUT/TILE.log" 2>&1 || { echo "the tile did not build"; cat "$OUT/TILE.log"; }
if [ -f tile_spec.json ]; then r GH_HOME_p9 env CORE=$P9 node _scratch_gh2.js p9 HOME; r GH_HOME_m env CORE=$K/core_m.js node _scratch_gh2.js m HOME; r GH_w3_p9 env CORE=$P9 node _scratch_gh2.js p9 w3; r GH_w3_m env CORE=$K/core_m.js node _scratch_gh2.js m w3
 r CW_m env CORE=$K/core_m.js node _scratch_cw.js m tile; r CW_p9 env CORE=$P9 node _scratch_cw.js p9 tile; r CW_nn env CORE=$K/core_nn.js node _scratch_cw.js nn tile
r NEED_tile env CORE=$K/core_n.js CASES='[[8,250,"w15",0.457,1,1]]' node _scratch_need.js tile; fi
r J16_p9 env CORE=$P9 node _scratch_j16.js p9; r J16_m env CORE=$K/core_m.js node _scratch_j16.js m
r NEED_joined env JOINED=1 CORE=$K/core_n.js CASES='[[8,250,"w15",0.457,1,1]]' node _scratch_need.js joined
for q in "stearman builds/candidates/stearman_2026-10.json [[8,70,\"w15\",-0.25,-1]]" "dc3 builds/candidates/dc3_2026-10.json [[8,250,\"w2\",-0.25,-1]]" "jodel builds/jodel_2026-09-20_corrected.json [[8,70,\"w15\",-0.25,-1]]"; do set -- $q
 r TF_nn_$1 env BUILD=$2 CASES="$3" CORE=$K/core_nn.js node _scratch_need.js nn-$1; r TF_p9_$1 env BUILD=$2 CASES="$3" CORE=$K/core_n.js node _scratch_need.js p9-$1; done
for w in "7 245" "9 255"; do set -- $w; r PC6_p9_$1_$2 env STRIPS=w11 KTS=$1 DIR=$2 CORE=$P9 node _scratch_short.js p9 pc6; done
wait; rm -rf "$K"; echo done > "$OUT/DONE"
