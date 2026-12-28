#!/usr/bin/env bash
# standobst-1 (* Engines · heat, 28 Dec 2026; WS-768). A TIMING JOB (a worker alone, node only, ~15 min).
#   B = engines-standprobe 117bf78168 (this tree's HEAD^: master 4d5ce1961a + the STAND-PROBE), A = master 4d5ce1961a, C = Deform's
#   lean rc-2 1733560589 (careful mode cheap at rest after a crash) - each built in its own tree.
#   ci/standobst/obst.js on each: the C172 standing at w15, no obstacle / a car at 8, 14, 20, 30 m, again at 8 (the hash's repeat).
#   bash ci/standobst/run.sh <abs out dir>
set -u
unset FLYDIY_GROUND_RASTER
OUT="${1:?out dir}"; mkdir -p "$OUT"; S="$OUT/summary.txt"; : > "$S"
ROOT="$(git rev-parse --show-toplevel)"; CI="$ROOT/ci/standobst"
git -C "$ROOT" worktree prune
for side in A C; do d="$ROOT/../so_$side"; rev=4d5ce1961a; [ $side = C ] && rev=1733560589
  rm -rf "$d"; git -C "$ROOT" worktree add -f --detach "$d" $rev > /dev/null 2>&1; echo "$side $(git -C "$d" rev-parse HEAD)" | tee -a "$S"; done
echo "B $(git -C "$ROOT" rev-parse HEAD^) (STAND-PROBE)" | tee -a "$S"
for side in B A C; do fd="$ROOT/flyDiy"; [ $side != B ] && fd="$ROOT/../so_$side/flyDiy"
  (cd "$fd" && node tools/build.js > "$OUT/build_$side.log" 2>&1); echo "build $side exit $?" | tee -a "$S"; done
for side in B A C; do fd="$ROOT/flyDiy"; [ $side != B ] && fd="$ROOT/../so_$side/flyDiy"
  P=""; [ $side = B ] && P="--probe=$ROOT/flyDiy/src/viewer/sim_host.js"
  (cd "$fd" && FLYDIY_GROUND_RASTER=1 timeout 1500 node --max-old-space-size=4000 "$CI/obst.js" . "$OUT/obst_$side.json" $P) > "$OUT/obst_$side.log" 2>&1
  echo "== $side (exit $?)" | tee -a "$S"; cut -c1-400 "$OUT/obst_$side.log" | tee -a "$S"
done
for side in A C; do git -C "$ROOT" worktree remove --force "$ROOT/../so_$side" > /dev/null 2>&1; done
echo DONE | tee -a "$S"
