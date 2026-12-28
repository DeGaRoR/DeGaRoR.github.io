#!/bin/bash
# WS-797 callers pass (Garage·phone, 28 Dec): node over the HP Lab's warm-boot CPU profile (hp_live14, Assist), no browser.
# Usage (repo root): bash ci/ws797-callers/run.sh OUT
OUT=${1:-out}; mkdir -p "$OUT"; H=ci/ws797-callers
node --check $H/hp_lab_fly.js > "$OUT/check.txt" 2>&1; echo "CHECK | exit $?" > "$OUT/summary.txt"
node -e "const M=require('./$H/hp_lab_fly.js'),P=JSON.parse(require('fs').readFileSync('$H/hp_live14_visit2.cpuprofile','utf8'));
const r=M.callers(P,['build','buildSteps','post','run','snapshotAt','snapshotSteps','viewNeutral','viewRestore','runLayer','getProgramInfoLog','next','tick','setAircraft','enterGarage','update']);
r.summary=M.summarize(P); console.log(JSON.stringify(r,null,1));" > "$OUT/callers.json" 2> "$OUT/callers.err"; echo "CALLERS | exit $? | $(wc -c < "$OUT/callers.json") bytes" >> "$OUT/summary.txt"
echo DONE >> "$OUT/summary.txt"
