#!/usr/bin/env bash
# surf4-1 (* Engines · heat, 29 Dec 2026; A0: the aerodrome grid (a'') + the road cut (b), identity proven, the NEGs live, w8 / w20 / w1 profiled):
# A = this tree (REG-GRID over SURF-COST 2d 2dcf9ff219 + ci), B = 2dcf9ff219 at ../surf4_B; both built fresh; the raster env unset for
# the job, =1 for the reads and the flights.
#   1. COMMITHYGIENE on A.
#   2. PROBE (ci/surf4/probe.js): world.surface / marginGrassAt / wxAt round every aerodrome, the grid's reach, every premises road's
#      edges, and the editor's cases (E1-E6 in place + registryChanged() on A; E7 premises.set), A vs B: SAME everywhere, else RED.
#   3. THE NEGs, each on A's built core doctored IN PLACE and restored (surf3c-1's NEGs never ran: the env word was run as a command):
#      grid  - the grid never re-made (no version, no length) : must DIFFER, in the editor's phases, base + roads 0;
#      reach - the grid's reach a quarter of the box's corner circle : must DIFFER in base;
#      road  - roadDistNear asked within w / 4, not w / 2 (the second road loop) : must DIFFER in roads.
#   4. TRAJ (ci/surf4/surf_traj.js): dep:w8 / w1 / w20 C172, home C172, dep:w15 C172 + DC-3, dep:nv_strip Cub, off C172 - A vs B IDENTICAL.
#   5. STEPS (the gain): ci/surf4/steps.js w8,w20,w1, 5 rounds each, no profiler, A B A B alone - the median ms a step.
#      PROFILE (INFO): ci/surf4/probe2.js w8,w1 and w20 alone, A then B - the functions' ms a step.
#   6. Gates on A (the surface's readers + REGGRID); every red re-run on B, rows side by side.
#   7. git status at the end (surf3c-1's 'tracked source changed after: 1' named).
#   bash ci/surf4/run.sh <abs out dir>
set -u
unset FLYDIY_GROUND_RASTER FLYDIY_MAXRECT SURF_GMTIME
OUT="${1:?out dir}"; mkdir -p "$OUT/tA" "$OUT/tB" "$OUT/prof"; S="$OUT/summary.txt"; : > "$S"
ROOT="$(git rev-parse --show-toplevel)"; CI="$ROOT/ci/surf4"; A="$ROOT/flyDiy"; BW="$ROOT/../surf4_B"; B="$BW/flyDiy"
echo "A $(git -C "$ROOT" rev-parse HEAD)" | tee -a "$S"
(cd "$A" && node tools/run_gates.js --no-build --only=COMMITHYGIENE > "$OUT/hygiene.log" 2>&1); echo "COMMITHYGIENE exit $?" | tee -a "$S"; grep -E "COMMITHYGIENE +(PASS|FAIL)" "$OUT/hygiene.log" | tee -a "$S" || echo "ERROR COMMITHYGIENE: no verdict line" | tee -a "$S"
rm -rf "$BW"; git -C "$ROOT" worktree prune; git -C "$ROOT" worktree add -f "$BW" 2dcf9ff219004bef35b7e070ac521c9cc1241404 > /dev/null 2>&1; echo "B $(git -C "$BW" rev-parse HEAD)" | tee -a "$S"
(cd "$A" && node tools/build.js > "$OUT/build_A.log" 2>&1); echo "build A exit $?" | tee -a "$S"
(cd "$B" && node tools/build.js > "$OUT/build_B.log" 2>&1); echo "build B exit $?" | tee -a "$S"
# (surf4: `env` - surf3c-1 ran a third argument FLYDIY_STALE_OK=1 as a command, so the doctored probe never started)
probe() { (cd "$1" && env FLYDIY_GROUND_RASTER=1 "${@:3}" timeout 2400 node --max-old-space-size=4000 "$CI/probe.js" . "$2") >> "$OUT/probe.log" 2>&1; echo "probe $2 exit $?" >> "$OUT/probe.log"; }
# 2. PROBE A vs B
probe "$A" "$OUT/pA.json" & probe "$B" "$OUT/pB.json" & wait
tail -n 4 "$OUT/probe.log" | cut -c1-900 | tee -a "$S"
node "$CI/cmp.js" "$OUT/pA.json" "$OUT/pB.json" > "$OUT/cmp.txt" 2>&1; echo "PROBE exit $? (0 = SAME)" | tee -a "$S"; cut -c1-400 "$OUT/cmp.txt" | tee -a "$S"
# 3. the NEGs
CORE="$A/tools/flight_core.js"; SHA0=$(sha1sum "$CORE" | cut -c1-40); cp "$CORE" "$OUT/core_A.bak"
dif() { grep -E "^  $2: " "$OUT/neg_$1.txt" | sed -E 's/.* points, ([0-9]+) differ.*/\1/' | awk '{s+=$1} END {print (NR ? s : "?")}'; }
neg() {  # <tag> <anchor> <replacement>
  cp "$OUT/core_A.bak" "$CORE"
  node -e 'const fs=require("fs"),[f,a,b,m]=process.argv.slice(1);let s=fs.readFileSync(f,"utf8");const n=s.split(a).length-1;if(n!==1){console.log("MUT-ANCHOR x"+n);process.exit(3)}
s=s.split(a).join(b)+"\n;globalThis.__SURF_MUT = "+JSON.stringify(m)+";\n";fs.writeFileSync(f,s);console.log("doctored + marker "+m)' "$CORE" "$2" "$3" "$1" > "$OUT/neg_$1.doc" 2>&1
  echo "NEG $1: $(cat "$OUT/neg_$1.doc")" | tee -a "$S"; grep -q doctored "$OUT/neg_$1.doc" || { echo "ERROR NEG $1: not doctored" | tee -a "$S"; return; }
  probe "$A" "$OUT/pN_$1.json" FLYDIY_STALE_OK=1
  [ -f "$OUT/pN_$1.json" ] || { echo "ERROR NEG $1: the doctored probe wrote nothing ($(tail -n 3 "$OUT/probe.log" | cut -c1-300 | tr '\n' ' '))" | tee -a "$S"; return; }
  node "$CI/cmp.js" "$OUT/pN_$1.json" "$OUT/pB.json" --expect-diff > "$OUT/neg_$1.txt" 2>&1; echo "NEG $1 exit $? (0 = CAUGHT)" | tee -a "$S"; cut -c1-400 "$OUT/neg_$1.txt" | tee -a "$S"
  grep -q "mut $1 /" "$OUT/neg_$1.txt" && echo "NEG $1 marker read" | tee -a "$S" || echo "ERROR NEG $1: marker not read" | tee -a "$S"; }
