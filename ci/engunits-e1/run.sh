#!/usr/bin/env bash
# ENGUNITS E1 first look, from the repo root: bash ci/engunits-e1/run.sh <out dir>. node; a browser for the stills (SwiftShader)
OUT=${1:?out dir}; mkdir -p "$OUT"; C=ci/engunits-e1
FLYDIY_JOIN_PROBE="$PWD/$C/probe.js" node $C/mk.js "$OUT/builds" > "$OUT/smoke.log" 2>&1; echo "smoke exit $?" >> "$OUT/smoke.log"
node flyDiy/tools/_engunits_check.js --no-ab > "$OUT/gate_noab.log" 2>&1; echo "gate exit $?" >> "$OUT/gate_noab.log"
[ "$2" = smoke ] && exit 0
shot() { n=$1; shift; node flyDiy/tools/plane_shot.js --page dev.html "$@" > "$OUT/$n.log" 2>&1; echo "$n exit $?" >> "$OUT/stills.txt"; }
shot ui_own --build "$OUT/builds/e1_own.json" --out "$OUT/ui" --query profile=desktop --keep-ui --probe $C/tree.js --views s
for k in own shared tandemJoined tandemOwn tandem nocowl; do
  shot stills_$k --build "$OUT/builds/e1_$k.json" --out "$OUT/stills" --views s,orbit:215/12/13,orbit:35/12/13
done
