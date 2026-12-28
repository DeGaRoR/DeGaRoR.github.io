#!/bin/bash
# REDS job wrepin-1 (28 Dec): World·airfields' claude/ready/world-north-repin-1 4fdffea999 on t28-4 1654a92b93 (tools/test_world.js only; the user's 5.64 % via A0 12:53 CET).
# NO BUILD (t28-4's built tree; the ready touches no source): each gate ALONE. Usage: bash ci/wrepin-1/run.sh n "$PWD/out-wrepin-1n"
#   n (node): COMMITHYGIENE BUILT WORLD
K="$1"; OUT="${2:?out}"; mkdir -p "$OUT/gates"; R=$(pwd); S="$OUT/summary.txt"
[ "$K" = n ] && G="COMMITHYGIENE BUILT WORLD" || G="MEDIA"
{ echo "RUNNING wrepin-1$K"; echo "HEAD $(git rev-parse HEAD) (parent $(git rev-parse --short=10 HEAD~1))"; echo "node $(node -v) nproc $(nproc) start $(date -u +%FT%TZ)"; } > "$S"
for g in $G; do t0=$(date +%s); (cd flyDiy && node tools/run_gates.js --no-build --jobs=1 --verbose --only=$g) > "$OUT/gates/$g.log" 2>&1; e=$?
  v=$(grep -E "^GATE $g[^A-Z0-9-]*: " "$OUT/gates/$g.log" | tail -1); echo "$g | exit $e | $(( $(date +%s) - t0 )) s | ${v:-NO VERDICT}" >> "$S"; grep -E '^\s*FAIL' "$OUT/gates/$g.log" | cut -c1-260 | sed 's/^/    /' >> "$S"; done
git status --porcelain -- flyDiy | head -5 | sed 's/^/  TREE CHANGED: /' >> "$S"
sed -i '1s/^RUNNING/DONE/' "$S"; cat "$S"
