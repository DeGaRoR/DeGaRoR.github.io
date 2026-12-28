#!/bin/bash
# REDS job t28-3 (28 Dec): the release candidate rebuilt with the 4 late fixes, claude/ci-input-t28-3 408b8d8b5d (BUILT, sources 09ce4775f9 = 2cd9 + turnpads-manifest-1 + deform-pod-rebless-1).
# NO BUILD (the built tree is what ships): each gate ALONE, --jobs=1. Usage from the worktree root: bash ci/t28-3/run.sh <n|c> "$PWD/out-t28-3<n|c>"
#   n (node): COMMITHYGIENE BUILT POD DMGPOD SCENERYED MAPBAKE      c (cloud Chromium): MEDIA
K="$1"; OUT="${2:?out}"; mkdir -p "$OUT/gates"; R=$(pwd); S="$OUT/summary.txt"
[ "$K" = n ] && G="COMMITHYGIENE BUILT POD DMGPOD SCENERYED MAPBAKE" || G="MEDIA"
{ echo "RUNNING t28-3$K"; echo "HEAD $(git rev-parse HEAD) (parent $(git rev-parse --short=10 HEAD~1))"; echo "node $(node -v) nproc $(nproc) start $(date -u +%FT%TZ)"; } > "$S"
for g in $G; do t0=$(date +%s); (cd flyDiy && node tools/run_gates.js --no-build --jobs=1 --verbose --only=$g) > "$OUT/gates/$g.log" 2>&1; e=$?
  v=$(grep -E "^GATE $g[^A-Z0-9-]*: " "$OUT/gates/$g.log" | tail -1); echo "$g | exit $e | $(( $(date +%s) - t0 )) s | ${v:-NO VERDICT}" >> "$S"; grep -E '^\s*FAIL' "$OUT/gates/$g.log" | cut -c1-260 | sed 's/^/    /' >> "$S"; done
git status --porcelain -- flyDiy | head -5 | sed 's/^/  TREE CHANGED: /' >> "$S"
sed -i '1s/^RUNNING/DONE/' "$S"; cat "$S"
