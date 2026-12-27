#!/bin/bash
# livery-ws665-1 (* Livery, 27 Dec, WS-665, A0 for the 28 Dec release): the Cherokee with the two bulges gone (cw_lobeN 0)
# and nothing of the engine outside its cowl - which existing garage row, by how many cm, gets GATE COWLCLIP's reader to 0
# (jobs/ws665_sweep.js: the cowl wider at the cylinders, the engine stand, engY with the propeller's drop, then mixes).
# On * Planes' claude/planes-piper-1 45da8518e2 (Brutus-4 v2 + the all-moving tail; built), the player card UNCHANGED on disk: every value goes in as the reader's over-JSON;
# the reader = GATE COWLCLIP's --clip mode, its file taken from claude/cherokee-cowl-onb3-wip 0d607ec04 into the tree.
# Writes only ci/livery-ws665-1/; never commits. Usage from the repo root, on claude/livery-jobs: bash jobs/livery_ws665_1.sh
set -u
REPO=$(pwd); J=$REPO/jobs; OUT=$REPO/ci/livery-ws665-1; mkdir -p "$OUT"; LOG=$OUT/summary.txt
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
(cd "$WT/flyDiy" && timeout 9000 node "$J/ws665_sweep.js" . tools/_cowlclip_ws665.js "$J/ws665_prop.js" builds/player/pa28_cherokee_2026-12-04.json > "$OUT/sweep.log" 2>&1)
echo "sweep exit $?" >> "$LOG"
rm -f "$WT/flyDiy/tools/_cowlclip_ws665.js"; (cd "$WT" && git checkout -q -f -- . 2>/dev/null); cd "$REPO"
{ sed -n '/^==== TABLE/,$p' "$OUT/sweep.log"; grep -E "^card:|ERR" "$OUT/sweep.log" | head -20; echo "livery-ws665-1 DONE"; } >> "$LOG"
cat "$LOG"
