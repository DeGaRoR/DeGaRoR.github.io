#!/usr/bin/env bash
# SURF-COST proof (* Engines · heat, 27 Dec 2026). bash ci/surfid1/run.sh <abs out dir>
#   A = this tree (claude/engines-surf-1 f307ca888b + this ci commit), B = d33acdc92a in its own worktree, both BUILT FRESH here.
#   1. COMMITHYGIENE on A before the build.  2. both builds.  3. every surface answer A vs B (surf_id.js) + three cache/cut
#   mutants of A's core, each must DIFFER from B (NEG).  4. trajectory hashes A vs B (surf_traj.js), INFO ms.  5. the gates
#   that read 20_world.js / the surface / the premises on A; any red re-run on B.
set -u
OUT="${1:?out dir}"; mkdir -p "$OUT/sid" "$OUT/tA" "$OUT/tB"; S="$OUT/summary.txt"; : > "$S"
ROOT="$(git rev-parse --show-toplevel)"; CI="$ROOT/ci/surfid1"; A="$ROOT/flyDiy"; BW="$ROOT/../surf_B"; B="$BW/flyDiy"
export FLYDIY_GROUND_RASTER=1
echo "A $(git -C "$ROOT" rev-parse HEAD)" | tee -a "$S"
(cd "$A" && node tools/run_gates.js --no-build --only=COMMITHYGIENE > "$OUT/hygiene.log" 2>&1); echo "COMMITHYGIENE exit $?" | tee -a "$S"; grep -E "COMMITHYGIENE +(PASS|FAIL)" "$OUT/hygiene.log" | tee -a "$S"
rm -rf "$BW"; git -C "$ROOT" worktree add -f "$BW" d33acdc92a > /dev/null 2>&1; echo "B $(git -C "$BW" rev-parse HEAD)" | tee -a "$S"
(cd "$A" && node tools/build.js > "$OUT/build_A.log" 2>&1); echo "build A exit $?" | tee -a "$S"
(cd "$B" && node tools/build.js > "$OUT/build_B.log" 2>&1); echo "build B exit $?" | tee -a "$S"
# 3. surface answers
(cd "$A" && node --max-old-space-size=6000 "$CI/surf_id.js" . "$OUT/sid/A.json") > "$OUT/sid/A.log" 2>&1 &
(cd "$B" && node --max-old-space-size=6000 "$CI/surf_id.js" . "$OUT/sid/B.json") > "$OUT/sid/B.log" 2>&1 &
wait; tail -1 "$OUT/sid/A.log" | tee -a "$S"; tail -1 "$OUT/sid/B.log" | tee -a "$S"
node "$CI/surf_cmp.js" "$OUT/sid/A.json" "$OUT/sid/B.json" SURF > "$OUT/surf_cmp.txt"; echo "SURF exit $?" | tee -a "$S"; tail -1 "$OUT/surf_cmp.txt" | cut -c1-400 | tee -a "$S"
# the mutants (NEG): each a doctored copy of A's built core; each must DIFFER from B somewhere
mut() { local id="$1" from="$2" to="$3" f="$A/tools/flight_core_mut_$1.js"
  node -e "const fs=require('fs');let s=fs.readFileSync(process.argv[1],'utf8');const a=process.argv[2],b=process.argv[3];const n=s.split(a).length-1;if(n<1){console.log('MUT-ANCHOR-MISSING');process.exit(3)}s=s.split(a).join(b);fs.writeFileSync(process.argv[4],s);console.log('doctored x'+n)" "$A/tools/flight_core.js" "$from" "$to" "$f" > "$OUT/sid/mut_$id.doc" 2>&1
  (cd "$A" && FLYDIY_CORE="$f" node --max-old-space-size=6000 "$CI/surf_id.js" . "$OUT/sid/M_$id.json") > "$OUT/sid/M_$id.log" 2>&1
  node "$CI/surf_cmp.js" "$OUT/sid/M_$id.json" "$OUT/sid/B.json" "MUT_$id" > "$OUT/mut_$id.txt"; local e=$?
  echo "NEG $id ($(cat "$OUT/sid/mut_$id.doc")): $( [ $e = 1 ] && echo "RED as it must - $(grep -c ': DIFF' "$OUT/mut_$id.txt") probes differ, e.g. $(grep -m1 ': DIFF' "$OUT/mut_$id.txt" | cut -c1-220)" || echo "NOT RED (exit $e) - the probes miss it")" | tee -a "$S"; rm -f "$f"; }
