#!/usr/bin/env bash
# surfid-4b (* Engines · heat, 28 Dec 2026): surfid-4's MR step again with mr_cmp.js's two tolerances written down (A0: the
# new ceiling's +1e-6 by design; the old one's 5.7e-14 rounding, under the skip's own +1e-6), and NEG low5 read off the NEW
# side alone. A = this tree, built fresh. bash ci/surfid4/mr_only.sh <abs out dir>
set -u
unset FLYDIY_GROUND_RASTER FLYDIY_MAXRECT
OUT="${1:?out dir}"; mkdir -p "$OUT"; S="$OUT/summary.txt"; : > "$S"
ROOT="$(git rev-parse --show-toplevel)"; CI="$ROOT/ci/surfid4"; A="$ROOT/flyDiy"
echo "A $(git -C "$ROOT" rev-parse HEAD)" | tee -a "$S"
(cd "$A" && node tools/build.js > "$OUT/build_A.log" 2>&1); echo "build A exit $?" | tee -a "$S"
(cd "$A" && FLYDIY_GROUND_RASTER=1 node --max-old-space-size=6000 "$CI/mr_probe.js" . "$OUT/mr_new.json") > "$OUT/mr_new.log" 2>&1 &
(cd "$A" && FLYDIY_GROUND_RASTER=1 FLYDIY_MAXRECT=old node --max-old-space-size=6000 "$CI/mr_probe.js" . "$OUT/mr_old.json") > "$OUT/mr_old.log" 2>&1 &
wait; tail -1 "$OUT/mr_new.log" | cut -c1-400 | tee -a "$S"; tail -1 "$OUT/mr_old.log" | cut -c1-400 | tee -a "$S"
node "$CI/mr_cmp.js" "$OUT/mr_new.json" "$OUT/mr_old.json" MR > "$OUT/mr_cmp.txt" 2>&1; echo "MR exit $?" | tee -a "$S"; cut -c1-900 "$OUT/mr_cmp.txt" | tee -a "$S"
CORE="$A/tools/flight_core.js"; SHA0=$(sha1sum "$CORE" | cut -c1-40); cp "$CORE" "$OUT/core_A.bak"
node -e '
const fs=require("fs"),f=process.argv[1];let s=fs.readFileSync(f,"utf8");
const a="  return m === -Infinity ? m : m + MR_EPS;",n=s.split(a).length-1;if(n!==1){console.log("MUT-ANCHOR x"+n);process.exit(3)}
s=s.split(a).join("  return m === -Infinity ? m : m - 0.05;")+"\n;globalThis.__SURF_MUT = \"low5\";\n";fs.writeFileSync(f,s);console.log("doctored (0.05 m low) + marker low5")' "$CORE" > "$OUT/mut_low5.doc" 2>&1; echo "NEG low5: $(cat "$OUT/mut_low5.doc")" | tee -a "$S"
if grep -q doctored "$OUT/mut_low5.doc"; then
  (cd "$A" && FLYDIY_STALE_OK=1 FLYDIY_GROUND_RASTER=1 node --max-old-space-size=6000 "$CI/mr_probe.js" . "$OUT/mr_low5.json") > "$OUT/mr_low5.log" 2>&1
  node "$CI/mr_cmp.js" "$OUT/mr_low5.json" "$OUT/mr_old.json" NEG_LOW5 --want-mut=low5 > "$OUT/neg_low5.txt" 2>&1; e=$?
  nb=$(node -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1]));console.log(Object.entries(j.sets).map(([k,s])=>k+" "+s.bad).join(", "))' "$OUT/mr_low5.json" 2>/dev/null)
  echo "NEG low5 MR: $([ $e = 1 ] && echo "CAUGHT" || echo "NOT CAUGHT (exit $e)") - ground over the doctored ceiling in: $nb" | tee -a "$S"; cut -c1-600 "$OUT/neg_low5.txt" >> "$S"
fi
cp "$OUT/core_A.bak" "$CORE"; [ "$(sha1sum "$CORE" | cut -c1-40)" = "$SHA0" ] && echo "A's core restored" | tee -a "$S" || echo "ERROR A's core NOT restored" | tee -a "$S"
rm -f "$OUT"/mr_*.json
echo DONE | tee -a "$S"
