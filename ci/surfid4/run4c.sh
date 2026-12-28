#!/usr/bin/env bash
# surfid-4c (* Engines · heat, 28 Dec 2026): surfid-4's three open rows, where they can bite (A0 on surfid-4's TRAJ).
#   A = this tree (claude/engines-surf-2 a4ec69232f + ci), B = f307ca888b at ../surf4c_B; both built fresh; raster env unset
#   for the job, =1 for the flights and the profiles. bash ci/surfid4/run4c.sh <abs out dir>
#   1. FLOAT: the floats' flight A B A B, ONE AT A TIME (no neighbour on the clock), every world.groundMaxRect call timed
#      (SURF_GMTIME=1: calls, us a call, the box's area): is the new ceiling dearer over the water? hashes A = B.
#   2. SOIL ON A WEATHER STRIP: nv_strip (grasswx, code 21) with the soil cycled (dep+soil) and the wear scales moved every
#      frame (dep+wear), A vs B IDENTICAL; and each must DIFFER from the plain dep:nv_strip flight (the soil reaches the
#      wheels there), else ERROR - surfid-4's home+soil/home+wear ran where no weather strip lies and proved nothing.
#   3. NEG low50 where the island's ceiling reaches the flight (off the strip, nv_strip - the GND rows of surfid-4 show the
#      old ceiling reading more there): A's core 0.5 m low (marker low50) on off:C172, off:Cub, dep:nv_strip:Cub,
#      dep+soil:nv_strip:Cub - each must DIFFER from B. (surfid-4 flew it at HOME, under premises that cover the ground: 0 of 3.)
#   4. PROFILE (INFO): the w15 departure (C172, DC-3) on A, CPU self time per 10 s of the taxi and per phase - the Plateau's
#      cost named; and HOME's C172 as the reference.
set -u
unset FLYDIY_GROUND_RASTER FLYDIY_MAXRECT SURF_GMTIME
OUT="${1:?out dir}"; mkdir -p "$OUT/f" "$OUT/tA" "$OUT/tB" "$OUT/tM" "$OUT/prof"; S="$OUT/summary.txt"; : > "$S"
ROOT="$(git rev-parse --show-toplevel)"; CI="$ROOT/ci/surfid4"; A="$ROOT/flyDiy"; BW="$ROOT/../surf4c_B"; B="$BW/flyDiy"
echo "A $(git -C "$ROOT" rev-parse HEAD)" | tee -a "$S"
rm -rf "$BW"; git -C "$ROOT" worktree prune; git -C "$ROOT" worktree add -f "$BW" f307ca888b > /dev/null 2>&1; echo "B $(git -C "$BW" rev-parse HEAD)" | tee -a "$S"
(cd "$A" && node tools/build.js > "$OUT/build_A.log" 2>&1); echo "build A exit $?" | tee -a "$S"
(cd "$B" && node tools/build.js > "$OUT/build_B.log" 2>&1); echo "build B exit $?" | tee -a "$S"
C172=builds/cessna172r_2026-11-08.json; CUB=builds/cub_2026-09-20_corrected.json; DC3=builds/candidates/dc3_2026-10.json; PA18=builds/pa18_floats_2026-10-23.json
fly() {  # <out json> <tree> <scenario> [env...]
  local o="$1" d="$2" sc="$3"; shift 3
  (cd "$d" && env FLYDIY_GROUND_RASTER=1 "$@" timeout 3000 node --max-old-space-size=4000 "$CI/surf_traj.js" . "$sc" "$o") >> "$OUT/fly.log" 2>&1; }
J() { node -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1]));console.log(eval(process.argv[2]))' "$@"; }
# 1. FLOAT, one at a time
for r in 1 2; do for side in A B; do d=$A; [ $side = B ] && d=$B
  fly "$OUT/f/${side}$r.json" "$d" "float:$PA18" SURF_GMTIME=1
  echo "FLOAT $side$r: $(J "$OUT/f/${side}$r.json" '(j.err?"ERR "+j.err.split("\n")[0]:"hash "+j.hash.slice(0,16)+" | ms "+JSON.stringify(j.ms)+" | gnd "+JSON.stringify(j.gnd)+" | groundMaxRect "+JSON.stringify(j.gm))')" | tee -a "$S"; done; done