mut stale_trig 'if (!t || t.h !== a.hdg)' 'if (!t)' &
mut tight_cut 'const R = (a.len + a.wid) / 2 + 1,' 'const R = (a.len + a.wid) / 4,' &
wait
mut shared_shoulders $'      if (shN !== excl.length) { shL.length = 0; for (const e of excl) if (e.shoulder) shL.push(e); shN = excl.length; }\n      if (!shL.length) return null;\n      const L = F.toLocal(x, z);\n      for (const e of shL) if' $'      const SL = globalThis.__SURF_SHL || (globalThis.__SURF_SHL = excl.filter(e => e.shoulder));\n      if (!SL.length) return null;\n      const L = F.toLocal(x, z);\n      for (const e of SL) if'
grep -h "NEG shared_shoulders" "$S" > /dev/null || true
# 4. trajectories (3 at a time)
SC="home:builds/cessna172r_2026-11-08.json home:builds/cub_2026-09-20_corrected.json home:builds/candidates/dc3_2026-10.json shed:builds/cessna172r_2026-11-08.json shed:builds/candidates/dc3_2026-10.json dep:w15:builds/cessna172r_2026-11-08.json dep:w3:builds/cessna172r_2026-11-08.json dep:nv_strip:builds/cub_2026-09-20_corrected.json off:builds/cub_2026-09-20_corrected.json off:builds/cessna172r_2026-11-08.json float:builds/pa18_floats_2026-10-23.json"
i=0; for sc in $SC; do f=$(echo "$sc" | tr ':/' '__'); for side in A B; do d=$A; [ $side = B ] && d=$B
  (cd "$d" && timeout 3000 node --max-old-space-size=4000 "$CI/surf_traj.js" . "$sc" "$OUT/t$side/$f.json") >> "$OUT/t$side.log" 2>&1 &
  i=$((i+1)); [ $((i % 3)) = 0 ] && wait; done; done; wait
node "$CI/traj_cmp.js" "$OUT/tA" "$OUT/tB" > "$OUT/traj_cmp.txt"; echo "TRAJ exit $?" | tee -a "$S"; cat "$OUT/traj_cmp.txt" | cut -c1-600 | tee -a "$S"
# 5. the gates on A; reds re-run on B
G=COOKRETRY,DMGDRIVE,DMGNOSEOVER,DUST,FLOATSCLASSIC,GRASSSIDES,LIGHT,LOOKS,MUDLADDER,PREMISES,PREMRASTER,SCENERYED,TESTFIELD,TOW,TRAILER,VEHICLE,WATERRAMP,GROUNDCEIL,TAXICLEAR,TOUR
(cd "$A" && node tools/run_gates.js --no-build --only=$G --jobs=2 > "$OUT/gates_A.log" 2>&1); echo "gates A exit $?" | tee -a "$S"
grep -h -E "^[A-Z0-9]+(\[[0-9/]+\])? +(PASS|FAIL|SKIP)|^BATTERY" "$OUT/gates_A.log" | tee "$OUT/gates_A.lines" | tee -a "$S"
RED=$(grep -E " FAIL" "$OUT/gates_A.lines" | awk '{print $1}' | sed 's/\[.*//' | sort -u | paste -sd, -)
if [ -n "$RED" ]; then (cd "$B" && node tools/run_gates.js --no-build --only=$RED --jobs=2 > "$OUT/gates_B.log" 2>&1); echo "gates B (A's reds: $RED) exit $?" | tee -a "$S"
  grep -h -E "^[A-Z0-9]+(\[[0-9/]+\])? +(PASS|FAIL|SKIP)|^BATTERY" "$OUT/gates_B.log" | tee -a "$S"; fi
rm -f "$OUT"/sid/*.json   # (the answer files are ~100 MB; the comparisons above hold every result)
echo DONE | tee -a "$S"
