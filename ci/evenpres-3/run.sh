#!/bin/bash
# REDS wrapper (Garage, WS-847 GATE EVENPRES piece 1 + the row-2 negatives fix + the fault reads the switch b7139ef83e). Node only, short.
# Steps (from flyDiy/), full stdout of each kept: 1 node --check (stop on fail), 2 SELFTEST (must PASS),
# 3 the gate itself (EXPECTED FAIL: Perf's switch is not on this branch), 4 run_gates --jobs=1 --only=EVENPRES (EXPECTED FAIL, the row is wired).
# Usage (repo root): bash ci/evenpres-3/run.sh OUT   -> push OUT to claude/ci-results-evenpres-3
OUT=${1:-out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); S="$OUT/summary.txt"
echo "JOB evenpres-3 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc) start $(date -u +%FT%TZ)" > "$S"
cd flyDiy || exit 2
node --check tools/_evenpres_check.js > "$OUT/step1_check.txt" 2>&1; e=$?; echo "STEP 1 node --check | exit $e" >> "$S"
if [ $e -ne 0 ]; then cat "$OUT/step1_check.txt" >> "$S"; echo "STOPPED: syntax check failed, no run" >> "$S"; exit $e; fi
EVENPRES_SELFTEST=1 node tools/_evenpres_check.js > "$OUT/step2_selftest.txt" 2>&1; e=$?; echo "STEP 2 SELFTEST | exit $e (must PASS)" >> "$S"
node tools/_evenpres_check.js > "$OUT/step3_gate.txt" 2>&1; e=$?; echo "STEP 3 gate | exit $e (expected FAIL: no switch yet)" >> "$S"
node tools/run_gates.js --jobs=1 --only=EVENPRES > "$OUT/step4_run_gates.txt" 2>&1; e=$?; echo "STEP 4 run_gates --only=EVENPRES | exit $e (expected FAIL)" >> "$S"
for f in step2_selftest step3_gate step4_run_gates; do echo "---- $f (GATE lines + last 25)" >> "$S"; grep -E "^GATE |FAIL|PASS" "$OUT/$f.txt" | head -40 >> "$S"; tail -25 "$OUT/$f.txt" >> "$S"; done
git -C .. status --porcelain | grep -v ' ci/' | head -20 > "$OUT/tree_after.txt"
echo "DONE evenpres-3 $(date -u +%FT%TZ)" >> "$S"
