#!/bin/bash
# REDS job tpm-1 (28 Dec): World·airfields' claude/ready/turnpads-manifest-1 691e80790e (the SCENERYED manifest + the re-baked island map).
# MAPBAKE + SCENERYED already PASS alone on this SHA (turnpads-map-2). The other map / record readers, built fresh (never committed), each ALONE:
#   n (node): COMMITHYGIENE NAMES ROUTES STORY ZONES      c (Chromium): MEDIA HOUSEWORKER PREMISES
# Usage from the worktree root: bash ci/tpm-1/run.sh <n|c> "$PWD/out-tpm-1<n|c>"
K="$1"; OUT="${2:?out}"; mkdir -p "$OUT/gates"; S="$OUT/summary.txt"
[ "$K" = n ] && G="NAMES ROUTES STORY ZONES" || G="MEDIA HOUSEWORKER PREMISES"
{ echo "RUNNING tpm-1$K"; echo "HEAD $(git rev-parse HEAD) (parent $(git rev-parse --short=10 HEAD~1))"; echo "node $(node -v) nproc $(nproc) start $(date -u +%FT%TZ)"; } > "$S"
if [ "$K" = n ]; then (cd flyDiy && node tools/run_gates.js --no-build --jobs=1 --verbose --only=COMMITHYGIENE) > "$OUT/gates/COMMITHYGIENE.log" 2>&1; echo "COMMITHYGIENE | exit $? | $(grep -E '^GATE COMMITHYGIENE' $OUT/gates/COMMITHYGIENE.log | tail -1)" >> "$S"; fi
(cd flyDiy && rm -rf tools/.joincache && node tools/build.js) > "$OUT/build.txt" 2>&1; echo "BUILD | exit $?" >> "$S"
for g in $G; do t0=$(date +%s); (cd flyDiy && node tools/run_gates.js --no-build --jobs=1 --verbose --only=$g) > "$OUT/gates/$g.log" 2>&1; e=$?
  v=$(grep -E "^GATE $g[^A-Z0-9-]*: " "$OUT/gates/$g.log" | tail -1); echo "$g | exit $e | $(( $(date +%s) - t0 )) s | ${v:-NO VERDICT}" >> "$S"; grep -E '^\s*FAIL' "$OUT/gates/$g.log" | cut -c1-260 | sed 's/^/    /' >> "$S"; done
git checkout -q -- flyDiy; sed -i '1s/^RUNNING/DONE/' "$S"; cat "$S"
