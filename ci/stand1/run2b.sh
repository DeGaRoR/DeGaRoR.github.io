#!/usr/bin/env bash
# stand-2b (* Engines · heat, 28 Dec 2026; WS-791): the ceiling over the standing plane's own box and its parts (stand.js's `ceil`),
# master only, five strips (the four heavy ones' w17 / w5 / w16 + w8 / w15 for the plain), idle, 130 steps. ~1 min, node only.
#   bash ci/stand1/run2b.sh <abs out dir>
set -u
OUT="${1:?out dir}"; mkdir -p "$OUT"; S="$OUT/summary.txt"; : > "$S"
ROOT="$(git rev-parse --show-toplevel)"; A="$ROOT/flyDiy"
echo "A $(git -C "$ROOT" rev-parse HEAD) (master 4d5ce1961a + ci)" | tee -a "$S"
(cd "$A" && node tools/build.js > "$OUT/build_A.log" 2>&1); echo "build A exit $?" | tee -a "$S"
(cd "$A" && FLYDIY_GROUND_RASTER=1 timeout 900 node --max-old-space-size=4000 "$ROOT/ci/stand1/stand.js" . builds/cessna172r_2026-11-08.json "$OUT/ceil.json" --at=w17,w5,mk_sea,w10,SEA,w16,w21,w20,w8,w15 --modes=idle --frames=130) > "$OUT/ceil.log" 2>&1
echo "ceil (exit $?): $(tail -1 "$OUT/ceil.log" | cut -c1-200)" | tee -a "$S"
grep '^{' "$OUT/ceil.log" | sed -E 's/.*"id":"([^"]*)".*"ceil":(\{[^}]*\}).*"gnd":([0-9.]+).*/\1 gnd \3 ceil \2/' | tee -a "$S"
grep '^{' "$OUT/ceil.log" | grep -o '"id":"[^"]*"\|"err":"[^"]*"' | grep -B1 '"err":"' | tee -a "$S"
echo DONE | tee -a "$S"
