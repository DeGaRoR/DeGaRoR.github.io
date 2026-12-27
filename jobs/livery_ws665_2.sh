#!/bin/bash
# livery-ws665-2 (* Livery, 27 Dec, WS-665, after livery-ws665-1): THE FINE PASS - the smallest cowl front widening
# (cw_taperW 0.70 -> 0.76..0.80) with engY 0.18 / 0.17 / 0.16 that brings GATE COWLCLIP's reader to 0 on the Cherokee with
# its cheeks gone (cw_lobeN 0); the cowl's half width in cm at the cylinders and the nose ring for each; the propeller's
# clearance in the stance for engY 0.17. On * Planes' claude/planes-piper-1 45da8518e2, the card untouched (over-JSON).
# Writes only ci/livery-ws665-2/; never commits. Usage from the repo root, on claude/livery-jobs: bash jobs/livery_ws665_2.sh
set -u
REPO=$(pwd); J=$REPO/jobs; OUT=$REPO/ci/livery-ws665-2; mkdir -p "$OUT"; LOG=$OUT/summary.txt
C=45da8518e2bf59dbea7c9990e6bf09be567b0c9b; GATEC=0d607ec04d95d1ae91320fe433a4fff0c9a3d091
git fetch -q origin claude/planes-piper-1 claude/cherokee-cowl-onb3-wip || true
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
run(){ r=$(timeout 600 node --max-old-space-size=4096 tools/_cowlclip_ws665.js --clip $CARD "$1" 2>&1 | grep -E "outside the cowl" | cut -c1-200); echo "CLIP $1 -> $r" >> "$LOG"; }
wid(){ echo "WIDTH $(timeout 600 node --max-old-space-size=4096 "$J/ws665_width.js" . $CARD "$1" 2>&1 | tail -1 | cut -c1-600)" >> "$LOG"; }
for t in 0.70 0.76 0.78 0.80 0.85; do wid "{\"cw_lobeN\":0,\"cw_taperW\":$t}"; done
for y in 0.18 0.17 0.16; do for t in 0.76 0.77 0.78 0.79 0.80; do run "{\"cw_lobeN\":0,\"engY\":$y,\"cw_taperW\":$t}"; done; done
for t in 0.86 0.88 0.90; do run "{\"cw_lobeN\":0,\"cw_taperW\":$t}"; done
echo "PROP $(timeout 600 node --max-old-space-size=4096 "$J/ws665_prop.js" . $CARD '{"cw_lobeN":0,"engY":0.17}' 2>&1 | tail -1 | cut -c1-600)" >> "$LOG"
rm -f tools/_cowlclip_ws665.js; cd "$REPO"; (cd "$WT" && git checkout -q -f -- . 2>/dev/null)
echo "livery-ws665-2 DONE" >> "$LOG"
cat "$LOG"
