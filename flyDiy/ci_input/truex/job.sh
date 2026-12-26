#!/usr/bin/env bash
# ci input truex-1: the user's T-RUEX (26 Dec) - from flyDiy/ of this branch: bash ci_input/truex/job.sh <out>
#  (1) A0's first question: the listed card opened and saved in today's garage, against the user's card (rederive.js)
#  (2) the light flights: a home circuit + a Plateau take-off and landing, old card vs new (fly.js)
#  (3) PROPCLEAR with the user's card in the listed card's validated slot ('metal'), and without (job-local copy, never committed)
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
node tools/build.js > "$OUT/build.txt" 2>&1; echo "build exit $?" >> "$OUT/steps.txt"
node --max-old-space-size=6144 ci_input/truex/rederive.js > "$OUT/rederive.txt" 2>&1; echo "rederive exit $?" >> "$OUT/steps.txt"
( node --max-old-space-size=4096 ci_input/truex/fly.js old > "$OUT/fly_old.txt" 2>&1; echo "fly old exit $?" >> "$OUT/steps.txt" ) &
( node --max-old-space-size=4096 ci_input/truex/fly.js new > "$OUT/fly_new.txt" 2>&1; echo "fly new exit $?" >> "$OUT/steps.txt" ) &
wait
node tools/_propclear_check.js > "$OUT/propclear_old.txt" 2>&1; echo "propclear old exit $?" >> "$OUT/steps.txt"
cp builds/cessna172r_2026-11-08.json /tmp/truex_old.json; cp builds/cessna172r_2026-12-26.json builds/cessna172r_2026-11-08.json
node tools/_propclear_check.js > "$OUT/propclear_new.txt" 2>&1; echo "propclear new exit $?" >> "$OUT/steps.txt"
cp /tmp/truex_old.json builds/cessna172r_2026-11-08.json; git diff --quiet -- builds/cessna172r_2026-11-08.json && echo "listed card restored" >> "$OUT/steps.txt"
{ cat "$OUT/steps.txt"; echo; cat "$OUT/rederive.txt"; echo; grep -E "T-RUEX|ok  |FAIL|DONE|NOT DONE|THREW" "$OUT/fly_old.txt" "$OUT/fly_new.txt"; echo; grep -iE "metal|GATE PROPCLEAR" "$OUT/propclear_old.txt" "$OUT/propclear_new.txt"; echo DONE-SUM; } > "$OUT/summary.txt"
