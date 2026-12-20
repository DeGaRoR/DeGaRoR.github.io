#!/usr/bin/env bash
# The stills branch of ci/engunits-ab/run.sh at bb057c455, commands copied word for word, REORDERED on A0 Integration's ask (19 Dec ~22:30Z):
# Lazair first (mk, lz, st_lz_plain, st_lz_marks), then exit 0 so the driver pushes; called again with "rest" for ui_own, st_tandem, st_own.
# usage (repo root): engunits-stills.sh <out dir> lazair|rest
OUT=$(mkdir -p "${1:?out dir}" && cd "$1" && pwd); C=ci/engunits-ab
part() { n=$1; shift; "$@" > "$OUT/$n.log" 2>&1; echo "$n exit $?" >> "$OUT/parts.txt"; }
if [ "$2" = lazair ]; then
  node ci/engunits-ab/mk.js "$OUT/builds" --no-load > "$OUT/mk.log" 2>&1
  part lz node $C/lazair.js "$OUT/builds"
  LV=at:0.84/0.59/2.2/90/4/1.4,at:0.84/0.59/2.2/-90/4/1.4,at:0.84/0.59/2.2/35/40/1.5,at:0.84/0.59/2.2/35/-20/1.5
  part st_lz_plain node flyDiy/tools/plane_shot.js --page dev.html --build "$OUT/builds/lazair_today.json,$OUT/builds/lazair_spar.json" --out "$OUT/lz_plain" --views $LV,orbit:35/12/12
  part st_lz_marks node flyDiy/tools/plane_shot.js --page dev.html --build "$OUT/builds/lazair_spar.json" --out "$OUT/lz_marks" --probe "$OUT/builds/lazair_mark.js" --views $LV
else
  part ui_own node flyDiy/tools/plane_shot.js --page dev.html --build "$OUT/builds/e1_own.json" --out "$OUT/ui" --query profile=desktop --keep-ui --probe $C/tree.js --views s
  part st_tandem node flyDiy/tools/plane_shot.js --page dev.html --build "$OUT/builds/e1_tandemJoined.json,$OUT/builds/e1_tandem.json" --out "$OUT/stills" --views orbit:-90/4/17,orbit:35/12/18
  part st_own node flyDiy/tools/plane_shot.js --page dev.html --build "$OUT/builds/e1_own.json,$OUT/builds/e1_nocowl.json" --out "$OUT/stills" --views orbit:215/12/17,orbit:35/12/17
fi
