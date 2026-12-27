#!/usr/bin/env bash
# SURF-COST proof, part S (REDS: the shared-shoulders NEG needs shoulders). bash ci/surfid1s/run.sh <abs out dir>
# A = this tree (claude/engines-surf-1 + ci), B = d33acdc92a built fresh in ../surfS_B. SURF_SYN=1: jolene's record with
# synthetic GRAVEL shoulders beside the HOME, w2 and w3 runways (both cores read the same record). Every answer A vs B
# (must be identical), then the shared_shoulders mutant of A's core vs B (must DIFFER), and the two other NEGs again here.
set -u
OUT="${1:?out dir}"; mkdir -p "$OUT/sid"; S="$OUT/summary.txt"; : > "$S"
ROOT="$(git rev-parse --show-toplevel)"; CI="$ROOT/ci/surfid1s"; A="$ROOT/flyDiy"; BW="$ROOT/../surfS_B"; B="$BW/flyDiy"
export FLYDIY_GROUND_RASTER=1 SURF_SYN=1
echo "A $(git -C "$ROOT" rev-parse HEAD)" | tee -a "$S"
rm -rf "$BW"; git -C "$ROOT" worktree add -f "$BW" d33acdc92a > /dev/null 2>&1; echo "B $(git -C "$BW" rev-parse HEAD)" | tee -a "$S"
(cd "$A" && node tools/build.js > "$OUT/build_A.log" 2>&1); echo "build A exit $?" | tee -a "$S"
(cd "$B" && node tools/build.js > "$OUT/build_B.log" 2>&1); echo "build B exit $?" | tee -a "$S"
(cd "$A" && node --max-old-space-size=6000 "$CI/surf_id.js" . "$OUT/sid/A.json") > "$OUT/sid/A.log" 2>&1 &
(cd "$B" && node --max-old-space-size=6000 "$CI/surf_id.js" . "$OUT/sid/B.json") > "$OUT/sid/B.log" 2>&1 &
wait; tail -2 "$OUT/sid/A.log" | tee -a "$S"; tail -2 "$OUT/sid/B.log" | tee -a "$S"
node "$CI/surf_cmp.js" "$OUT/sid/A.json" "$OUT/sid/B.json" SYN > "$OUT/surf_cmp.txt"; echo "SYN identity exit $?" | tee -a "$S"; tail -1 "$OUT/surf_cmp.txt" | cut -c1-500 | tee -a "$S"
mut() { local id="$1" from="$2" to="$3" f="$A/tools/flight_core_mut_$1.js"
  node -e "const fs=require('fs');let s=fs.readFileSync(process.argv[1],'utf8');const a=process.argv[2],b=process.argv[3];const n=s.split(a).length-1;if(n<1){console.log('MUT-ANCHOR-MISSING');process.exit(3)}s=s.split(a).join(b);fs.writeFileSync(process.argv[4],s);console.log('doctored x'+n)" "$A/tools/flight_core.js" "$from" "$to" "$f" > "$OUT/sid/mut_$id.doc" 2>&1
  (cd "$A" && FLYDIY_CORE="$f" node --max-old-space-size=6000 "$CI/surf_id.js" . "$OUT/sid/M_$id.json") > "$OUT/sid/M_$id.log" 2>&1
  node "$CI/surf_cmp.js" "$OUT/sid/M_$id.json" "$OUT/sid/B.json" "MUT_$id" > "$OUT/mut_$id.txt"; local e=$?
  echo "NEG $id ($(cat "$OUT/sid/mut_$id.doc")): $( [ $e = 1 ] && echo "RED as it must - $(grep -c ': DIFF' "$OUT/mut_$id.txt") probes differ, e.g. $(grep -m1 ': DIFF' "$OUT/mut_$id.txt" | cut -c1-240)" || echo "NOT RED (exit $e) - the probes miss it")" | tee -a "$S"; rm -f "$f"; }
mut shared_shoulders $'      if (shN !== excl.length) { shL.length = 0; for (const e of excl) if (e.shoulder) shL.push(e); shN = excl.length; }\n      if (!shL.length) return null;\n      const L = F.toLocal(x, z);\n      for (const e of shL) if' $'      const SL = globalThis.__SURF_SHL || (globalThis.__SURF_SHL = excl.filter(e => e.shoulder));\n      if (!SL.length) return null;\n      const L = F.toLocal(x, z);\n      for (const e of SL) if' &
mut tight_cut 'const R = (a.len + a.wid) / 2 + 1,' 'const R = (a.len + a.wid) / 4,' &
wait
rm -f "$OUT"/sid/*.json
echo DONE | tee -a "$S"