h=$(for f in "$OUT"/f/*.json; do J "$f" 'j.hash'; done | sort -u | wc -l); echo "FLOAT hashes: $h distinct (1 = A and B the same flight)" | tee -a "$S"
# 2. SOIL on nv_strip (3 at a time), plus the plain flight on A as the soil's reference
SC2="dep:nv_strip:$CUB dep+soil:nv_strip:$CUB dep+wear:nv_strip:$CUB off:$C172 off:$CUB"
i=0; for sc in $SC2; do f=$(echo "$sc" | tr ':/+' '___'); for side in A B; do d=$A; [ $side = B ] && d=$B
  fly "$OUT/t$side/$f.json" "$d" "$sc" & i=$((i+1)); [ $((i % 3)) = 0 ] && wait; done; done; wait
node "$CI/traj_cmp.js" "$OUT/tA" "$OUT/tB" > "$OUT/traj_cmp.txt" 2>&1; echo "TRAJ exit $?" | tee -a "$S"; cut -c1-500 "$OUT/traj_cmp.txt" | tee -a "$S"
P=$(J "$OUT/tA/dep_nv_strip_builds_cub_2026-09-20_corrected.json" 'j.hash')
for m in soil wear; do q=$(J "$OUT/tA/dep_${m}_nv_strip_builds_cub_2026-09-20_corrected.json" 'j.hash')
  echo "SOIL dep+$m:nv_strip vs the plain flight: $([ -n "$q" ] && [ "$q" != "$P" ] && echo "DIFFERENT (${q:0:16} / ${P:0:16}) - the soil reaches the wheels: the row tests the ceiling under a live soil" || echo "ERROR the same hash (${q:0:16}) - the soil does not reach this flight")" | tee -a "$S"; done
# 3. NEG low50 (A's built core doctored IN PLACE, restored after)
CORE="$A/tools/flight_core.js"; SHA0=$(sha1sum "$CORE" | cut -c1-40); cp "$CORE" "$OUT/core_A.bak"
node -e '
const fs=require("fs"),f=process.argv[1];let s=fs.readFileSync(f,"utf8");
const a="  return m === -Infinity ? m : m + MR_EPS;",n=s.split(a).length-1;if(n!==1){console.log("MUT-ANCHOR x"+n);process.exit(3)}
s=s.split(a).join("  return m === -Infinity ? m : m - 0.5;")+"\n;globalThis.__SURF_MUT = \"low50\";\n";fs.writeFileSync(f,s);console.log("doctored (0.5 m low) + marker low50")' "$CORE" > "$OUT/mut_low50.doc" 2>&1; echo "NEG low50: $(cat "$OUT/mut_low50.doc")" | tee -a "$S"
if grep -q doctored "$OUT/mut_low50.doc"; then
  NS="off:$C172 off:$CUB dep:nv_strip:$CUB dep+soil:nv_strip:$CUB"
  for sc in $NS; do fly "$OUT/tM/$(echo "$sc" | tr ':/+' '___').json" "$A" "$sc" FLYDIY_STALE_OK=1 & done; wait
  mkdir -p "$OUT/tBs"; for sc in $NS; do cp "$OUT/tB/$(echo "$sc" | tr ':/+' '___').json" "$OUT/tBs/" 2>/dev/null; done
  node "$CI/traj_cmp.js" "$OUT/tM" "$OUT/tBs" > "$OUT/neg_low50.txt" 2>&1; e=$?
  mk=$(node -e 'const fs=require("fs");const d=process.argv[1];const m=fs.readdirSync(d).map(f=>JSON.parse(fs.readFileSync(d+"/"+f)).mut);console.log(m.length===4&&m.every(x=>x==="low50")?"marker low50 x4":"MARKER WRONG "+JSON.stringify(m))' "$OUT/tM")
  nd=$(grep -c ': DIFF' "$OUT/neg_low50.txt"); ne=$(grep -c ': ERROR' "$OUT/neg_low50.txt")
  echo "NEG low50 TRAJ: $([ "$nd" -ge 1 ] && [ "$ne" = 0 ] && echo CAUGHT || echo "NOT CAUGHT (exit $e)"), $mk | $nd of 4 flights differ, $ne errors" | tee -a "$S"; cut -c1-300 "$OUT/neg_low50.txt" >> "$S"
fi
cp "$OUT/core_A.bak" "$CORE"; [ "$(sha1sum "$CORE" | cut -c1-40)" = "$SHA0" ] && echo "A's core restored" | tee -a "$S" || { echo "ERROR A's core NOT restored - profiles skipped" | tee -a "$S"; echo DONE | tee -a "$S"; exit 0; }
# 4. PROFILES (INFO), one at a time
for pc in "w15 $C172 w15_C172" "w15 $DC3 w15_DC3" "HOME $C172 HOME_C172"; do set -- $pc
  (cd "$A" && FLYDIY_GROUND_RASTER=1 timeout 3000 node --max-old-space-size=4000 "$CI/prof_ad.js" . "$1" "$2" "$OUT/prof" "$3") > "$OUT/prof/$3.log" 2>&1
  echo "== PROFILE $3 (exit $?)" | tee -a "$S"; grep -vE "^PROF " "$OUT/prof/$3.log" | cut -c1-260 | tee -a "$S"; grep -E "^PROF " "$OUT/prof/$3.log" | cut -c1-900 | tee -a "$S"; done
echo DONE | tee -a "$S"
