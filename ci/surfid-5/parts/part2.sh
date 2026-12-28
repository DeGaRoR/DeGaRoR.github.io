#!/usr/bin/env bash
# surfid-5 PART 2 of 4 (WORKER-2): the lines of ci/surfid4/run5.sh (e6c91b54b) verbatim, cut at section boundaries because the whole job (~3 h) outlasts the 2-hour cap of one task here; the out dir and both trees carry over.
set -u
unset FLYDIY_GROUND_RASTER FLYDIY_MAXRECT
OUT="${1:?out dir}"; mkdir -p "$OUT/tA" "$OUT/tB" "$OUT/tM"; S="$OUT/summary.txt"
ROOT="$(git rev-parse --show-toplevel)"; CI="$ROOT/ci/surfid4"; A="$ROOT/flyDiy"; BW="$ROOT/../surf5_B"; B="$BW/flyDiy"
C172=builds/cessna172r_2026-11-08.json; CUB=builds/cub_2026-09-20_corrected.json; DC3=builds/candidates/dc3_2026-10.json
fly() {  # <side dir> <tree> <scenario> [env...]
  local o="$1" d="$2" sc="$3" f; f=$(echo "$sc" | tr ':/+' '___'); shift 3
  (cd "$d" && env FLYDIY_GROUND_RASTER=1 SURF_GMTIME=1 "$@" timeout 3000 node --max-old-space-size=4000 "$CI/surf_traj.js" . "$sc" "$o/$f.json") >> "$o.log" 2>&1; }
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
