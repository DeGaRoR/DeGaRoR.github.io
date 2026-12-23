#!/bin/bash
# REDS (never to land): GATE INSTANT's metal wgSpan row on COWL-FRAME, both ways' CAGE_JOIN exports dumped and diffed.
# Run from the repo root: OUT=ci/<id> bash ci/reds-instcf/run.sh
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"; cd flyDiy
echo "HEAD $(git rev-parse HEAD)" >> "$O/run.txt"
node tools/build.js > "$O/build.log" 2>&1; echo "build exit $?" >> "$O/run.txt"
INSTANT_DUMP="$O" node --max-old-space-size=4096 tools/_instant_check.js --builds metal --only wgSpan > "$O/instant.log" 2>&1; echo "instant exit $?" >> "$O/run.txt"
grep -E "wgSpan|GATE INSTANT" "$O/instant.log" >> "$O/run.txt"
node ../ci/reds-instcf/diff.js "$O/A_metal_wgSpan.json" "$O/B_metal_wgSpan.json" >> "$O/run.txt" 2>&1
git checkout -q -- . ; echo "END 0" >> "$O/run.txt"
