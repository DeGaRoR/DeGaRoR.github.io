#!/usr/bin/env bash
# ci input tank-cure-1 (WS-752, not for merging; read only): the nose fit follows the crew on a build (planes-floor-1 tip):
# node --check, the build, GATE SAMEBITS straight on the camel (list:11) and the pc6 skis (list:95) - BUILT must go green -
# and the five tank gates. ~60 min. From flyDiy/: bash ci_input/tankcure1/job.sh <out>
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
st "HEAD $(git rev-parse HEAD)"
for f in tools/_cage_energy.js src/viewer/app.js src/viewer/garage.js src/core/30_solver.js tools/_samebits_check.js; do
  node --check "$f" >> "$OUT/check.txt" 2>&1 || { st "node --check $f FAILED"; { echo "FAILED tank-cure-1: node --check $f"; cat "$OUT/check.txt"; } > "$OUT/summary.txt"; exit 1; }; done
node tools/build.js > "$OUT/build.txt" 2>&1; st "build exit $?"
node --max-old-space-size=6144 tools/_samebits_check.js --planes list:11,list:95 > "$OUT/gate_tankcards.txt" 2>&1; st "SAMEBITS list:11,list:95 exit $?"
GATES_CORE=1 node tools/run_gates.js --jobs=1 --only=TANKTAIL,TANKMOUNT,TANKBAYS,JOINPARITY,FLYTANK > "$OUT/gate_tank.txt" 2>&1; st "tank gates exit $?"
{ echo "DONE tank-cure-1"; cat "$OUT/steps.txt"; for g in tankcards tank; do echo; echo "#### $g"; grep -E "GATE |  ok |  FAIL |^== |NO VERDICT|THREW|PASS|FAIL" "$OUT/gate_$g.txt" | cut -c1-900 | head -60; done; echo DONE-SUM; } > "$OUT/summary.txt"
