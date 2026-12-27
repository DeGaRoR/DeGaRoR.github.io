#!/usr/bin/env bash
# SURF-COST proof, surface part, FIXED (surfid-1 / -1s crashed: W.setPremises is W.premises.set, and W.premises is a handle
# whose .overlay answers - the premises' own readers were not probed). bash ci/surfid2/run.sh <abs out dir>
#   A = this tree (claude/engines-surf-1 f307ca888b + ci), B = d33acdc92a built fresh in ../surf2_B.
#   1. identity A vs B on jolene as cooked (REAL) and on jolene with synthetic GRAVEL shoulders (SYN), each with the RECORD change
#   2. NEGs, each a doctored copy of A's core vs B: stale_trig + tight_cut on REAL, shared_shoulders on SYN.
#      CAUGHT = the compare exits 1 with >= 1 DIFF line; exit 2 (a crash, a harness error) = ERROR; exit 0 = NOT CAUGHT.
set -u
OUT="${1:?out dir}"; mkdir -p "$OUT/sid"; S="$OUT/summary.txt"; : > "$S"
ROOT="$(git rev-parse --show-toplevel)"; CI="$ROOT/ci/surfid2"; A="$ROOT/flyDiy"; BW="$ROOT/../surf2_B"; B="$BW/flyDiy"
export FLYDIY_GROUND_RASTER=1
echo "A $(git -C "$ROOT" rev-parse HEAD)" | tee -a "$S"
rm -rf "$BW"; git -C "$ROOT" worktree add -f "$BW" d33acdc92a > /dev/null 2>&1; echo "B $(git -C "$BW" rev-parse HEAD)" | tee -a "$S"
(cd "$A" && node tools/build.js > "$OUT/build_A.log" 2>&1); echo "build A exit $?" | tee -a "$S"
(cd "$B" && node tools/build.js > "$OUT/build_B.log" 2>&1); echo "build B exit $?" | tee -a "$S"
sid() { local tag="$1" syn="$2" tree="$3" core="$4" out="$5"
  (cd "$tree" && env SURF_SYN=$syn ${core:+FLYDIY_CORE=$core} node --max-old-space-size=6000 "$CI/surf_id.js" . "$out") > "${out%.json}.log" 2>&1; }
cmp() { node "$CI/surf_cmp.js" "$1" "$2" "$3" > "$4"; echo $?; }
for M in REAL:0 SYN:1; do t=${M%%:*}; y=${M#*:}
  sid $t $y "$A" "" "$OUT/sid/A_$t.json" & sid $t $y "$B" "" "$OUT/sid/B_$t.json" & wait
  tail -2 "$OUT/sid/A_$t.log" | cut -c1-400 | tee -a "$S"; tail -2 "$OUT/sid/B_$t.log" | cut -c1-400 | tee -a "$S"
  e=$(cmp "$OUT/sid/A_$t.json" "$OUT/sid/B_$t.json" $t "$OUT/surf_cmp_$t.txt")
  echo "IDENTITY $t: $( [ "$e" = 0 ] && echo IDENTICAL || { [ "$e" = 1 ] && echo DIFF || echo ERROR; } ) (exit $e) - $(tail -1 "$OUT/surf_cmp_$t.txt" | cut -c1-400)" | tee -a "$S"
  grep -E ": (DIFF|MISSING|COUNT)| ERROR " "$OUT/surf_cmp_$t.txt" | head -20 | tee -a "$S"; done
neg() { local id="$1" t="$2" y="$3" from="$4" to="$5" f="$A/tools/flight_core_mut_$1.js"
  node -e "const fs=require('fs');let s=fs.readFileSync(process.argv[1],'utf8');const a=process.argv[2],b=process.argv[3];const n=s.split(a).length-1;if(n<1){console.log('MUT-ANCHOR-MISSING');process.exit(3)}s=s.split(a).join(b);fs.writeFileSync(process.argv[4],s);console.log('doctored x'+n)" "$A/tools/flight_core.js" "$from" "$to" "$f" > "$OUT/sid/mut_$id.doc" 2>&1
  local dc=$?
  sid $t $y "$A" "$f" "$OUT/sid/M_$id.json"
  local e; e=$(cmp "$OUT/sid/M_$id.json" "$OUT/sid/B_$t.json" "MUT_$id" "$OUT/mut_$id.txt"); local d; d=$(grep -c ': DIFF' "$OUT/mut_$id.txt")
  local v="NOT CAUGHT"; if [ $dc != 0 ]; then v="ERROR (the mutant's anchor is missing)"; elif [ "$e" = 1 ] && [ "$d" -gt 0 ]; then v="CAUGHT"; elif [ "$e" = 2 ]; then v="ERROR (crash / harness error)"; fi
  echo "NEG $id on $t ($(cat "$OUT/sid/mut_$id.doc")): $v - $d probes differ; e.g. $(grep -m1 ': DIFF' "$OUT/mut_$id.txt" | cut -c1-240)" | tee -a "$S"
  grep -m3 " ERROR " "$OUT/mut_$id.txt" | tee -a "$S"; rm -f "$f"; }
neg stale_trig REAL 0 'if (!t || t.h !== a.hdg)' 'if (!t)' &
neg tight_cut REAL 0 'const R = (a.len + a.wid) / 2 + 1,' 'const R = (a.len + a.wid) / 4,' &
neg shared_shoulders SYN 1 $'      if (shN !== excl.length) { shL.length = 0; for (const e of excl) if (e.shoulder) shL.push(e); shN = excl.length; }\n      if (!shL.length) return null;\n      const L = F.toLocal(x, z);\n      for (const e of shL) if' $'      const SL = globalThis.__SURF_SHL || (globalThis.__SURF_SHL = excl.filter(e => e.shoulder));\n      if (!SL.length) return null;\n      const L = F.toLocal(x, z);\n      for (const e of SL) if' &
wait
rm -f "$OUT"/sid/*.json
echo DONE | tee -a "$S"
