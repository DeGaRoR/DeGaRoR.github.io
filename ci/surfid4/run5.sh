#!/usr/bin/env bash
# surfid-5 (* Engines · heat, 28 Dec 2026): SURF-COST 2 re-proven after surfid-4c (ddd254ac36: + a node the box covers whole
# answers its kept highest vertex; + a box past 300 m a side answers Infinity). surfid-4's run.sh with: the float flight ON the
# water (surfid-4's was under the forest floor and burst: kept as 'burst', a crash case), the soil rows on nv_strip (a weather
# strip; each must differ from the plain flight), NEG low50 off the strip, every groundMaxRect call timed (SURF_GMTIME, INFO).
# bash ci/surfid4/run5.sh <abs out dir>
#   A = this tree (claude/engines-surf-2 + this ci commit), B = f307ca888b (engines-surf-1, the base) in its own worktree;
#   both BUILT FRESH here. FLYDIY_GROUND_RASTER is UNSET for the job; only the probes and flights set it (=1, as the page).
#   1. COMMITHYGIENE on A.  2. both builds.
#   3. MR: the ceiling against the densely read ground (mr_probe.js) on A - the new ceiling (no bad rectangle may exist),
#      the old one (FLYDIY_MAXRECT=old, the same rectangles: none bad either, and new <= old on every one) - mr_cmp.js.
#   4. TRAJ: surfid-1's 11 flights + 3 where the soil changes under the plane (home+soil x2, home+wear: the ceiling's
#      wear margin follows the live scales), A vs B; the ground pass's counts per window (INFO).
#   5. NEGs on A's core doctored IN PLACE (restored after, its sha checked; FLYDIY_STALE_OK for it only), each with a marker:
#      low5 (the ceiling 5 cm low) - MR must turn RED; low50 (50 cm low) - the home C172 + soil flights must DIFFER from B.
#   6. surfid-1g's 20 gates on A at their own defaults (GROUNDCEIL alone, --jobs=1); every red re-run on B, rows side by side.
#   A missing verdict / result line = ERROR, never a pass.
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
# 5. NEGs (A's built core doctored IN PLACE, restored after)
CORE="$A/tools/flight_core.js"; SHA0=$(sha1sum "$CORE" | cut -c1-40); cp "$CORE" "$OUT/core_A.bak"
doctor() {  # <id> <metres low>
  cp "$OUT/core_A.bak" "$CORE"
  node -e '
const fs=require("fs"),f=process.argv[1],id=process.argv[2],lo=process.argv[3];let s=fs.readFileSync(f,"utf8");
const a="  return m === -Infinity ? m : m + MR_EPS;",n=s.split(a).length-1;if(n!==1){console.log("MUT-ANCHOR x"+n);process.exit(3)}
s=s.split(a).join("  return m === -Infinity ? m : m - "+lo+";")+"\n;globalThis.__SURF_MUT = \""+id+"\";\n";fs.writeFileSync(f,s);console.log("doctored ("+lo+" m low) + marker "+id)' "$CORE" "$1" "$2"; }
doctor low5 0.05 > "$OUT/mut_low5.doc" 2>&1; echo "NEG low5: $(cat "$OUT/mut_low5.doc")" | tee -a "$S"
if grep -q doctored "$OUT/mut_low5.doc"; then
  (cd "$A" && FLYDIY_STALE_OK=1 FLYDIY_GROUND_RASTER=1 node --max-old-space-size=6000 "$CI/mr_probe.js" . "$OUT/mr_low5.json") > "$OUT/mr_low5.log" 2>&1
  node "$CI/mr_cmp.js" "$OUT/mr_low5.json" "$OUT/mr_old.json" NEG_LOW5 --want-mut=low5 > "$OUT/neg_low5.txt" 2>&1; e=$?
  echo "NEG low5 MR: $([ $e = 1 ] && echo "CAUGHT" || echo "NOT CAUGHT (exit $e)") | $(tail -1 "$OUT/neg_low5.txt" | cut -c1-300)" | tee -a "$S"
fi
doctor low50 0.5 > "$OUT/mut_low50.doc" 2>&1; echo "NEG low50: $(cat "$OUT/mut_low50.doc")" | tee -a "$S"
if grep -q doctored "$OUT/mut_low50.doc"; then
  NS="off:$C172 off:$CUB"
  for sc in $NS; do fly "$OUT/tM" "$A" "$sc" FLYDIY_STALE_OK=1 & done; wait
  mkdir -p "$OUT/tBs"; for sc in $NS; do cp "$OUT/tB/$(echo "$sc" | tr ':/+' '___').json" "$OUT/tBs/" 2>/dev/null; done
  node "$CI/traj_cmp.js" "$OUT/tM" "$OUT/tBs" > "$OUT/neg_low50.txt" 2>&1; e=$?
  mk=$(node -e 'const fs=require("fs");const d=process.argv[1];const m=fs.readdirSync(d).map(f=>JSON.parse(fs.readFileSync(d+"/"+f)).mut);console.log(m.length===2&&m.every(x=>x==="low50")?"marker low50 x2":"MARKER WRONG "+JSON.stringify(m))' "$OUT/tM")
  echo "NEG low50 TRAJ: $([ $e = 1 ] && echo CAUGHT || echo "NOT CAUGHT (exit $e)"), $mk | $(grep -c ': DIFF' "$OUT/neg_low50.txt") of 2 flights differ" | tee -a "$S"; cut -c1-300 "$OUT/neg_low50.txt" >> "$S"
fi
cp "$OUT/core_A.bak" "$CORE"; [ "$(sha1sum "$CORE" | cut -c1-40)" = "$SHA0" ] && echo "A's core restored ($SHA0)" | tee -a "$S" || { echo "ERROR A's core NOT restored - gates skipped" | tee -a "$S"; echo DONE | tee -a "$S"; exit 0; }
# 6. the gates on A at their own defaults; reds on B
G=COOKRETRY,DMGDRIVE,DMGNOSEOVER,DUST,FLOATSCLASSIC,GRASSSIDES,LIGHT,LOOKS,MUDLADDER,PREMISES,PREMRASTER,SCENERYED,TESTFIELD,TOW,TRAILER,VEHICLE,WATERRAMP,TAXICLEAR,TOUR
ALL="$G,GROUNDCEIL"
pick() { grep -h -E "^[A-Z0-9]+(\[[0-9/]+\])? +(PASS|FAIL|SKIP)" "$@"; }
run_side() {  # <tree> <tag> <list>
  local T="$1" tag="$2" L="$3" rest gc=""
  rest=$(echo "$L" | tr , '\n' | grep -vx GROUNDCEIL | paste -sd, -)
  echo "$L" | tr , '\n' | grep -qx GROUNDCEIL && gc=1
  : > "$OUT/gates_$tag.log"
  if [ -n "$rest" ]; then (cd "$T" && node tools/run_gates.js --no-build --only=$rest --jobs=2 >> "$OUT/gates_$tag.log" 2>&1); echo "gates $tag ($rest) exit $?" | tee -a "$S"; fi
  if [ -n "$gc" ]; then (cd "$T" && node tools/run_gates.js --no-build --only=GROUNDCEIL --jobs=1 > "$OUT/gates_${tag}_gc.log" 2>&1); echo "gates $tag GROUNDCEIL alone exit $?" | tee -a "$S"; fi
  pick "$OUT/gates_$tag.log" "$OUT/gates_${tag}_gc.log" 2>/dev/null > "$OUT/gates_$tag.lines"
  local miss=""; for g in $(echo "$L" | tr , ' '); do grep -qE "^$g(\[[0-9/]+\])? +(PASS|FAIL|SKIP)" "$OUT/gates_$tag.lines" || miss="$miss $g"; done
  cat "$OUT/gates_$tag.lines" | tee -a "$S"
  [ -n "$miss" ] && echo "ERROR $tag: no verdict line for:$miss" | tee -a "$S"
}
run_side "$A" A "$ALL"
RED=$(grep -E " FAIL" "$OUT/gates_A.lines" | awk '{print $1}' | sed 's/\[.*//' | grep -E '^[A-Z0-9]+$' | sort -u | paste -sd, -)
if [ -n "$RED" ]; then echo "A's reds: $RED - re-run on B" | tee -a "$S"; run_side "$B" B "$RED"
  for g in $(echo "$RED" | tr , ' '); do a=$(grep -E "^$g " "$OUT/gates_A.lines" | awk '{print $2}' | head -1); b=$(grep -E "^$g " "$OUT/gates_B.lines" | awk '{print $2}' | head -1)
    echo "$g: A $a, B ${b:-NONE} -> $([ "$b" = FAIL ] && echo 'same red on B (not the cure; rows compared below)' || echo 'RED ON A ONLY = the cure')" | tee -a "$S"; done
  for g in $(echo "$RED" | tr , ' '); do echo "== $g FAIL rows A / B" >> "$S"; for t in A B; do echo "-- $t" >> "$S"; cat "$OUT/gates_$t.log" "$OUT/gates_${t}_gc.log" 2>/dev/null | awk -v g="=== $g ===" '$0==g{f=1;next} /^=== /{f=0} f' | grep -E "FAIL|PARKED" | grep -vE "^GATE " >> "$S"; done; done
else echo "A: no red" | tee -a "$S"; fi
rm -f "$OUT"/mr_*.json   # (the per-rectangle arrays; mr_cmp.txt holds the verdicts)
echo DONE | tee -a "$S"
