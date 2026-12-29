#!/usr/bin/env bash
# ci input samebits-2 (WS-752, not for merging): claude/planes-floor-1 c4be868754 (the floor cure + GATE SAMEBITS + THE NOSE FIT
# FOLLOWS THE MOUNT) with the Cherokee's new card (fd8c151849, WS-751): SAMEBITS core + SAMEBITSSELF through the runner (the
# new gate's door), SAMEBITS on the two settle-once cards (list:11 camel, list:95 pc6 skis), and the tank gates the nose fit's
# key and mountMoved touch (TANKTAIL, TANKMOUNT, TANKBAYS, JOINPARITY, FLYTANK). From flyDiy/: bash ci_input/samebits2/job.sh <out>
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
st "HEAD $(git rev-parse HEAD)"
for f in tools/_samebits_check.js tools/run_gates.js tools/_cage_energy.js src/viewer/app.js; do node --check "$f" >> "$OUT/check.txt" 2>&1 || { st "node --check $f FAILED"; { echo "FAILED samebits-2: node --check $f"; cat "$OUT/check.txt"; } > "$OUT/summary.txt"; exit 1; }; done
node tools/build.js > "$OUT/build.txt" 2>&1; st "build exit $?"
node --max-old-space-size=6144 tools/_samebits_check.js --planes list:11,list:95 > "$OUT/gate_settle2.txt" 2>&1; st "SAMEBITS list:11,list:95 exit $?"
GATES_CORE=1 node tools/run_gates.js --jobs=1 --only=SAMEBITS > "$OUT/gate_samebits.txt" 2>&1; st "SAMEBITS exit $?"
GATES_CORE=1 node tools/run_gates.js --jobs=1 --only=SAMEBITSSELF > "$OUT/gate_self.txt" 2>&1; st "SAMEBITSSELF exit $?"
GATES_CORE=1 node tools/run_gates.js --jobs=1 --only=TANKTAIL,TANKMOUNT,TANKBAYS,JOINPARITY,FLYTANK > "$OUT/gate_tank.txt" 2>&1; st "tank gates exit $?"
{ echo "DONE samebits-2"; cat "$OUT/steps.txt"; for g in settle2 samebits self tank; do echo; echo "#### $g"; grep -E "GATE |  ok |  FAIL |^== |NO VERDICT|selftest|cards here|PASS|FAIL" "$OUT/gate_$g.txt" | cut -c1-900 | head -120; done; echo DONE-SUM; } > "$OUT/summary.txt"
