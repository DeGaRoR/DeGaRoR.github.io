#!/usr/bin/env bash
# stand-1 (* Engines · heat, 28 Dec 2026; A0: the C172 standing at w8 runs 0.86-0.90 physics on the 3080's worker, other strips
# 1.00 - what does a standing plane cost there, does surf-2 alone cure it, and which strip is the next w8?).
#   A = master (this tree, 4d5ce1961a + ci = the live build f24c47152ea4's sources), B = master + SURF-COST 2 (claude/ready/
#   engines-surf-2 ddd254ac36, merged in ../stand1_B; WS-749). Each tree builds its own core fresh.
#   1. THE SWEEP (ci/stand1/stand.js): every Jolene aerodrome, the C172 placed as the game starts it, 1200 standing steps, engine
#      off and at idle - A then B, ONE RUN AT A TIME (a timing job).
#   2. THE PROFILE: the three dearest strips of A's sweep (idle) again under node --cpu-prof, on A and on B; ci/stand1/prof.js
#      prints the self time per function.
#   bash ci/stand1/run.sh <abs out dir>
set -u
unset FLYDIY_GROUND_RASTER
OUT="${1:?out dir}"; mkdir -p "$OUT/r"; S="$OUT/summary.txt"; : > "$S"
ROOT="$(git rev-parse --show-toplevel)"; CI="$ROOT/ci/stand1"; A="$ROOT/flyDiy"; BW="$ROOT/../stand1_B"; B="$BW/flyDiy"
CARD=builds/cessna172r_2026-11-08.json
echo "A $(git -C "$ROOT" rev-parse HEAD) (master 4d5ce1961a + ci)" | tee -a "$S"
rm -rf "$BW"; git -C "$ROOT" worktree prune; git -C "$ROOT" worktree add -f --detach "$BW" HEAD > /dev/null 2>&1
git -C "$BW" -c user.name=ci -c user.email=ci@example.invalid merge -q --no-edit --no-ff ddd254ac36 > "$OUT/merge_B.log" 2>&1
echo "B $(git -C "$BW" rev-parse HEAD) (master + engines-surf-2 ddd254ac36, merge exit $?)" | tee -a "$S"
(cd "$A" && node tools/build.js > "$OUT/build_A.log" 2>&1); echo "build A exit $?" | tee -a "$S"
(cd "$B" && node tools/build.js > "$OUT/build_B.log" 2>&1); echo "build B exit $?" | tee -a "$S"
for side in A B; do d=$A; [ $side = B ] && d=$B
  (cd "$d" && FLYDIY_GROUND_RASTER=1 timeout 3000 node --max-old-space-size=4000 "$CI/stand.js" . $CARD "$OUT/r/sweep_$side.json") > "$OUT/r/sweep_$side.log" 2>&1
  echo "sweep $side (exit $?): $(tail -1 "$OUT/r/sweep_$side.log" | cut -c1-300)" | tee -a "$S"
done
# the table: per aerodrome x mode, A | B (median / p95 / mean ms, over 16.7 %, misses, tiles, gnd per step, the end's speed, hash same?)
node -e 'const fs=require("fs"),[a,b]=process.argv.slice(1);const rd=f=>{try{return JSON.parse(fs.readFileSync(f))}catch(e){return {rows:[]}}};const A=rd(a),B=rd(b);
  const key=r=>r.id+"/"+r.mode, BB=new Map(B.rows.map(r=>[key(r),r]));
  console.log("world ms A "+A.worldMs+" B "+B.worldMs);
  console.log("id/mode stand | A med p95 mean >16% miss tiles gnd vLate | B med p95 mean >16% miss tiles gnd vLate | hash | first2s A med/max B med/max");
  const rows=A.rows.slice().sort((x,y)=>(y.mean||0)-(x.mean||0));
  for(const r of rows){const s=BB.get(key(r))||{};const f=x=>x&&!x.err?[x.med,x.p95,x.mean,x.over16,x.miss,x.tiles,x.gnd,x.vMaxLate].join(" "):("ERR "+((x&&x.err)||"none").slice(0,80));
    console.log(key(r)+" "+(r.stand?"stand":"spawn")+" | "+f(r)+" | "+f(s)+" | "+(r.hash&&r.hash===s.hash?"same":"DIFF "+r.hash+"/"+s.hash)+" | "+(r.first?r.first.med+"/"+r.first.max:"-")+" "+(s.first?s.first.med+"/"+s.first.max:"-"));}
  const top=rows.filter(r=>r.mode==="idle"&&!r.err).slice(0,3).map(r=>r.id);fs.writeFileSync(process.argv[3],top.join(","));' "$OUT/r/sweep_A.json" "$OUT/r/sweep_B.json" "$OUT/r/top3.txt" 2>&1 | tee -a "$S"
TOP3=$(cat "$OUT/r/top3.txt" 2>/dev/null); echo "profile strips (A's three dearest, idle): $TOP3" | tee -a "$S"
if [ -n "$TOP3" ]; then for side in A B; do d=$A; [ $side = B ] && d=$B; mkdir -p "$OUT/r/prof_$side"
  (cd "$d" && FLYDIY_GROUND_RASTER=1 timeout 1800 node --max-old-space-size=4000 --cpu-prof --cpu-prof-dir="$OUT/r/prof_$side" "$CI/stand.js" . $CARD "$OUT/r/prof_$side.json" --at=$TOP3 --modes=idle) > "$OUT/r/prof_$side.log" 2>&1
  echo "profile $side (exit $?)" | tee -a "$S"
  node "$CI/prof.js" "$OUT/r/prof_$side" 40 2>&1 | tee -a "$S"
  rm -f "$OUT/r/prof_$side"/*.cpuprofile
done; fi
git -C "$ROOT" worktree remove --force "$BW" > /dev/null 2>&1
echo DONE | tee -a "$S"
