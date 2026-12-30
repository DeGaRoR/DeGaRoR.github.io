#!/usr/bin/env bash
# deform-physfig (Deform, 30 Dec): the validated planes' figures BEFORE (TV2b d8d0841379) and AFTER (the physics scratch
# claude/scratch-deform-phys-tv2b), real_check --quick on each tree's own built core, one worker, one side after the other.
#   bash job.sh <repo root> <out dir> [after SHA]
# Deletes nothing; exits 1 when a step fails (a build, a worktree, a plane not measured on both trees).
set -u
REPO=${1:?repo root}; OUT=${2:?out dir}; AFTER=${3:-9f1f53670e6a35b97dc6971ce0846f0104b8c8de}
BEFORE=d8d08413790b0d6229ce9345083a61b263a01e17
HERE=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$OUT"
cd "$REPO" || exit 1
git cat-file -e "$BEFORE" && git cat-file -e "$AFTER" || { echo "FAIL: a SHA is missing (fetch first)"; exit 1; }
WA="$REPO/../physfig-before"; WB="$REPO/../physfig-after"
[ -e "$WA" ] || git worktree add --detach "$WA" "$BEFORE" || { echo "FAIL: worktree before"; exit 1; }
[ -e "$WB" ] || git worktree add --detach "$WB" "$AFTER" || { echo "FAIL: worktree after"; exit 1; }
[ "$(git -C "$WA" rev-parse HEAD)" = "$BEFORE" ] || { echo "FAIL: $WA is not at $BEFORE"; exit 1; }
[ "$(git -C "$WB" rev-parse HEAD)" = "$AFTER" ] || { echo "FAIL: $WB is not at $AFTER"; exit 1; }
(cd "$WA/flyDiy" && node tools/build.js) > "$OUT/build_before.log" 2>&1 || { echo "FAIL: build before (build_before.log)"; exit 1; }
(cd "$WB/flyDiy" && node tools/build.js) > "$OUT/build_after.log" 2>&1 || { echo "FAIL: build after (build_after.log)"; exit 1; }
node "$HERE/phys_table.js" --before="$WA/flyDiy" --after="$WB/flyDiy" --jobs=2 --md="$OUT/phys_table.md" --json="$OUT/phys_table.json" > "$OUT/phys_table.log" 2>&1
RC=$?
tail -3 "$OUT/phys_table.log"
[ $RC -eq 0 ] && echo "JOB deform-physfig: DONE" || { echo "JOB deform-physfig: FAIL (rc $RC, phys_table.log)"; exit 1; }
