#!/bin/bash
# livery-skinwrap-1 (* Livery, 24 Dec): SKIN-PROGRAMS tier 1 - ?skinwrap=garage on claude/skinwrap-wip 03804fb1d: one tree, two
# boots: B = the plain URL, A = the same URL + &skinwrap=garage. program_census.js, 1 boot each, linkless (the counts: three's sources and
# keys). Forced checkout, HEAD checked, built. Never commits; writes only ci/livery-skinwrap-1/. Usage: bash livery_skinwrap_1.sh
set -u
REPO=$(pwd); OUT=$REPO/ci/livery-skinwrap-1; mkdir -p "$OUT"; LOG=$OUT/summary.txt
C=03804fb1daeb6265462478b7cb75d719f9b4367c   # the switch
git fetch -q origin claude/skinwrap-wip || true
WT=$REPO/../livery-skinwrap-wt
[ -d "$WT" ] || git worktree add -q --detach "$WT" $C
echo "livery-skinwrap-1: tree $C; B = plain URL, A = +skinwrap=garage" > "$LOG"
cd "$WT" && git checkout -q -f --detach "$C" && git clean -fdq flyDiy
if [ "$(git rev-parse HEAD)" != "$C" ]; then echo "CHECKOUT FAILED" >> "$LOG"; exit 1; fi
(cd flyDiy && node tools/build.js > "$OUT/build.log" 2>&1) || echo "BUILD FAILED" >> "$LOG"
for side in B A; do
  cd "$WT"; X=""; [ $side = A ] && X="&skinwrap=garage"
  node flyDiy/tools/_serve.js 8361 . > "$OUT/serve_$side.log" 2>&1 & SV=$!
  sleep 3
  # 1. linkless: the counts (three's sources and keys)
  timeout 1500 node flyDiy/tools/program_census.js --url "http://localhost:8361/flyDiy/dev.html?world=jolene$X" --boots 1 --linkless \
    --out "$OUT/census_$side.json" > "$OUT/census_$side.out" 2>&1
  echo "census $side exit $?" >> "$LOG"
  kill $SV 2>/dev/null; wait $SV 2>/dev/null
  cd "$REPO"
  { echo "== $side ($X)"; grep -E "boot 1: [0-9]+ links|keyed apart|ERROR|error|Error|failed" "$OUT/census_$side.out" | head -8; } >> "$LOG"
done
# the skin's programs, by owner, on each side (progOwner 'aircraft / skin / ...')
for side in B A; do
  node -e "
    const j = JSON.parse(require('fs').readFileSync(process.argv[1], 'utf8'));
    const s = JSON.stringify(j); const m = s.match(/aircraft \\/ skin[^\"]*/g) || [];
    console.log('$side: ' + m.length + ' skin owner mentions');" "$OUT/census_$side.json" >> "$LOG" 2>&1
done
echo "livery-skinwrap-1 DONE" >> "$LOG"
cat "$LOG"
