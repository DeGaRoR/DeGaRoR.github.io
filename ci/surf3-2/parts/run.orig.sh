#!/usr/bin/env bash
# surf3-2 (surf3-1 re-cut on the rebased surf-3: claude/engines-surf-3b over SURF-COST 2 ddd254ac36) (* Engines · heat, 28 Dec 2026): SURF-COST 3's proof. A = this tree (claude/engines-surf-3 + ci), B = SURF-COST 2
# (ddd254ac36, its parent) at ../surf3_B; both built fresh; raster env unset for the job, =1 for the reads and the flights.
#   1. COMMITHYGIENE on A.
#   2. PROBE (ci/surf3/probe.js): world.surface / marginGrassAt / wxAt round every aerodrome + the editor's cases (a strip
#      moved, re-aimed, resized, ADDED, its hdg put back, a record replaced), A vs B: SAME at every point, else RED.
#   3. NEG cut: A's core with regMargin's distance cut too tight (a.len / 4) - the probe must DIFFER (CAUGHT), marker read.
#      NEG cache: A's core with the trig cache blind to a new hdg (made once a record) - the probe must DIFFER, and in an
#      editor phase (E2 / E6), not in base: the editor's case reaches the cache.
#   4. TRAJ (ci/surfid4/surf_traj.js): dep:w15 C172, dep:w15 DC-3, home C172, dep:nv_strip Cub, off C172 - A vs B IDENTICAL.
#   5. PROFILE (INFO): the w15 departure C172 on A (prof_ad.js) - beside surfid-4d's on B's code.
#   6. Gates on A at their own defaults (the surface's readers); every red re-run on B, rows side by side.
#   bash ci/surf3/run.sh <abs out dir>
set -u
unset FLYDIY_GROUND_RASTER FLYDIY_MAXRECT SURF_GMTIME
OUT="${1:?out dir}"; mkdir -p "$OUT/tA" "$OUT/tB" "$OUT/prof"; S="$OUT/summary.txt"; : > "$S"
ROOT="$(git rev-parse --show-toplevel)"; CI="$ROOT/ci/surf3"; C4="$ROOT/ci/surfid4"; A="$ROOT/flyDiy"; BW="$ROOT/../surf3_B"; B="$BW/flyDiy"
echo "A $(git -C "$ROOT" rev-parse HEAD)" | tee -a "$S"
(cd "$A" && node tools/run_gates.js --no-build --only=COMMITHYGIENE > "$OUT/hygiene.log" 2>&1); echo "COMMITHYGIENE exit $?" | tee -a "$S"; grep -E "COMMITHYGIENE +(PASS|FAIL)" "$OUT/hygiene.log" | tee -a "$S" || echo "ERROR COMMITHYGIENE: no verdict line" | tee -a "$S"
rm -rf "$BW"; git -C "$ROOT" worktree prune; git -C "$ROOT" worktree add -f "$BW" ddd254ac36 > /dev/null 2>&1; echo "B $(git -C "$BW" rev-parse HEAD)" | tee -a "$S"
(cd "$A" && node tools/build.js > "$OUT/build_A.log" 2>&1); echo "build A exit $?" | tee -a "$S"
(cd "$B" && node tools/build.js > "$OUT/build_B.log" 2>&1); echo "build B exit $?" | tee -a "$S"
probe() { (cd "$1" && FLYDIY_GROUND_RASTER=1 "${@:3}" timeout 2400 node --max-old-space-size=4000 "$CI/probe.js" . "$2") >> "$OUT/probe.log" 2>&1; }
# 2. PROBE A vs B
probe "$A" "$OUT/pA.json" & probe "$B" "$OUT/pB.json" & wait
tail -n 2 "$OUT/probe.log" | cut -c1-600 | tee -a "$S"
node "$CI/cmp.js" "$OUT/pA.json" "$OUT/pB.json" > "$OUT/cmp.txt" 2>&1; echo "PROBE exit $? (0 = SAME)" | tee -a "$S"; cut -c1-400 "$OUT/cmp.txt" | tee -a "$S"
# 3. the NEGs (A's built core doctored IN PLACE, restored after each)
CORE="$A/tools/flight_core.js"; SHA0=$(sha1sum "$CORE" | cut -c1-40); cp "$CORE" "$OUT/core_A.bak"
neg() {  # <tag> <anchor> <replacement>
  cp "$OUT/core_A.bak" "$CORE"
  node -e 'const fs=require("fs"),[f,a,b,m]=process.argv.slice(1);let s=fs.readFileSync(f,"utf8");const n=s.split(a).length-1;if(n!==1){console.log("MUT-ANCHOR x"+n);process.exit(3)}
s=s.split(a).join(b)+"\n;globalThis.__SURF_MUT = "+JSON.stringify(m)+";\n";fs.writeFileSync(f,s);console.log("doctored + marker "+m)' "$CORE" "$2" "$3" "$1" > "$OUT/neg_$1.doc" 2>&1
  echo "NEG $1: $(cat "$OUT/neg_$1.doc")" | tee -a "$S"; grep -q doctored "$OUT/neg_$1.doc" || return
  probe "$A" "$OUT/pN_$1.json" FLYDIY_STALE_OK=1
  node "$CI/cmp.js" "$OUT/pN_$1.json" "$OUT/pB.json" --expect-diff > "$OUT/neg_$1.txt" 2>&1; echo "NEG $1 exit $? (0 = CAUGHT)" | tee -a "$S"; cut -c1-400 "$OUT/neg_$1.txt" | tee -a "$S"
  grep -q "mut $1 /" "$OUT/neg_$1.txt" && echo "NEG $1 marker read" | tee -a "$S" || echo "ERROR NEG $1: marker not read" | tee -a "$S"; }
