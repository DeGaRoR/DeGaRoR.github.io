#!/bin/bash
# reds-gg: _geargap.js on the WS-582 cards (designBake and the game birth) + the validated set; no build, the ref's built files
# usage: OUT=ci/reds-gg-<n> bash ci/reds-gg/run.sh
OUT=${OUT:-ci/reds-gg-1}; mkdir -p "$OUT"; ROOT=$(pwd)
exec > >(tee -a "$OUT/run.txt") 2>&1
echo "HEAD $(git rev-parse HEAD)  start $(date -u +%FT%TZ)"
cd "$ROOT/flyDiy/tools" || exit 1
A=""
for k in da62 twinBush skymaster pushPull mw5 pittsAlike p38; do A="$A --arch=$k:design --arch=$k:game"; done
for k in cub jodel metal floats twinFloats; do A="$A --validated=$k"; done
timeout 2400 node --max-old-space-size=3072 _geargap.js $A; echo "geargap exit $?"
timeout 2400 node --max-old-space-size=3072 _geargap.js --json $A > "$ROOT/$OUT/geargap.json" 2>"$ROOT/$OUT/geargap_json.err"; echo "json exit $?"
cd "$ROOT"; echo "done $(date -u +%FT%TZ)"; echo "END 0"
