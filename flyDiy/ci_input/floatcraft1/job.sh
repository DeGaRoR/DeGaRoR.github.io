#!/usr/bin/env bash
# ci input floatcraft-1 (WS-752, not for merging; read only): the craft frame following the mount on a build (planes-floor-1
# 28b208b010: placeEditor -> CAGE_UI.sitMoved). GATE FLOATBITS copied alone from claude/ready/ws784-1 2673d8d7ed (seaplanes):
# read its LOADED rows only (EDITED / TWICE need WS-784's floatCgSolve). The proof (seaplanes 29 Dec): list:27 LOADED 0
# objects (master 300), list:58 LOADED down to the 2 wheel-well 'mat' objects (master 407; the wells are seaplanes' #1).
# ~1600 s. From flyDiy/: bash ci_input/floatcraft1/job.sh <out>
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
st "HEAD $(git rev-parse HEAD)"
for f in tools/_floatbits_check.js src/viewer/app.js; do node --check "$f" >> "$OUT/check.txt" 2>&1 || { st "node --check $f FAILED"; { echo "FAILED floatcraft-1: node --check $f"; cat "$OUT/check.txt"; } > "$OUT/summary.txt"; exit 1; }; done
node tools/build.js > "$OUT/build.txt" 2>&1; st "build exit $?"
timeout 3600 node --max-old-space-size=6144 tools/_floatbits_check.js --only 27,58 > "$OUT/gate_floatbits.txt" 2>&1; st "FLOATBITS 27,58 exit $?"
{ echo "DONE floatcraft-1"; cat "$OUT/steps.txt"; echo; grep -E "GATE |  ok |  FAIL |^== |LOADED|objects" "$OUT/gate_floatbits.txt" | cut -c1-700 | head -80; echo DONE-SUM; } > "$OUT/summary.txt"