neg cut "      const mR = a.len / 2 + 20 + a.wid / 2 + 6 + 1, mdx = x - a.x, mdz = z - a.z;" "      const mR = a.len / 4, mdx = x - a.x, mdz = z - a.z;"
neg cache "if (!t || t.h !== a.hdg) { t = { h: a.hdg," "if (!t) { t = { h: a.hdg,"
if [ -f "$OUT/neg_cache.txt" ]; then
  b=$(grep -E "^  base: " "$OUT/neg_cache.txt" | sed -E 's/.* points, ([0-9]+) differ.*/\1/'); e=$(grep -E "^  E(2|6)_" "$OUT/neg_cache.txt" | sed -E 's/.* points, ([0-9]+) differ.*/\1/' | awk "{s+=\$1} END {print (NR ? s : \"?\")}")
  echo "NEG cache by phase: base $b differ, E2 + E6 $e differ -> $([ "$b" = 0 ] && [ "${e:-0}" != 0 ] && [ "$e" != "?" ] && echo "the editor's case reaches the cache" || echo "CHECK: expected base 0 and E2+E6 > 0")" | tee -a "$S"; fi
cp "$OUT/core_A.bak" "$CORE"; [ "$(sha1sum "$CORE" | cut -c1-40)" = "$SHA0" ] && echo "A's core restored ($SHA0)" | tee -a "$S" || { echo "ERROR A's core NOT restored - the rest skipped" | tee -a "$S"; echo DONE | tee -a "$S"; exit 0; }
# 4. TRAJ (3 at a time)
C172=builds/cessna172r_2026-11-08.json; CUB=builds/cub_2026-09-20_corrected.json; DC3=builds/candidates/dc3_2026-10.json
i=0; for sc in "dep:w15:$C172" "dep:w15:$DC3" "home:$C172" "dep:nv_strip:$CUB" "off:$C172"; do f=$(echo "$sc" | tr ':/+' '___')
  for side in A B; do d=$A; [ $side = B ] && d=$B
    (cd "$d" && FLYDIY_GROUND_RASTER=1 timeout 3000 node --max-old-space-size=4000 "$C4/surf_traj.js" . "$sc" "$OUT/t$side/$f.json") >> "$OUT/fly.log" 2>&1 & i=$((i+1)); [ $((i % 3)) = 0 ] && wait; done; done; wait
node "$C4/traj_cmp.js" "$OUT/tA" "$OUT/tB" > "$OUT/traj_cmp.txt" 2>&1; echo "TRAJ exit $?" | tee -a "$S"; cut -c1-500 "$OUT/traj_cmp.txt" | tee -a "$S"
# 5. PROFILE (INFO), alone
(cd "$A" && FLYDIY_GROUND_RASTER=1 timeout 3000 node --max-old-space-size=4000 "$C4/prof_ad.js" . w15 "$C172" "$OUT/prof" w15_C172) > "$OUT/prof/w15_C172.log" 2>&1
echo "== PROFILE w15_C172 on A (exit $?)" | tee -a "$S"; grep -vE "^PROF " "$OUT/prof/w15_C172.log" | cut -c1-260 | tee -a "$S"; grep -E "^PROF (stand|taxi0[0-4]|ROLL)" "$OUT/prof/w15_C172.log" | cut -c1-700 | tee -a "$S"
# 6. gates on A; reds on B
L=GRASSSIDES,PREMISES,PREMRASTER,SCENERYED,TESTFIELD,DUST,MUDLADDER,TAXICLEAR,LOOKS,TOUR,VEHICLE,TOW,TRAILER,WATERRAMP,DMGDRIVE,DMGNOSEOVER,FLOATSCLASSIC,LIGHT
pick() { grep -hE "^[A-Z0-9]+(\[[0-9/]+\])? +(PASS|FAIL|SKIP)" "$@" | sort -u; }
gates() { local T="$1" tag="$2" only="$3"; (cd "$T" && node tools/run_gates.js --no-build --only=$only --jobs=2 > "$OUT/gates_$tag.log" 2>&1); echo "gates $tag exit $?" | tee -a "$S"; pick "$OUT/gates_$tag.log" > "$OUT/gates_$tag.lines"; }
gates "$A" A "$L"; miss=""; for g in $(echo "$L" | tr , ' '); do grep -qE "^$g(\[[0-9/]+\])? +(PASS|FAIL|SKIP)" "$OUT/gates_A.lines" || miss="$miss $g"; done
cat "$OUT/gates_A.lines" | tee -a "$S"; [ -n "$miss" ] && echo "ERROR gates with no verdict line on A:$miss" | tee -a "$S"
RED=$(grep -E " FAIL" "$OUT/gates_A.lines" | awk '{print $1}' | sed 's/\[.*//' | sort -u | paste -sd, -)
if [ -n "$RED" ]; then gates "$B" B "$RED"; echo "== reds on A ($RED), the same gates on B:" | tee -a "$S"; cat "$OUT/gates_B.lines" | tee -a "$S"
  for g in $(echo "$RED" | tr , ' '); do echo "== $g FAIL rows A / B" >> "$S"; for t in A B; do echo "-- $t" >> "$S"; awk -v g="=== $g ===" '$0==g{f=1;next} /^=== /{f=0} f' "$OUT/gates_$t.log" | grep -E "FAIL" | grep -vE "^GATE " | head -20 >> "$S"; done; done
else echo "gates: no red on A" | tee -a "$S"; fi
git -C "$ROOT" worktree remove --force "$BW" > /dev/null 2>&1
echo DONE | tee -a "$S"
