#!/bin/bash
# WS-808 part 2 (Garage·phone, 28 Dec): the Lab's field programs, the page in node (no browser, no GPU).
# Usage (repo root of the tree under test): bash ci/ws808-programs/run.sh OUT
OUT=${1:-out}; mkdir -p "$OUT"; H=ci/ws808-programs
node --check $H/field_programs.js > "$OUT/check.txt" 2>&1; echo "CHECK | exit $?" > "$OUT/summary.txt"
node --max-old-space-size=8192 $H/field_programs.js flyDiy > "$OUT/field_programs.json" 2> "$OUT/field_programs.err"
echo "PROGRAMS | exit $? | $(wc -c < "$OUT/field_programs.json") bytes" >> "$OUT/summary.txt"
echo DONE >> "$OUT/summary.txt"