neg grid "if (regGrid && regGrid.ver === REG_VER && regGrid.n === n) return regGrid.cells;" "if (regGrid) return regGrid.cells;"
if [ -f "$OUT/neg_grid.txt" ]; then b=$(dif grid "(base|roads)"); e=$(dif grid "E[0-9]_[a-zA-Z]+")
  echo "NEG grid by phase: base + roads $b differ, the editor's phases $e differ -> $([ "$b" = 0 ] && [ "$e" != "?" ] && [ "$e" != 0 ] && echo "the editor's changes reach the grid" || echo "CHECK: expected base + roads 0 and the editor's > 0")" | tee -a "$S"; fi
neg reach "Math.sqrt(hl * hl + hw * hw)) * (1 + 1e-6) + 1;" "Math.sqrt(hl * hl + hw * hw)) * 0.25;"
if [ -f "$OUT/neg_reach.txt" ]; then b=$(dif reach base); echo "NEG reach by phase: base $b differ -> $([ "$b" != "?" ] && [ "$b" != 0 ] && echo "a reach too tight is seen" || echo "CHECK: expected base > 0")" | tee -a "$S"; fi
neg road "{ const i = G.R[n]; if (inBB(roadBB[i], L[0], L[1]) && roadDistNear(roadObjs[i], L[0], L[1], roadObjs[i].w / 2)" "{ const i = G.R[n]; if (inBB(roadBB[i], L[0], L[1]) && roadDistNear(roadObjs[i], L[0], L[1], roadObjs[i].w / 4)"
if [ -f "$OUT/neg_road.txt" ]; then b=$(dif road roads); echo "NEG road by phase: roads $b differ -> $([ "$b" != "?" ] && [ "$b" != 0 ] && echo "a road cut too tight is seen" || echo "CHECK: expected roads > 0")" | tee -a "$S"; fi
cp "$OUT/core_A.bak" "$CORE"; [ "$(sha1sum "$CORE" | cut -c1-40)" = "$SHA0" ] && echo "A's core restored ($SHA0)" | tee -a "$S" || { echo "ERROR A's core NOT restored - the rest skipped" | tee -a "$S"; echo DONE | tee -a "$S"; exit 0; }
# 4. TRAJ (3 at a time)
C172=builds/cessna172r_2026-11-08.json; CUB=builds/cub_2026-09-20_corrected.json; DC3=builds/candidates/dc3_2026-10.json
i=0; for sc in "dep:w8:$C172" "dep:w1:$C172" "dep:w20:$C172" "home:$C172" "dep:w15:$C172" "dep:w15:$DC3" "dep:nv_strip:$CUB" "off:$C172"; do f=$(echo "$sc" | tr ':/+' '___')
  for side in A B; do d=$A; [ $side = B ] && d=$B
    (cd "$d" && FLYDIY_GROUND_RASTER=1 timeout 3000 node --max-old-space-size=4000 "$CI/surf_traj.js" . "$sc" "$OUT/t$side/$f.json") >> "$OUT/fly.log" 2>&1 & i=$((i+1)); [ $((i % 3)) = 0 ] && wait; done; done; wait
