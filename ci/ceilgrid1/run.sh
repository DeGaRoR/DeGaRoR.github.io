#!/usr/bin/env bash
# ceilgrid-2 (* Engines · heat, 28 Dec 2026; WS-791 CEIL-GRID + COAST-CEIL, A0's go). A TIMING JOB: a worker alone, node only.
#   A = master 4d5ce1961a (a detached worktree in ../cg_A), B = engines-ceilgrid 2822534531 (this tree, HEAD^; HEAD adds ci/ only).
#   1. GATE GROUNDCEIL on B, straight (every row's line) and through run_gates --jobs=1 --only=GROUNDCEIL (the battery's verdict)
#   2. THE STANDING SWEEP (ci/ceilgrid1/stand.js = stand-2b's): every Jolene aerodrome, the C172 as the game places it, engine idle,
#      600 steps, A then B, one at a time: ground reads a step, median / mean ms, the hash (must be the same on every row)
#   bash ci/ceilgrid1/run.sh <abs out dir>
set -u
unset FLYDIY_GROUND_RASTER FLYDIY_CEILGRID FLYDIY_EXACT_GROUND
OUT="${1:?out dir}"; mkdir -p "$OUT/r"; S="$OUT/summary.txt"; : > "$S"
ROOT="$(git rev-parse --show-toplevel)"; CI="$ROOT/ci/ceilgrid1"; B="$ROOT/flyDiy"; AW="$ROOT/../cg_A"; A="$AW/flyDiy"
echo "B $(git -C "$ROOT" rev-parse HEAD^) (engines-ceilgrid; HEAD $(git -C "$ROOT" rev-parse --short HEAD) = + ci)" | tee -a "$S"
rm -rf "$AW"; git -C "$ROOT" worktree prune; git -C "$ROOT" worktree add -f --detach "$AW" 4d5ce1961a > /dev/null 2>&1
echo "A $(git -C "$AW" rev-parse HEAD) (master)" | tee -a "$S"
(cd "$A" && node tools/build.js > "$OUT/build_A.log" 2>&1); echo "build A exit $?" | tee -a "$S"
(cd "$B" && node tools/build.js > "$OUT/build_B.log" 2>&1); echo "build B exit $?" | tee -a "$S"
(cd "$B" && timeout 3000 node --max-old-space-size=4000 tools/_groundceil_check.js) > "$OUT/groundceil.log" 2>&1
echo "GROUNDCEIL straight (exit $?):" | tee -a "$S"; cat "$OUT/groundceil.log" | cut -c1-400 | tee -a "$S"
(cd "$B" && timeout 3000 node tools/run_gates.js --jobs=1 --only=GROUNDCEIL) > "$OUT/rg_groundceil.log" 2>&1
echo "run_gates --only=GROUNDCEIL (exit $?): $(grep -E 'GROUNDCEIL|PASS|FAIL' "$OUT/rg_groundceil.log" | tail -3 | tr '\n' ' ' | cut -c1-300)" | tee -a "$S"
for side in A B; do d=$A; [ $side = B ] && d=$B
  (cd "$d" && FLYDIY_GROUND_RASTER=1 timeout 3600 node --max-old-space-size=4000 "$CI/stand.js" . builds/cessna172r_2026-11-08.json "$OUT/r/sweep_$side.json" --modes=idle --frames=600) > "$OUT/r/sweep_$side.log" 2>&1
  echo "sweep $side (exit $?): $(tail -1 "$OUT/r/sweep_$side.log" | cut -c1-300)" | tee -a "$S"
done
node -e 'const fs=require("fs"),[a,b]=process.argv.slice(1);const rd=f=>{try{return JSON.parse(fs.readFileSync(f))}catch(e){return {rows:[]}}};const A=rd(a),B=rd(b);
  const BB=new Map(B.rows.map(r=>[r.id,r]));let diff=0,n=0;
  console.log("id stand | A gnd med mean >16% | B gnd med mean >16% | hash | B/A gnd");
  for(const r of A.rows.slice().sort((x,y)=>(y.gnd||0)-(x.gnd||0))){const s=BB.get(r.id)||{};n++;const same=r.hash&&r.hash===s.hash;if(!same)diff++;
    console.log(r.id+" "+(r.stand?"stand":"spawn")+" | "+[r.gnd,r.med,r.mean,r.over16].join(" ")+" | "+[s.gnd,s.med,s.mean,s.over16].join(" ")+" | "+(same?"same":"DIFF")+" | "+(r.gnd?(s.gnd/r.gnd).toFixed(3):"-"));}
  const mA=A.rows.reduce((p,r)=>p+(r.mean||0),0)/Math.max(1,A.rows.length),mB=B.rows.reduce((p,r)=>p+(r.mean||0),0)/Math.max(1,B.rows.length);
  console.log("rows "+n+", hash DIFF "+diff+"; mean of the means A "+mA.toFixed(2)+" B "+mB.toFixed(2)+" ms");' "$OUT/r/sweep_A.json" "$OUT/r/sweep_B.json" 2>&1 | tee -a "$S"
git -C "$ROOT" worktree remove --force "$AW" > /dev/null 2>&1
echo DONE | tee -a "$S"
