#!/bin/bash
# REDS 22 Dec 2026, GATE OBSTACLE: Deform's WS-189 (claude/ws189-wall-2 edcf26ae4, on master 8dec759d6) laid over each
# given commit (git apply -3 of its diff), built, GATE OBSTACLE run; one line a commit in $OUT/walk.txt (the beam and
# wall rows). Finds the step of the hp-test-3 cut where WS-189's beam row turns red. HEAD moves: nothing else commits in
# this worktree while it runs. Usage (repo root): OUT=ci/<job> bash ci/reds-bis/walk189.sh <sha> <sha> ...
set -u
ROOT=$(git rev-parse --show-toplevel); cd "$ROOT"; O="$ROOT/$OUT"; mkdir -p "$O"; START=$(git rev-parse HEAD)
git fetch -q origin claude/ws189-wall-2 2>/dev/null
git diff 8dec759d69ab53a0ca2d5745bd10ef3e4429c302 edcf26ae414c648320a140d6f81e4807b94d941d -- flyDiy > /tmp/ws189.patch || { echo "NO PATCH" >> "$O/walk.txt"; echo "END 2" >> "$O/walk.txt"; exit 0; }
echo "patch $(wc -l < /tmp/ws189.patch) lines, start $(date -u +%T)" >> "$O/walk.txt"
for s in "$@"; do
  git checkout -q --detach "$s" || { echo "$s CHECKOUT FAIL" >> "$O/walk.txt"; continue; }
  if ! git apply -3 /tmp/ws189.patch > "$O/apply_$s.log" 2>&1; then echo "$s APPLY FAIL" >> "$O/walk.txt"; git reset -q --hard; continue; fi
  if ! (cd flyDiy && node tools/build.js > /tmp/walk_build.log 2>&1); then echo "$s BUILD FAIL" >> "$O/walk.txt"; git reset -q --hard; continue; fi
  (cd flyDiy && timeout 900 node tools/_obstacle_check.js > "$O/obst_$s.log" 2>&1); r=$?
  rows=$(grep -E 'beam: no hull|neither rebounds' "$O/obst_$s.log" | tr -s ' ' | cut -c1-140 | tr '\n' ' ')
  echo "$s exit $r | $rows | $(git log -1 --format='%s' | cut -c1-80)" >> "$O/walk.txt"
  git reset -q --hard
done
git checkout -q --detach "$START"; echo "done $(date -u +%T)" >> "$O/walk.txt"; echo "END 0" >> "$O/walk.txt"
