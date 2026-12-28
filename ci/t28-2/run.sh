#!/bin/bash
# REDS job t28-2 (28 Dec): the release candidate rebuilt with the 4 late fixes, claude/ci-input-t28-2 a25170a07d (BUILT, sources 2cd9f6f185).
# NO BUILD (the built tree is what ships): each gate ALONE, --jobs=1. Usage from the worktree root: bash ci/t28-2/run.sh <n|c> "$PWD/out-t28-2<n|c>"
#   n (node): COMMITHYGIENE BUILT JOINPARITY POSETOL DRAGPAUSE GLARESEAT + JOINPARITY's selftest      c (cloud Chromium): BETA MEDIA
K="$1"; OUT="${2:?out}"; mkdir -p "$OUT/gates"; R=$(pwd); S="$OUT/summary.txt"
[ "$K" = n ] && G="COMMITHYGIENE BUILT JOINPARITY POSETOL DRAGPAUSE GLARESEAT" || G="BETA MEDIA"
{ echo "RUNNING t28-2$K"; echo "HEAD $(git rev-parse HEAD) (parent $(git rev-parse --short=10 HEAD~1))"; echo "node $(node -v) nproc $(nproc) start $(date -u +%FT%TZ)"; } > "$S"
for g in $G; do t0=$(date +%s); (cd flyDiy && node tools/run_gates.js --no-build --jobs=1 --verbose --only=$g) > "$OUT/gates/$g.log" 2>&1; e=$?
  v=$(grep -E "^GATE $g[^A-Z0-9-]*: " "$OUT/gates/$g.log" | tail -1); echo "$g | exit $e | $(( $(date +%s) - t0 )) s | ${v:-NO VERDICT}" >> "$S"; grep -E '^\s*FAIL' "$OUT/gates/$g.log" | cut -c1-260 | sed 's/^/    /' >> "$S"; done
if [ "$K" = n ]; then (cd flyDiy && node tools/_joinparity_check.js --selftest) > "$OUT/selftest.log" 2>&1; echo "SELFTEST exit $? | $(grep -E 'PASS selftest|FAIL selftest' $OUT/selftest.log | head -1)" >> "$S"; fi
git status --porcelain -- flyDiy | head -5 | sed 's/^/  TREE CHANGED: /' >> "$S"
sed -i '1s/^RUNNING/DONE/' "$S"; cat "$S"
