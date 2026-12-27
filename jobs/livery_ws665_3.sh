#!/bin/bash
# livery-ws665-3 (* Livery, 27 Dec eve, WS-665, A0 after the pictures): the two small dark patches above the spinner in
# "cowl close, after". engY 0.18 -> 0.16 lowered the engine AND its spinner (both stand at the cowl's axis + engY,
# _cage_eng.js ug.position) while the cowl's front opening stays on the axis (the cowl does not read engY). The row that
# moves the opening WITH the engine is cw_apOffY (the axis itself: apertureList and axisXY both read it), so
# engY 0.18 + cw_apOffY -0.02 should put the engine exactly where engY 0.16 has it and the opening back round the spinner.
# This job proves it on * Planes' claude/planes-piper-2 fd8c151849 (the card untouched, over-JSON):
#   AP   the opening's edge above / below the spinner (ws665_ap.js) for master's card (the before), the card as is,
#        the card at engY 0.18 (the old alignment) and the card at engY 0.18 + cw_apOffY -0.02 (the fix);
#   CLIP GATE COWLCLIP's reader on the card as is and on the fix (both must read 0);
#   PROP the propeller in the stance for the card and the fix (must be identical: 29.1 cm).
# Writes only ci/livery-ws665-3/; never commits. Usage from the repo root, on claude/livery-jobs: bash jobs/livery_ws665_3.sh
set -u
REPO=$(pwd); J=$REPO/jobs; OUT=$REPO/ci/livery-ws665-3; mkdir -p "$OUT"; LOG=$OUT/summary.txt
C=fd8c1518498c76015411cf016ad96b2bf2b1e77f; M=d33acdc92a; GATEC=0d607ec04d95d1ae91320fe433a4fff0c9a3d091
git fetch -q origin claude/planes-piper-2 master claude/cherokee-cowl-onb3-wip || true
WT=$REPO/../livery-ws665-wt
: > "$LOG"
[ -d "$WT" ] || git worktree add -q --detach "$WT" "$C"
(cd "$WT" && git checkout -q -f --detach "$C" && git clean -fdq flyDiy && rm -rf flyDiy/tools/.joincache)
echo "HEAD $(cd "$WT" && git rev-parse HEAD) (want $C)" >> "$LOG"
[ "$(cd "$WT" && git rev-parse HEAD)" = "$C" ] || { echo "CHECKOUT FAILED" >> "$LOG"; cat "$LOG"; exit 1; }
(cd "$WT/flyDiy" && node tools/build.js > "$OUT/build.log" 2>&1) || echo "BUILD FAILED" >> "$LOG"
git show "$GATEC:flyDiy/tools/_cowlclip_check.js" > "$WT/flyDiy/tools/_cowlclip_ws665.js" || echo "READER COPY FAILED" >> "$LOG"
cd "$WT/flyDiy" || exit 3
CARD=builds/player/pa28_cherokee_2026-12-04.json
git show "$M:flyDiy/$CARD" > tools/_ws665_before.json || echo "BEFORE CARD FAILED" >> "$LOG"
FIX='{"engY":0.18,"cw_apOffY":-0.02}'
ap(){ echo "AP $1 $2 -> $(timeout 600 node --max-old-space-size=4096 "$J/ws665_ap.js" . "$1" "$2" 2>&1 | tail -1 | cut -c1-500)" >> "$LOG"; }
run(){ r=$(timeout 600 node --max-old-space-size=4096 tools/_cowlclip_ws665.js --clip $CARD "$1" 2>&1 | grep -E "outside the cowl" | cut -c1-200); echo "CLIP $1 -> $r" >> "$LOG"; }
prop(){ echo "PROP $1 -> $(timeout 600 node --max-old-space-size=4096 "$J/ws665_prop.js" . $CARD "$1" 2>&1 | tail -1 | cut -c1-600)" >> "$LOG"; }
ap tools/_ws665_before.json '{}'
ap $CARD '{}'
ap $CARD '{"engY":0.18}'
ap $CARD "$FIX"
ap $CARD '{"engY":0.18,"cw_apOffY":-0.015}'
run '{}'
run "$FIX"
prop '{}'
prop "$FIX"
rm -f tools/_cowlclip_ws665.js tools/_ws665_before.json; cd "$REPO"; (cd "$WT" && git checkout -q -f -- . 2>/dev/null)
echo "livery-ws665-3 DONE" >> "$LOG"
cat "$LOG"
