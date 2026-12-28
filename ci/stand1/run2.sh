#!/usr/bin/env bash
# stand-2 (* Engines · heat, 28 Dec 2026; WS-768, A0: w8 is a WEATHER strip and stand-1's node world has no day - the weather
# strips' cost with the soil wet). A = master 4d5ce1961a (+ ci), B = master + engines-surf-2 ddd254ac36 (merged in ../stand1_B).
#   1. THE SWEEP (ci/stand1/stand.js): every Jolene aerodrome, the C172 placed as the game starts it, engine at idle, 600 standing
#      steps, under world.setGround none / dry / firm / soft (the soil's water held - the rung of every weather strip) - A then B,
#      ONE RUN AT A TIME (a timing job). The counters (ground reads, terrain memo misses a step) are the machine-free reading.
#   2. THE PROFILE: A's three strips with the most ground reads a step under 'soft', again under node --cpu-prof, on A and on B.
#   bash ci/stand1/run2.sh <abs out dir>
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
  (cd "$d" && FLYDIY_GROUND_RASTER=1 timeout 3600 node --max-old-space-size=4000 "$CI/stand.js" . $CARD "$OUT/r/sweep_$side.json" --modes=idle --grounds=none,dry,firm,soft --frames=600) > "$OUT/r/sweep_$side.log" 2>&1
  echo "sweep $side (exit $?): $(tail -1 "$OUT/r/sweep_$side.log" | cut -c1-300)" | tee -a "$S"
done
# the table: per aerodrome x ground, A | B: ground reads + memo misses a step (machine-free), median / mean ms, over 16.7 %, the ceiling over the ground at the strip's centre; sorted by A's reads under soft
node -e 'const fs=require("fs"),[a,b,tp]=process.argv.slice(1);const rd=f=>{try{return JSON.parse(fs.readFileSync(f))}catch(e){return {rows:[]}}};const A=rd(a),B=rd(b);
  const key=r=>r.id+"/"+r.ground, BB=new Map(B.rows.map(r=>[key(r),r])), AA=new Map(A.rows.map(r=>[key(r),r]));
  console.log("world ms A "+A.worldMs+" B "+B.worldMs);
  const ids=[...new Set(A.rows.map(r=>r.id))].sort((x,y)=>((AA.get(y+"/soft")||{}).gnd||0)-((AA.get(x+"/soft")||{}).gnd||0));
  console.log("id surf stand | per ground none/dry/firm/soft: A gnd miss med mean >16% ceil | B gnd med | hash");
  for(const id of ids){ for(const g of ["none","dry","firm","soft"]){ const r=AA.get(id+"/"+g)||{}, s=BB.get(id+"/"+g)||{};
    const f=x=>x&&!x.err&&x.gnd!=null?[x.gnd,x.miss,x.med,x.mean,x.over16,x.ceilOverGround].join(" "):("ERR "+((x&&x.err)||"none").slice(0,60));
    console.log(id+"/"+g+" "+r.surf+" "+(r.stand?"stand":"spawn")+" | "+f(r)+" | "+(s.gnd!=null?s.gnd+" "+s.med:"-")+" | "+(r.hash&&r.hash===s.hash?"same":"DIFF")+" | ceil A "+JSON.stringify(r.ceil||null)+" B "+JSON.stringify(s.ceil||null)); } }
  fs.writeFileSync(tp, ids.slice(0,3).join(","));' "$OUT/r/sweep_A.json" "$OUT/r/sweep_B.json" "$OUT/r/top3.txt" 2>&1 | tee -a "$S"
TOP3=$(cat "$OUT/r/top3.txt" 2>/dev/null); echo "profile strips (A's three with the most ground reads under soft): $TOP3" | tee -a "$S"
if [ -n "$TOP3" ]; then for side in A B; do d=$A; [ $side = B ] && d=$B; mkdir -p "$OUT/r/prof_$side"
  (cd "$d" && FLYDIY_GROUND_RASTER=1 timeout 1800 node --max-old-space-size=4000 --cpu-prof --cpu-prof-dir="$OUT/r/prof_$side" "$CI/stand.js" . $CARD "$OUT/r/prof_$side.json" --at=$TOP3 --modes=idle --grounds=soft) > "$OUT/r/prof_$side.log" 2>&1
  echo "profile $side (exit $?)" | tee -a "$S"
  node "$CI/prof.js" "$OUT/r/prof_$side" 40 2>&1 | tee -a "$S"
  rm -f "$OUT/r/prof_$side"/*.cpuprofile
done; fi
git -C "$ROOT" worktree remove --force "$BW" > /dev/null 2>&1
echo DONE | tee -a "$S"
