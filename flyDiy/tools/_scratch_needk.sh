#!/bin/bash
# SCRATCH, never for master (Pilot, 13 Dec 2026). From flyDiy/tools. NEED-K's set: base = taxi4-1 (e80eb3182's built core), p13 = this ref's build.
# PLANES="a,b" picks the planes (a plane_mtow = loaded to its MTOW with the spec's own payload: seats, baggage, freight); ONLY=<regex on plane:field> narrows.
# CAPPED: every flight process ends by FCAP seconds (default 4500); whatever it flew is in its log (one JSON line a flight).
cd "$(dirname "$0")" || exit 1; OUT=${OUT:-/tmp/needk}; mkdir -p "$OUT"; P13=$PWD/flight_core.js; K=$OUT/cores; mkdir -p "$K"; J=${JOBS:-$(($(nproc)-1))}; [ "$J" -ge 1 ] || J=1; FCAP=${FCAP:-4500}
git cat-file -e e80eb3182 2>/dev/null || git fetch -q origin claude/ready/taxi4-1; git show e80eb3182:flyDiy/tools/flight_core.js > "$K/core_base.js" || exit 1
r(){ local f=$1; shift; while [ "$(jobs -rp | wc -l)" -ge "$J" ]; do wait -n; done; { timeout "$FCAP" "$@" > "$OUT/$f.log" 2>&1; echo "exit $?" >> "$OUT/$f.log"; } & }
case ",$PLANES," in *,beaver_tile*) node _scratch_tilespec.js > "$OUT/TILE.log" 2>&1 || echo "the tile did not build" >> "$OUT/TILE.log";; esac
for p in ${PLANES//,/ }; do r "p13_$p" env CORE=$P13 node _scratch_needk.js p13 "$p"; r "base_$p" env CORE=$K/core_base.js node _scratch_needk.js base "$p"; done
wait; rm -rf "$K"; echo done > "$OUT/DONE"
