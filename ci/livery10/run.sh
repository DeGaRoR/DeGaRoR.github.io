#!/usr/bin/env bash
# LIVERY-10, from the repo root: bash ci/livery10/run.sh <out dir> counts|stills   (the built files are this tree's own: node flyDiy/tools/build.js first)
OUT=$(mkdir -p "${1:?out dir}" && cd "$1" && pwd); C=ci/livery10; M=3000143ba
part() { n=$1; shift; "$@" > "$OUT/$n.log" 2>&1; echo "$n exit $?" >> "$OUT/parts.txt"; }
if [ "$2" = counts ]; then
  for q in "laptop " "laptop profile=phone" "gamer "; do set -- $q; n=$1${2:+_phone}
    part count_$n node --max-old-space-size=6000 flyDiy/tools/uniform_count.js --gfx $1 ${2:+--query $2} --out "$OUT/u_$n.json" --src "$OUT/src_$n.json"; done
else
  node $C/mk.js "$OUT/builds" > "$OUT/mk.log" 2>&1
  B="$OUT/builds"
  part stills node flyDiy/tools/plane_shot.js --page dev.html --gfx laptop --build "$B/c172_today.json,$B/c172_ten.json,$B/c172_full.json" --out "$OUT/stills" --query profile=desktop --views s,q,orbit:215/14/13,orbit:0/60/16
  part panel node flyDiy/tools/plane_shot.js --page dev.html --gfx laptop --build "$B/c172_full.json" --out "$OUT/panel" --query profile=desktop --keep-ui --probe $C/panel.js --views s
fi
