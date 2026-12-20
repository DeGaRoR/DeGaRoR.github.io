#!/usr/bin/env bash
# ENGUNITS E1 against master, two whole trees, from the repo root: bash ci/engunits-ab/run.sh <out dir> <master sha> [stills]
# node only, then (stills) SwiftShader. Order = what matters first; each part leaves its own log and its exit line in parts.txt
OUT=$(mkdir -p "${1:?out dir}" && cd "$1" && pwd); M=${2:?master sha}; C=ci/engunits-ab; R=$PWD; B=$(mktemp -d)/flyDiy
part() { n=$1; shift; "$@" > "$OUT/$n.log" 2>&1; echo "$n exit $?" >> "$OUT/parts.txt"; }
if [ "$3" != stills ]; then
  # master's own code; the assets are the very same git objects, so they are linked, not copied
  git cat-file -e "$M^{commit}" 2>/dev/null || git fetch -q origin "$M" || { echo "NO MASTER $M" | tee "$OUT/parts.txt"; exit 9; }
  mkdir -p "$B"; git archive "$M" flyDiy/src flyDiy/tools flyDiy/vendor flyDiy/builds | tar -x -C "${B%/flyDiy}" || { echo "ARCHIVE FAILED" | tee "$OUT/parts.txt"; exit 9; }
  for d in $(git ls-tree --name-only "$M" flyDiy/ | sed 's#^flyDiy/##'); do [ -e "$B/$d" ] && continue
    [ "$(git rev-parse "$M:flyDiy/$d")" = "$(git rev-parse "HEAD:flyDiy/$d")" ] && ln -s "$R/flyDiy/$d" "$B/$d" || echo "not linked (differs): $d" >> "$OUT/base_tree.txt"; done
  echo "base $M  head $(git rev-parse HEAD)" >> "$OUT/base_tree.txt"
  # THREE=<master sha>: ENGCONFIG's three saved aeroplanes, this head against master's own code
  if [ -n "$THREE" ]; then git cat-file -e "$THREE^{commit}" 2>/dev/null || git fetch -q origin "$THREE"; M3=$(mktemp -d)/flyDiy; mkdir -p "$M3"
    git archive "$THREE" flyDiy/src flyDiy/tools flyDiy/vendor flyDiy/builds | tar -x -C "${M3%/flyDiy}"
    for d in $(git ls-tree --name-only "$THREE" flyDiy/ | sed 's#^flyDiy/##'); do [ -e "$M3/$d" ] || ln -s "$R/flyDiy/$d" "$M3/$d"; done
    F=tools/fixtures/test_copies; part three node $C/ab.js "$M3" "$R/flyDiy" --jobs=3 --files=$F/build_v10_engcfg_pushpull_2026-10-22.json,$F/build_v10_engcfg_trimotor_2026-10-22.json,$F/build_v10_engcfg_four_2026-10-22.json; rm -rf "${M3%/flyDiy}"; fi
  part self node $C/ab.js "$R/flyDiy" "$R/flyDiy" --self --nocache=1 --jobs=3
  part ab node $C/ab.js "$B" "$R/flyDiy" --jobs=3
  part cool_head node flyDiy/tools/_cool_check.js
  part cool_base node "$B/tools/_cool_check.js"
  part engunits node flyDiy/tools/_engunits_check.js --no-ab --verbose
  part mountmatch node flyDiy/tools/_mountmatch_check.js --verbose
  rm -rf "${B%/flyDiy}"   # (the links go, not what they point to)
else
  node ci/engunits-ab/mk.js "$OUT/builds" --no-load > "$OUT/mk.log" 2>&1
  part ui_own node flyDiy/tools/plane_shot.js --page dev.html --build "$OUT/builds/e1_own.json" --out "$OUT/ui" --query profile=desktop --keep-ui --probe $C/tree.js --views s
  part st_tandem node flyDiy/tools/plane_shot.js --page dev.html --build "$OUT/builds/e1_tandemJoined.json,$OUT/builds/e1_tandem.json" --out "$OUT/stills" --views orbit:-90/4/17,orbit:35/12/18
  part st_own node flyDiy/tools/plane_shot.js --page dev.html --build "$OUT/builds/e1_own.json,$OUT/builds/e1_nocowl.json" --out "$OUT/stills" --views orbit:215/12/17,orbit:35/12/17
  part lz node $C/lazair.js "$OUT/builds"
  LV=at:0.84/0.59/2.2/90/4/1.4,at:0.84/0.59/2.2/-90/4/1.4,at:0.84/0.59/2.2/35/40/1.5,at:0.84/0.59/2.2/35/-20/1.5
  part st_lz_plain node flyDiy/tools/plane_shot.js --page dev.html --build "$OUT/builds/lazair_today.json,$OUT/builds/lazair_spar.json" --out "$OUT/lz_plain" --views $LV,orbit:35/12/12
  part st_lz_marks node flyDiy/tools/plane_shot.js --page dev.html --build "$OUT/builds/lazair_spar.json" --out "$OUT/lz_marks" --probe "$OUT/builds/lazair_mark.js" --views $LV
fi
