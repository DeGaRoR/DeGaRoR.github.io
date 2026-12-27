#!/usr/bin/env bash
# SURF-COST proof, surface part, surfid-3 (* Engines · heat, 28 Dec 2026). bash ci/surfid3/run.sh <abs out dir>
#   Why a third: surfid-2's identity stands (A and B each in its own tree), but its NEGs never ran the doctored code -
#   surf_id.js built its world with island_node.islandWorld, which requires the tree's tools/flight_core.js whatever
#   FLYDIY_CORE says. Now: the world is made by the core under test (C.makeWorld), and a doctored core carries a marker
#   (globalThis.__SURF_MUT = '<id>', appended here) that the answers file must report, or the NEG is an ERROR.
#   And: the cooked island has no strip box that decides an answer (every strip is drawn: its cover kill already stops a
#   give-way), so the box cut and the cached trig were equivalent there. SYN now adds DECLARED, UNDRAWN strip boxes over the
#   synthetic shoulders (w3, w2) and re-aims them in place: info.boxDecisive must be > 0 (else a harness ERROR).
#   A = this tree (claude/engines-surf-1 f307ca888b + ci), B = d33acdc92a built fresh in ../surf3_B.
#   1. identity A vs B: REAL (jolene as cooked, + the RECORD change) and SYN (synthetic shoulders + undrawn boxes + RECORD)
#   2. NEGs, each a doctored copy of A's core vs B, all on SYN: stale_trig, tight_cut, shared_shoulders.
#      CAUGHT = the marker is the mutant's AND the compare exits 1 with >= 1 DIFF line; exit 2 / no marker = ERROR; exit 0 = NOT CAUGHT.
#   3. INFO (not a verdict): stale_trig and tight_cut on REAL too - expected NOT CAUGHT (no decisive box on the cooked island).
set -u
OUT="${1:?out dir}"; mkdir -p "$OUT/sid"; S="$OUT/summary.txt"; : > "$S"
ROOT="$(git rev-parse --show-toplevel)"; CI="$ROOT/ci/surfid3"; A="$ROOT/flyDiy"; BW="$ROOT/../surf3_B"; B="$BW/flyDiy"
export FLYDIY_GROUND_RASTER=1   # (as the page: build.js sets window.FLYDIY_GROUND_RASTER = rq !== '0'; this job runs no gate)
echo "A $(git -C "$ROOT" rev-parse HEAD)" | tee -a "$S"
rm -rf "$BW"; git -C "$ROOT" worktree prune; git -C "$ROOT" worktree add -f "$BW" d33acdc92a > /dev/null 2>&1; echo "B $(git -C "$BW" rev-parse HEAD)" | tee -a "$S"
(cd "$A" && node tools/build.js > "$OUT/build_A.log" 2>&1); echo "build A exit $?" | tee -a "$S"
(cd "$B" && node tools/build.js > "$OUT/build_B.log" 2>&1); echo "build B exit $?" | tee -a "$S"
sid() { local syn="$1" tree="$2" core="$3" out="$4"
  (cd "$tree" && env SURF_SYN=$syn ${core:+FLYDIY_CORE=$core} node --max-old-space-size=6000 "$CI/surf_id.js" . "$out") > "${out%.json}.log" 2>&1; }
