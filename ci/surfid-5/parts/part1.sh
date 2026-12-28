#!/usr/bin/env bash
# surfid-5 PART 1 of 4 (WORKER-2): the lines of ci/surfid4/run5.sh (e6c91b54b) verbatim, cut at section boundaries because the whole job (~3 h) outlasts the 2-hour cap of one task here; the out dir and both trees carry over.
set -u
unset FLYDIY_GROUND_RASTER FLYDIY_MAXRECT
OUT="${1:?out dir}"; mkdir -p "$OUT/tA" "$OUT/tB" "$OUT/tM"; S="$OUT/summary.txt"; : > "$S"
ROOT="$(git rev-parse --show-toplevel)"; CI="$ROOT/ci/surfid4"; A="$ROOT/flyDiy"; BW="$ROOT/../surf5_B"; B="$BW/flyDiy"
echo "A $(git -C "$ROOT" rev-parse HEAD)  FLYDIY_GROUND_RASTER=${FLYDIY_GROUND_RASTER-unset}" | tee -a "$S"
(cd "$A" && node tools/run_gates.js --no-build --only=COMMITHYGIENE > "$OUT/hygiene.log" 2>&1); echo "COMMITHYGIENE exit $?" | tee -a "$S"; grep -E "COMMITHYGIENE +(PASS|FAIL)" "$OUT/hygiene.log" | tee -a "$S" || echo "ERROR COMMITHYGIENE: no verdict line" | tee -a "$S"
rm -rf "$BW"; git -C "$ROOT" worktree prune; git -C "$ROOT" worktree add -f "$BW" f307ca888b > /dev/null 2>&1; echo "B $(git -C "$BW" rev-parse HEAD)" | tee -a "$S"
(cd "$A" && node tools/build.js > "$OUT/build_A.log" 2>&1); echo "build A exit $?" | tee -a "$S"
(cd "$B" && node tools/build.js > "$OUT/build_B.log" 2>&1); echo "build B exit $?" | tee -a "$S"
# 3. MR
(cd "$A" && FLYDIY_GROUND_RASTER=1 node --max-old-space-size=6000 "$CI/mr_probe.js" . "$OUT/mr_new.json") > "$OUT/mr_new.log" 2>&1 &
(cd "$A" && FLYDIY_GROUND_RASTER=1 FLYDIY_MAXRECT=old node --max-old-space-size=6000 "$CI/mr_probe.js" . "$OUT/mr_old.json") > "$OUT/mr_old.log" 2>&1 &
wait; tail -1 "$OUT/mr_new.log" | cut -c1-400 | tee -a "$S"; tail -1 "$OUT/mr_old.log" | cut -c1-400 | tee -a "$S"
node "$CI/mr_cmp.js" "$OUT/mr_new.json" "$OUT/mr_old.json" MR > "$OUT/mr_cmp.txt" 2>&1; echo "MR exit $?" | tee -a "$S"; cat "$OUT/mr_cmp.txt" | cut -c1-500 | tee -a "$S"
# 4. TRAJ (3 at a time)
C172=builds/cessna172r_2026-11-08.json; CUB=builds/cub_2026-09-20_corrected.json; DC3=builds/candidates/dc3_2026-10.json
SC="home:$C172 home:$CUB home:$DC3 shed:$C172 shed:$DC3 dep:w15:$C172 dep:w3:$C172 dep:nv_strip:$CUB off:$CUB off:$C172 float:builds/pa18_floats_2026-10-23.json burst:builds/pa18_floats_2026-10-23.json dep+soil:nv_strip:$CUB dep+wear:nv_strip:$CUB"
fly() {  # <side dir> <tree> <scenario> [env...]
  local o="$1" d="$2" sc="$3" f; f=$(echo "$sc" | tr ':/+' '___'); shift 3
  (cd "$d" && env FLYDIY_GROUND_RASTER=1 SURF_GMTIME=1 "$@" timeout 3000 node --max-old-space-size=4000 "$CI/surf_traj.js" . "$sc" "$o/$f.json") >> "$o.log" 2>&1; }
i=0; for sc in $SC; do for side in A B; do d=$A; [ $side = B ] && d=$B
  fly "$OUT/t$side" "$d" "$sc" & i=$((i+1)); [ $((i % 3)) = 0 ] && wait; done; done; wait
node "$CI/traj_cmp.js" "$OUT/tA" "$OUT/tB" > "$OUT/traj_cmp.txt" 2>&1; echo "TRAJ exit $?" | tee -a "$S"; cat "$OUT/traj_cmp.txt" | cut -c1-700 | tee -a "$S"
# the soil reaches the wheels on nv_strip (each soil flight's hash differs from the plain one), and every ceiling call's cost A / B (INFO)
node -e 'const fs=require("fs"),p=require("path"),d=process.argv[1],L=fs.readdirSync(d+"/tA").sort(),J=f=>{try{return JSON.parse(fs.readFileSync(p.join(d,f)))}catch(e){return null}};
const P=J("tA/"+L.find(f=>/^dep_nv_strip_/.test(f)));for(const m of ["soil","wear"]){const q=J("tA/"+L.find(f=>f.startsWith("dep_"+m+"_nv_strip_")));console.log("SOIL dep+"+m+":nv_strip vs the plain flight: "+(P&&q&&q.hash&&P.hash&&q.hash!==P.hash?"DIFFERENT ("+q.hash.slice(0,16)+" / "+P.hash.slice(0,16)+") - the soil reaches the wheels":"ERROR the same hash or no file - the soil does not reach this flight"))}
for(const f of L){const a=J("tA/"+f),b=J("tB/"+f);if(a&&b)console.log("GM "+a.scenario+" | us a call A "+(a.gm&&a.gm.usPerCall)+" / B "+(b.gm&&b.gm.usPerCall)+" | box m2 "+(a.gm&&a.gm.calls?Math.round(a.gm.areaM2/a.gm.calls):"-")+(a.startGround!=null?" | start ground "+a.startGround.toFixed(2):""))}' "$OUT" | cut -c1-300 | tee -a "$S"
node -e 'const fs=require("fs"),p=require("path");for(const f of fs.readdirSync(process.argv[1]+"/tA").sort()){const a=JSON.parse(fs.readFileSync(p.join(process.argv[1],"tA",f))),bp=p.join(process.argv[1],"tB",f);if(!fs.existsSync(bp))continue;const b=JSON.parse(fs.readFileSync(bp));console.log("GND "+a.scenario+" | "+Object.keys(b.gnd||{}).map(w=>w+" read "+(a.gnd&&a.gnd[w]?a.gnd[w].sampled:"-")+"/"+b.gnd[w].sampled).join(", ")+" (nodes read a frame, after/before; INFO)")}' "$OUT" | cut -c1-500 | tee -a "$S"
