#!/usr/bin/env bash
# ENGUNITS E1 first look: the load-chain smoke, then stills (SwiftShader). Run from the repo root: bash ci/engunits-e1/run.sh <out dir>
OUT=${1:?out dir}; mkdir -p "$OUT"
FLYDIY_JOIN_PROBE="$PWD/ci/engunits-e1/probe.js" node ci/engunits-e1/mk.js "$OUT/builds" > "$OUT/smoke.log" 2>&1
node flyDiy/tools/_engunits_check.js --no-ab > "$OUT/gate_noab.log" 2>&1
for k in shared own nocowl; do
  node flyDiy/tools/plane_shot.js --page dev.html --build ci/engunits-e1/e1_$k.json --out "$OUT/stills" --views s,orbit:215/12/9,orbit:35/12/9 > "$OUT/stills_$k.log" 2>&1 || echo "stills $k: exit $?" >> "$OUT/smoke.log"
done
