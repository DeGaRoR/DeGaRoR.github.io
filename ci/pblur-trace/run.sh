#!/bin/bash
# WS-823 (Garage·phone, 29 Dec): the phone garage's idle cost, blur on / off, with and without a blocker's cosmetic stylesheet.
# Chromium (software GL), phone metrics, CPU x6. A READ, not a gate. Usage (repo root of the tree under test): bash ci/pblur-trace/run.sh OUT
OUT=${1:-out}; mkdir -p "$OUT"; H=ci/pblur-trace
node --check $H/trace.js > "$OUT/check.txt" 2>&1; echo "CHECK | exit $?" > "$OUT/summary.txt"
node --max-old-space-size=4096 $H/trace.js flyDiy > "$OUT/trace.json" 2> "$OUT/trace.err"
echo "TRACE | exit $? | $(wc -c < "$OUT/trace.json") bytes" >> "$OUT/summary.txt"
node -e "const o=require('./$OUT/trace.json');for(const c of o.cases||[])console.log('CASE | '+c.name+' | '+JSON.stringify(c.sum||c.error))" >> "$OUT/summary.txt" 2>&1
echo DONE >> "$OUT/summary.txt"
