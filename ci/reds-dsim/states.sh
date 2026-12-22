#!/bin/bash
# REDS probe (never to land): state.js at each given SHA (built here, never committed). Usage (repo root): OUT=ci/<id> bash ci/reds-dsim/states.sh <sha>...
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"; cp ci/reds-dsim/state.js /tmp/dsim_state.js
for S in "$@"; do
  git checkout -q "$S" -- flyDiy 2>> "$O/run.txt" || { echo "$S checkout failed" >> "$O/run.txt"; continue; }
  (cd flyDiy && node tools/build.js > "$O/build_$S.log" 2>&1 && timeout 900 node /tmp/dsim_state.js > "$O/state_$S.txt" 2>&1); echo "$S exit $?" >> "$O/run.txt"
  git checkout -q HEAD -- flyDiy; git clean -qfd flyDiy
done
echo "END 0" >> "$O/run.txt"
