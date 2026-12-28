#!/bin/bash
# REDS job t28-6 (28 Dec): claude/ci-input-t28-6 1d00a705a4 = t28-5 ede7057110 + world-north-repin-1 4fdffea999 (tools only), NO rebuild (Assist).
# Each gate ALONE. Usage: bash ci/t28-6/run.sh n "$PWD/out-t28-6n"
#   n (node): COMMITHYGIENE BUILT WORLD
K="$1"; OUT="${2:?out}"; mkdir -p "$OUT/gates"; R=$(pwd); S="$OUT/summary.txt"
[ "$K" = n ] && G="COMMITHYGIENE BUILT WORLD" || G="MEDIA"
{ echo "RUNNING t28-6$K"; echo "HEAD $(git rev-parse HEAD) (parent $(git rev-parse --short=10 HEAD~1))"; echo "node $(node -v) nproc $(nproc) start $(date -u +%FT%TZ)"; } > "$S"
for g in $G; do t0=$(date +%s); (cd flyDiy && node tools/run_gates.js --no-build --jobs=1 --verbose --only=$g) > "$OUT/gates/$g.log" 2>&1; e=$?
  v=$(grep -E "^GATE $g[^A-Z0-9-]*: " "$OUT/gates/$g.log" | tail -1); echo "$g | exit $e | $(( $(date +%s) - t0 )) s | ${v:-NO VERDICT}" >> "$S"; grep -E '^\s*FAIL' "$OUT/gates/$g.log" | cut -c1-260 | sed 's/^/    /' >> "$S"; done
git status --porcelain -- flyDiy | head -5 | sed 's/^/  TREE CHANGED: /' >> "$S"
sed -i '1s/^RUNNING/DONE/' "$S"; cat "$S"
