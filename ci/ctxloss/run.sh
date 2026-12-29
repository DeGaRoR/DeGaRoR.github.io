#!/bin/bash
# WS-832 (Garage·phone, 29 Dec): a lost WebGL context in the garage - what comes back and what does not. Chromium (software GL), no GPU slot.
# A READ, not a gate. Usage (repo root of the tree under test): bash ci/ctxloss/run.sh OUT
OUT=${1:-out}; mkdir -p "$OUT"; H=ci/ctxloss
node --check $H/probe.js > "$OUT/check.txt" 2>&1; echo "CHECK | exit $?" > "$OUT/summary.txt"
node --max-old-space-size=4096 $H/probe.js flyDiy "$OUT" > "$OUT/probe.json" 2> "$OUT/probe.err"
echo "PROBE | exit $? | $(wc -c < "$OUT/probe.json") bytes" >> "$OUT/summary.txt"
node -e "const o=require(require('path').resolve('$OUT','probe.json'));for(const c of o.cases||[])console.log('CASE | '+c.name+' | '+JSON.stringify(c.sum||c.error))" >> "$OUT/summary.txt" 2>&1
echo DONE >> "$OUT/summary.txt"
