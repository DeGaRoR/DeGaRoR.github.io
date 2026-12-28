#!/bin/bash
# REDS job stol-iso-1 (28 Dec): the count's NEW STOL row (da62 def fly, twinBush def fly, p38 def, trimotor def, fourEngine def against
# master 1a223f427's record) - is it deform-mount-1's merge? STOL alone, --jobs=1, built fresh, on three trees:
#   P = edc6a3ec1c (the tree right before the mount merge), M = 0a2a8791c8 (the mount merge), R = 933949d592 (the RC sources, this commit's parent)
# Usage from this worktree's root: bash ci/stol-iso-1/run.sh "$PWD/out-stol-iso-1"
O="${1:?out}"; mkdir -p "$O"; R=$(pwd); S="$O/summary.txt"; echo "RUNNING stol-iso-1 $(date -u +%FT%TZ) nproc $(nproc)" > "$S"
for p in "P edc6a3ec1c" "M 0a2a8791c8" "R HEAD~1"; do set -- $p; K=$1; D=$(dirname "$R")/stoliso-$K; git worktree add -q --detach "$D" $(git rev-parse $2) || { echo "$K no worktree" >> "$S"; continue; }
  (cd "$D/flyDiy" && rm -rf tools/.joincache && node tools/build.js > "$O/build_$K.txt" 2>&1 && node tools/run_gates.js --no-build --jobs=1 --verbose --only=STOL > "$O/STOL_$K.log" 2>&1); e=$?
  echo "$K $(git -C "$D" rev-parse --short=10 HEAD) | exit $e | $(grep -E '^GATE STOL' "$O/STOL_$K.log" | tail -1)" >> "$S"; grep -E '^\s*FAIL' "$O/STOL_$K.log" | cut -c1-300 | sed 's/^/    /' >> "$S"
  git worktree remove --force "$D"; done
sed -i '1s/^RUNNING/DONE/' "$S"; cat "$S"
