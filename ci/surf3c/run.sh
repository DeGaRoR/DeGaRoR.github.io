#!/usr/bin/env bash
# surf3c-1 (* Engines · heat, 29 Dec 2026; A0: SURF-COST 3 with the probe fixed, identical bits at w8 / w1 / w20 / HOME): A = this tree (SURF-COST 3 over SURF-COST 2b d8be8ec112 + ci), B = d8be8ec112
# at ../surf3c_B; both built fresh; raster env unset for the job, =1 for the reads and the flights. surf3-1 / -2 never had a verdict: the probe's push(...lattice) overflowed the stack on both cores (fixed: loops; the weather answers kept once, by index).
#   1. COMMITHYGIENE on A.
#   2. PROBE (ci/surf3c/probe.js): world.surface / marginGrassAt / wxAt round every aerodrome + the editor's cases (a strip
#      moved, re-aimed, resized, ADDED, its hdg put back, a record replaced), A vs B: SAME at every point, else RED.
#   3. NEG cut: A's core with regMargin's distance cut too tight (a.len / 4) - the probe must DIFFER (CAUGHT), marker read.
#      NEG cache: A's core with the trig cache blind to a new hdg (made once a record) - the probe must DIFFER, and in an
#      editor phase (E2 / E6), not in base: the editor's case reaches the cache.
#   4. TRAJ (ci/surfid4/surf_traj.js): dep:w8 / dep:w1 / dep:w20 C172 (A0: the Hiking Strip and its two references), home C172, dep:w15 C172 + DC-3, dep:nv_strip Cub, off C172 - A vs B IDENTICAL.
#   5. PROFILE (INFO): the steps alone at w8 and w1 (ci/w8probe2/probe2.js), A then B - regSurf / roadDist ms a step, the step's ms.
#   6. Gates on A at their own defaults (the surface's readers); every red re-run on B, rows side by side.
#   bash ci/surf3c/run.sh <abs out dir>
set -u
unset FLYDIY_GROUND_RASTER FLYDIY_MAXRECT SURF_GMTIME
OUT="${1:?out dir}"; mkdir -p "$OUT/tA" "$OUT/tB" "$OUT/prof"; S="$OUT/summary.txt"; : > "$S"
ROOT="$(git rev-parse --show-toplevel)"; CI="$ROOT/ci/surf3c"; C4="$ROOT/ci/surfid4"; A="$ROOT/flyDiy"; BW="$ROOT/../surf3c_B"; B="$BW/flyDiy"
echo "A $(git -C "$ROOT" rev-parse HEAD)" | tee -a "$S"
(cd "$A" && node tools/run_gates.js --no-build --only=COMMITHYGIENE > "$OUT/hygiene.log" 2>&1); echo "COMMITHYGIENE exit $?" | tee -a "$S"; grep -E "COMMITHYGIENE +(PASS|FAIL)" "$OUT/hygiene.log" | tee -a "$S" || echo "ERROR COMMITHYGIENE: no verdict line" | tee -a "$S"
rm -rf "$BW"; git -C "$ROOT" worktree prune; git -C "$ROOT" worktree add -f "$BW" d8be8ec1126a76e634fbf522144c82db8021a2b8 > /dev/null 2>&1; echo "B $(git -C "$BW" rev-parse HEAD)" | tee -a "$S"
(cd "$A" && node tools/build.js > "$OUT/build_A.log" 2>&1); echo "build A exit $?" | tee -a "$S"
(cd "$B" && node tools/build.js > "$OUT/build_B.log" 2>&1); echo "build B exit $?" | tee -a "$S"
probe() { (cd "$1" && FLYDIY_GROUND_RASTER=1 "${@:3}" timeout 2400 node --max-old-space-size=4000 "$CI/probe.js" . "$2") >> "$OUT/probe.log" 2>&1; }
# 2. PROBE A vs B
probe "$A" "$OUT/pA.json" & probe "$B" "$OUT/pB.json" & wait
tail -n 4 "$OUT/probe.log" | cut -c1-900 | tee -a "$S"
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
i=0; for sc in "dep:w8:$C172" "dep:w1:$C172" "dep:w20:$C172" "home:$C172" "dep:w15:$C172" "dep:w15:$DC3" "dep:nv_strip:$CUB" "off:$C172"; do f=$(echo "$sc" | tr ':/+' '___')
  for side in A B; do d=$A; [ $side = B ] && d=$B
    (cd "$d" && FLYDIY_GROUND_RASTER=1 timeout 3000 node --max-old-space-size=4000 "$C4/surf_traj.js" . "$sc" "$OUT/t$side/$f.json") >> "$OUT/fly.log" 2>&1 & i=$((i+1)); [ $((i % 3)) = 0 ] && wait; done; done; wait
node "$C4/traj_cmp.js" "$OUT/tA" "$OUT/tB" > "$OUT/traj_cmp.txt" 2>&1; echo "TRAJ exit $?" | tee -a "$S"; cut -c1-500 "$OUT/traj_cmp.txt" | tee -a "$S"
# 5. PROFILE (INFO), alone
for side in A B; do d=$A; [ $side = B ] && d=$B; (cd "$ROOT" && FLYDIY_GROUND_RASTER=1 timeout 1800 node --max-old-space-size=4000 ci/w8probe2/probe2.js "$d" w8,w1) > "$OUT/prof/steps_$side.log" 2>&1; echo "== PROFILE steps $side (exit $?)" | tee -a "$S"; grep -E "^== |regSurf|roadDist|regMargin|giveWay|aeroSurfRaw" "$OUT/prof/steps_$side.log" | cut -c1-200 | tee -a "$S"; done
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