node "$CI/traj_cmp.js" "$OUT/tA" "$OUT/tB" > "$OUT/traj_cmp.txt" 2>&1; echo "TRAJ exit $?" | tee -a "$S"; cut -c1-500 "$OUT/traj_cmp.txt" | tee -a "$S"
# 5. STEPS (alone, A B A B) and the PROFILE (INFO)
for side in A B A B; do d=$A; [ $side = B ] && d=$B; (cd "$ROOT" && FLYDIY_GROUND_RASTER=1 timeout 1800 node --max-old-space-size=4000 ci/surf4/steps.js "$d" w8,w20,w1 5) >> "$OUT/prof/steps_wall_$side.log" 2>&1; echo "== STEPS $side (exit $?)" | tee -a "$S"; tail -n 3 "$OUT/prof/steps_wall_$side.log" | cut -c1-200 | tee -a "$S"; done
for side in A B; do d=$A; [ $side = B ] && d=$B; for sp in w8,w1 w20; do (cd "$ROOT" && FLYDIY_GROUND_RASTER=1 timeout 1800 node --max-old-space-size=4000 ci/surf4/probe2.js "$d" $sp) > "$OUT/prof/prof_${side}_${sp/,/_}.log" 2>&1; echo "== PROFILE $side $sp (exit $?)" | tee -a "$S"; grep -E "^== |regSurf|regMargin|inRunBox|regList|regCells|roadDist|giveWay|aeroSurfRaw" "$OUT/prof/prof_${side}_${sp/,/_}.log" | cut -c1-200 | tee -a "$S"; done; done
# 6. gates on A; reds on B
L=REGGRID,GRASSSIDES,PREMISES,PREMRASTER,SCENERYED,TESTFIELD,DUST,MUDLADDER,TAXICLEAR,LOOKS,TOUR,VEHICLE,TOW,TRAILER,WATERRAMP,DMGDRIVE,DMGNOSEOVER,FLOATSCLASSIC,LIGHT
pick() { grep -hE "^[A-Z0-9]+(\[[0-9/]+\])? +(PASS|FAIL|SKIP)" "$@" | sort -u; }
gates() { local T="$1" tag="$2" only="$3"; (cd "$T" && node tools/run_gates.js --no-build --only=$only --jobs=2 > "$OUT/gates_$tag.log" 2>&1); echo "gates $tag exit $?" | tee -a "$S"; pick "$OUT/gates_$tag.log" > "$OUT/gates_$tag.lines"; }
gates "$A" A "$L"; miss=""; for g in $(echo "$L" | tr , ' '); do grep -qE "^$g(\[[0-9/]+\])? +(PASS|FAIL|SKIP)" "$OUT/gates_A.lines" || miss="$miss $g"; done
cat "$OUT/gates_A.lines" | tee -a "$S"; [ -n "$miss" ] && echo "ERROR gates with no verdict line on A:$miss" | tee -a "$S"
awk '/=== REGGRID ===/{f=1;next} /^=== /{f=0} f' "$OUT/gates_A.log" | grep -E "^  (ok|FAIL) " | cut -c1-260 >> "$S"
RED=$(grep -E " FAIL" "$OUT/gates_A.lines" | awk '{print $1}' | sed 's/\[.*//' | grep -v '^REGGRID$' | sort -u | paste -sd, -)
if [ -n "$RED" ]; then gates "$B" B "$RED"; echo "== reds on A ($RED), the same gates on B:" | tee -a "$S"; cat "$OUT/gates_B.lines" | tee -a "$S"
  for g in $(echo "$RED" | tr , ' '); do echo "== $g FAIL rows A / B" >> "$S"; for t in A B; do echo "-- $t" >> "$S"; awk -v g="=== $g ===" '$0==g{f=1;next} /^=== /{f=0} f' "$OUT/gates_$t.log" | grep -E "FAIL" | grep -vE "^GATE " | head -20 >> "$S"; done; done
else echo "gates: no red on A (REGGRID aside: B has no grid)" | tee -a "$S"; fi
git -C "$ROOT" worktree remove --force "$BW" > /dev/null 2>&1
echo "== git status at the end (tracked files changed by the job):" | tee -a "$S"; git -C "$ROOT" status --porcelain --untracked-files=no | head -20 | tee -a "$S"
echo DONE | tee -a "$S"
