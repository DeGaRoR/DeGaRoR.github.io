#!/bin/bash
# livery-ws615-8 (* Livery, 25 Dec, WS-615 step 3b, 26 Dec): the fairings name their section (spat), on claude/ws615-wip dc41e9b15 - every gate that reads the gear fairings, the join or the skin
# (on brutus-3 8c0eaed12). 1) jobs/ws615_partprobe.js: the Cub-type (Cub + s1Fair 1) and the player Cherokee drawn
# headless, each fairing's baked area; 2) the gates that read the skin, the livery and the decal block, on the built
# tree; every non-PASS gate run again alone on the base 8c0eaed12. Writes only ci/livery-ws615-8/; never commits.
# Usage from the repo root, on claude/livery-jobs: bash jobs/livery_ws615_1.sh
set -u
REPO=$(pwd); J=$REPO/jobs; OUT=$REPO/ci/livery-ws615-8; mkdir -p "$OUT"; LOG=$OUT/summary.txt
C=dc41e9b15c0ed1205a4367a7370d6ff4c0bc3913; BASE=8c0eaed12d2a0f31c903c0670a5b2ad3f0566462
GATES=PARTBAKE,SKINMAT,EDBUGS,WEATHER,LIVERY,LIVERY10,LIVERYFRAME,LIVERYREACH,LIVERYSET,LIVERYSTICKERS,LIVERYSTROKE,LIVERYTEXT,STICKERFIT,MONOWHEEL,WILGAGEAR,BUILT,COMMITHYGIENE
export FLYDIY_PROCURE_NOCACHE=1 FLYDIY_JOIN_NOCACHE=1
git fetch -q origin claude/ws615-wip claude/a0-brutus-3 || true
WT=$REPO/../livery-ws615-wt
run_tree() {   # $1 sha, $2 tag, $3 gate list
  [ -d "$WT" ] || git worktree add -q --detach "$WT" "$1"
  (cd "$WT" && git checkout -q -f --detach "$1" && git clean -fdq flyDiy && rm -rf flyDiy/tools/.joincache)
  echo "$2: HEAD $(cd "$WT" && git rev-parse HEAD) (want $1)" >> "$LOG"
  [ "$(cd "$WT" && git rev-parse HEAD)" = "$1" ] || { echo "$2 CHECKOUT FAILED" >> "$LOG"; return 1; }
  (cd "$WT/flyDiy" && node tools/build.js > "$OUT/$2_build.log" 2>&1) || echo "$2 BUILD FAILED" >> "$LOG"
  (cd "$WT/flyDiy" && timeout 5400 node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --verbose --only=$3 > "$OUT/$2_gates.log" 2>&1)
  echo "$2 gates exit $? (HEAD after $(cd "$WT" && git rev-parse --short HEAD))" >> "$LOG"
}
: > "$LOG"
run_tree "$C" ws615 "$GATES"
(cd "$WT/flyDiy" && timeout 900 node --max-old-space-size=4096 "$J/ws615_partprobe.js" "$WT/flyDiy" > "$OUT/partprobe.json" 2> "$OUT/partprobe.err"); echo "partprobe exit $?" >> "$LOG"
NP=$(grep -E "^GATE [A-Z0-9_]+: (FAIL|NO VERDICT|SKIP)" "$OUT/ws615_gates.log" | sed -E 's/^GATE ([A-Z0-9_]+).*/\1/' | sort -u | paste -sd, -)
echo "non-PASS on ws615: ${NP:-none}" >> "$LOG"
if [ -n "$NP" ]; then run_tree "$BASE" base "$NP"; fi
(cd "$WT" && git checkout -q -f -- . 2>/dev/null); cd "$REPO"
{ echo "-- ws615:"; grep -E "^GATE |^ *FAIL" "$OUT/ws615_gates.log" | cut -c1-260
  [ -f "$OUT/base_gates.log" ] && { echo "-- base 8c0eaed12 (non-PASS only):"; grep -E "^GATE |^ *FAIL" "$OUT/base_gates.log" | cut -c1-260; }
  echo "-- partprobe:"; cut -c1-300 "$OUT/partprobe.json" | head -120; head -c 1500 "$OUT/partprobe.err"
  echo "livery-ws615-8 DONE"; } >> "$LOG"
cat "$LOG"
