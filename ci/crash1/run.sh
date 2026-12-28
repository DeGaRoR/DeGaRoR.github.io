#!/usr/bin/env bash
# crash-2 (* Engines · heat, 28 Dec 2026; WS-733, Deform's decisive test): crash-1 again with a THIRD column.
#   A = live (d33acdc92a, this tree + ci), B = WS-681 LEAN first form (00b93f32f8) at ../crash1_B,
#   C = WS-681 rc-2 (claude/ready/deform-ws681h-1 1733560589: the guard skips a slack wire) at ../crash1_C; all built fresh
#   (readies carry no built core). The dive (ci/crash1/crash.js: 30 m up beside HOME, 60 m/s along the nose, 25 m/s down,
#   1800 steps) on the C172 and the DC-3, A B C A B C, ONE RUN AT A TIME (a timing job). Per phase (air / impact / sliding /
#   rest): steps, median / p95 / max ms, steps over 16.7 ms, CAREFUL steps; the 12 longest steps; the end's hash.
#   bash ci/crash1/run.sh <abs out dir>
set -u
unset FLYDIY_GROUND_RASTER
OUT="${1:?out dir}"; mkdir -p "$OUT/r"; S="$OUT/summary.txt"; : > "$S"
ROOT="$(git rev-parse --show-toplevel)"; CI="$ROOT/ci/crash1"; A="$ROOT/flyDiy"
BW="$ROOT/../crash1_B"; B="$BW/flyDiy"; CW="$ROOT/../crash1_C"; C="$CW/flyDiy"
echo "A $(git -C "$ROOT" rev-parse HEAD) (live d33acdc92a + ci)" | tee -a "$S"
rm -rf "$BW" "$CW"; git -C "$ROOT" worktree prune
git -C "$ROOT" worktree add -f "$BW" 00b93f32f8 > /dev/null 2>&1; echo "B $(git -C "$BW" rev-parse HEAD) (WS-681 LEAN first form)" | tee -a "$S"
git -C "$ROOT" worktree add -f "$CW" 1733560589 > /dev/null 2>&1; echo "C $(git -C "$CW" rev-parse HEAD) (WS-681 rc-2, deform-ws681h-1)" | tee -a "$S"
(cd "$A" && node tools/build.js > "$OUT/build_A.log" 2>&1); echo "build A exit $?" | tee -a "$S"
(cd "$B" && node tools/build.js > "$OUT/build_B.log" 2>&1); echo "build B exit $?" | tee -a "$S"
(cd "$C" && node tools/build.js > "$OUT/build_C.log" 2>&1); echo "build C exit $?" | tee -a "$S"
for cd in "builds/cessna172r_2026-11-08.json c172" "builds/candidates/dc3_2026-10.json dc3"; do set -- $cd
  for r in 1 2; do for side in A B C; do d=$A; [ $side = B ] && d=$B; [ $side = C ] && d=$C
    (cd "$d" && FLYDIY_GROUND_RASTER=1 timeout 1800 node --max-old-space-size=4000 "$CI/crash.js" . "$1" "$OUT/r/$2_$side$r.json") > "$OUT/r/$2_$side$r.log" 2>&1
    echo "$2 $side$r (exit $?): $(tail -1 "$OUT/r/$2_$side$r.log" | cut -c1-700)" | tee -a "$S"; done; done
  for r in 1 2; do node -e 'const fs=require("fs"),[a,b,c,lab]=process.argv.slice(1);const rd=f=>{try{return JSON.parse(fs.readFileSync(f))}catch(e){return {hash:"none",longest:[]}}};const A=rd(a),B=rd(b),C=rd(c);
    console.log(lab+": hash live "+A.hash+" / lean "+B.hash+" / rc-2 "+C.hash+" ("+(A.hash===B.hash&&A.hash===C.hash?"the same end":"a different end")+") | longest live "+JSON.stringify(A.longest.slice(0,5))+" | lean "+JSON.stringify(B.longest.slice(0,5))+" | rc-2 "+JSON.stringify(C.longest.slice(0,5)))' "$OUT/r/$2_A$r.json" "$OUT/r/$2_B$r.json" "$OUT/r/$2_C$r.json" "$2 run $r" 2>&1 | cut -c1-900 | tee -a "$S"; done
done
git -C "$ROOT" worktree remove --force "$BW" > /dev/null 2>&1; git -C "$ROOT" worktree remove --force "$CW" > /dev/null 2>&1
echo DONE | tee -a "$S"
