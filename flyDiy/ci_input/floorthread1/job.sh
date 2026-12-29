#!/usr/bin/env bash
# ci input floorthread-1 (WS-752, not for merging; read only): THE FLOOR'S BUILD OFF THE PAGE'S THREAD (planes-floor-1
# 13bdd7d41d): node --check of every touched file, the build, then GATE SAMEBITS straight on the Cherokee (list:109, the
# new card) and the C172 (list:50) - BUILT, SAVED, FLOORWORKER, ANCHOR, GEAR, THREAD - and the selftest's stalecore shard
# (FLOORWORKER must go red). ~70 min. From flyDiy/: bash ci_input/floorthread1/job.sh <out>
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
st "HEAD $(git rev-parse HEAD)"
for f in src/core/30_solver.js src/core/90_node_exports.js src/viewer/app.js src/viewer/garage.js tools/_cage_energy.js tools/_samebits_check.js tools/run_gates.js; do
  node --check "$f" >> "$OUT/check.txt" 2>&1 || { st "node --check $f FAILED"; { echo "FAILED floorthread-1: node --check $f"; cat "$OUT/check.txt"; } > "$OUT/summary.txt"; exit 1; }; done
node tools/build.js > "$OUT/build.txt" 2>&1; st "build exit $?"
node --max-old-space-size=6144 tools/_samebits_check.js --planes list:109,list:50 > "$OUT/gate_core2.txt" 2>&1; st "SAMEBITS list:109,list:50 exit $?"
node --max-old-space-size=6144 tools/_samebits_check.js --selftest --shard=6/7 > "$OUT/gate_stalecore.txt" 2>&1; st "SAMEBITS selftest shard 6/7 (stalecore) exit $?"
{ echo "DONE floorthread-1"; cat "$OUT/steps.txt"; for g in core2 stalecore; do echo; echo "#### $g"; grep -E "GATE |  ok |  FAIL |^== |NO VERDICT|cards here|selftest|THREW" "$OUT/gate_$g.txt" | cut -c1-900 | head -60; done; echo DONE-SUM; } > "$OUT/summary.txt"