cmp() { node --max-old-space-size=6000 "$CI/surf_cmp.js" "$1" "$2" "$3" > "$4"; echo $?; }
for M in REAL:0 SYN:1; do t=${M%%:*}; y=${M#*:}
  sid $y "$A" "" "$OUT/sid/A_$t.json" & sid $y "$B" "" "$OUT/sid/B_$t.json" & wait
  tail -2 "$OUT/sid/A_$t.log" | cut -c1-500 | tee -a "$S"; tail -2 "$OUT/sid/B_$t.log" | cut -c1-500 | tee -a "$S"
  e=$(cmp "$OUT/sid/A_$t.json" "$OUT/sid/B_$t.json" $t "$OUT/surf_cmp_$t.txt")
  echo "IDENTITY $t: $( [ "$e" = 0 ] && echo IDENTICAL || { [ "$e" = 1 ] && echo DIFF || echo ERROR; } ) (exit $e) - $(tail -1 "$OUT/surf_cmp_$t.txt" | cut -c1-420)" | tee -a "$S"
  grep -E ": (DIFF|MISSING|COUNT)| ERROR " "$OUT/surf_cmp_$t.txt" | head -20 | tee -a "$S"; done
neg() { local id="$1" t="$2" y="$3" from="$4" to="$5" kind="$6" f="$A/tools/flight_core_mut_$1_$2.js" M="$OUT/sid/M_$1_$2"
  node -e "const fs=require('fs');let s=fs.readFileSync(process.argv[1],'utf8');const a=process.argv[2],b=process.argv[3];const n=s.split(a).length-1;if(n<1){console.log('MUT-ANCHOR-MISSING');process.exit(3)}s=s.split(a).join(b)+'\n;globalThis.__SURF_MUT = '+JSON.stringify(process.argv[5])+';\n';fs.writeFileSync(process.argv[4],s);console.log('doctored x'+n)" "$A/tools/flight_core.js" "$from" "$to" "$f" "$id" > "$M.doc" 2>&1
  local dc=$?
  sid $y "$A" "$f" "$M.json"
  local mk; mk=$(node -e "try{const r=JSON.parse(require('fs').readFileSync(process.argv[1]));console.log(r.info&&r.info.mut||'none')}catch(e){console.log('unreadable')}" "$M.json")
  local e; e=$(cmp "$M.json" "$OUT/sid/B_$t.json" "MUT_$id" "$OUT/mut_${id}_$t.txt"); local d; d=$(grep -c ': DIFF' "$OUT/mut_${id}_$t.txt")
  local v="NOT CAUGHT"; if [ $dc != 0 ]; then v="ERROR (the mutant's anchor is missing)"; elif [ "$mk" != "$id" ]; then v="ERROR (the world did not run the doctored core: marker '$mk')";
    elif [ "$e" = 1 ] && [ "$d" -gt 0 ]; then v="CAUGHT"; elif [ "$e" = 2 ]; then v="ERROR (crash / harness error)"; fi
  echo "$kind $id on $t ($(cat "$M.doc"), marker $mk): $v - $d probes differ; e.g. $(grep -m2 ': DIFF' "$OUT/mut_${id}_$t.txt" | cut -c1-260 | paste -sd'|' -)" | tee -a "$S"
  grep -m3 " ERROR " "$OUT/mut_${id}_$t.txt" | tee -a "$S"; rm -f "$f"; }
TRIG_A='if (!t || t.h !== a.hdg)'; TRIG_B='if (!t)'
CUT_A='const R = (a.len + a.wid) / 2 + 1,'; CUT_B='const R = (a.len + a.wid) / 4,'
SH_A=$'      if (shN !== excl.length) { shL.length = 0; for (const e of excl) if (e.shoulder) shL.push(e); shN = excl.length; }\n      if (!shL.length) return null;\n      const L = F.toLocal(x, z);\n      for (const e of shL) if'
SH_B=$'      const SL = globalThis.__SURF_SHL || (globalThis.__SURF_SHL = excl.filter(e => e.shoulder));\n      if (!SL.length) return null;\n      const L = F.toLocal(x, z);\n      for (const e of SL) if'
neg stale_trig SYN 1 "$TRIG_A" "$TRIG_B" NEG & neg tight_cut SYN 1 "$CUT_A" "$CUT_B" NEG & neg shared_shoulders SYN 1 "$SH_A" "$SH_B" NEG & wait
neg stale_trig REAL 0 "$TRIG_A" "$TRIG_B" INFO & neg tight_cut REAL 0 "$CUT_A" "$CUT_B" INFO & wait
rm -f "$OUT"/sid/*.json
echo DONE | tee -a "$S"
