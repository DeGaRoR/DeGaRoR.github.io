#!/bin/bash
# REDS job world-iso-2 (28 Dec, + A0's probe: 4 digits and the obstacle): the count's NEW WORLD row "island: 13/31 ... north over WS-108's trees no deeper than 5.6 % (5.63 %)" - is it
# turnpads-1? WORLD alone, built fresh, on B = d33acdc92a (Brutus-4), T = c88c5399aa (turnpads-1 alone on B4), M = 4624d476f6 (its merge), R = the RC 933949d592.
# Usage from this worktree's root: bash ci/world-iso-2/run.sh "$PWD/out-world-iso-2"
O="${1:?out}"; mkdir -p "$O"; R=$(pwd); S="$O/summary.txt"; echo "RUNNING world-iso-2 $(date -u +%FT%TZ) nproc $(nproc)" > "$S"
for p in "B d33acdc92a" "T c88c5399aa" "M 4624d476f6" "R HEAD~1"; do set -- $p; K=$1; D=$(dirname "$R")/worldiso2-$K; git worktree add -q --detach "$D" $(git rev-parse $2) || { echo "$K no worktree" >> "$S"; continue; }
  (cd "$D/flyDiy" && rm -rf tools/.joincache && node tools/build.js > "$O/build_$K.txt" 2>&1 && node tools/run_gates.js --no-build --jobs=1 --verbose --only=WORLD > "$O/WORLD_$K.log" 2>&1 ; (cd tools && node "$R/ci/world-iso-2/probe.js") > "$O/probe_$K.txt" 2>&1); e=$?
  echo "$K $(git -C "$D" rev-parse --short=10 HEAD) | exit $e | $(grep -E '^GATE WORLD' "$O/WORLD_$K.log" | tail -1)" >> "$S"; grep -E '^WORLDPROBE|Error' "$O/probe_$K.txt" | cut -c1-400 | sed "s/^/    /" >> "$S"; grep -E '^\s*FAIL' "$O/WORLD_$K.log" | cut -c1-300 | sed 's/^/    /' >> "$S"
  git worktree remove --force "$D"; done
sed -i '1s/^RUNNING/DONE/' "$S"; cat "$S"
