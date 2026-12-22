#!/bin/bash
# REDS (never to land): the new references on THIS tree's core (AEROSTEP default), for the re-pins whose move the K=1 run
# proved to be AEROSTEP's alone. Writes copies to $OUT; never commits. Usage (repo root): OUT=ci/<id> bash ci/reds-hp3/capture.sh
OUT=${OUT:-ci/reds-hp3-cap}; mkdir -p "$OUT"; R=$(pwd)
cd flyDiy
node tools/_pod_check.js --bless > "$R/$OUT/pod_bless.log" 2>&1; echo "pod --bless exit $?" >> "$R/$OUT/cap.log"
node tools/_pod_check.js --bless-bytes >> "$R/$OUT/pod_bless.log" 2>&1; echo "pod --bless-bytes exit $?" >> "$R/$OUT/cap.log"
cp tools/_pod_base.json "$R/$OUT/_pod_base.json"
node tools/_stol_samebits.js --root="$R/flyDiy" --capture > "$R/$OUT/stol_capture.log" 2>&1; echo "stol --capture exit $?" >> "$R/$OUT/cap.log"
cp tools/fixtures/stol_baseline.json.gz "$R/$OUT/stol_baseline.json.gz"
git -C "$R" status --porcelain >> "$R/$OUT/cap.log"; echo "END $(date -u +%T)" >> "$R/$OUT/cap.log"
