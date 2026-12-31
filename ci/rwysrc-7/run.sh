#!/bin/bash
# REDS gate job (28 Dec): bash ci/<job>/run.sh "$PWD/out-<job>"   (from the repo root, a fresh detached worktree)
# rwysrc-7 (WS-811 for Brutus-6, A0 31 Dec): rwysrc-6 rebased on brutus5-final-3 e7faf15733. Every gate on a run_gates_long
# copy (the 1800 s spawn cap lifted to 10800 s, nothing else; TOUR was NO VERDICT at the cap on rwysrc-6a).
# The gate list is in this file (job lists live in a commit). COMMITHYGIENE runs before the build, then the build
# (never committed), then each gate ALONE with --jobs=1 --verbose. A gate with no GATE line = NO VERDICT (never a pass).
# The worker pushes OUT to its results branch after EVERY gate (summary.txt is rewritten each time).
set -u
JOB="$(basename "$(dirname "$0")")"
OUT="${1:?out dir}"; mkdir -p "$OUT/gates"
R="$(git rev-parse --show-toplevel)"; cd "$R"
GATES="$(cat "$(dirname "$0")/gates.txt" | tr '\n' ' ')"
S="$OUT/summary.txt"
{ echo "JOB $JOB"; echo "HEAD $(git rev-parse HEAD)"; echo "node $(node -v) nproc $(nproc) start $(date -u +%FT%TZ)"; } > "$OUT/meta.txt"
sum() { { echo "$1 $JOB"; cat "$OUT/meta.txt"; echo "== verdicts"; cat "$OUT/verdicts.txt" 2>/dev/null; echo "== FAIL rows, word for word"; for f in "$OUT"/gates/*.log; do [ -f "$f" ] || continue; grep -E "^\s+FAIL|ERROR|KNOWN" "$f" | sed "s#^#$(basename "$f" .log) | #" | cut -c1-400; done; [ -f "$OUT/extra.log" ] && { echo "== extra.log (tail 80)"; tail -80 "$OUT/extra.log" | cut -c1-300; }; true; } > "$S"; }
run1() { local g="$1" log="$OUT/gates/$1.log"; local t0=$(date +%s)
  node flyDiy/tools/${RG:-run_gates.js} --no-build --jobs=1 --verbose --only="$g" > "$log" 2>&1; local e=$?
  local v; v="$(grep -E "^GATE $g[^A-Z0-9-]*: " "$log" | tr '\n' ';')"; [ -z "$v" ] && v="NO VERDICT"
  echo "$g | exit $e | $(( $(date +%s) - t0 )) s | $v" >> "$OUT/verdicts.txt"; sum "RUNNING"; }
: > "$OUT/verdicts.txt"
run1 COMMITHYGIENE
sed 's/job\.gate\.timeout || 1800_000/10800_000/' flyDiy/tools/run_gates.js > flyDiy/tools/run_gates_long.js
cmp -s flyDiy/tools/run_gates.js flyDiy/tools/run_gates_long.js && echo "LONG COPY UNCHANGED (the cap line moved)" >> "$OUT/verdicts.txt"
RG=run_gates_long.js
( cd flyDiy && rm -rf tools/.joincache && node tools/build.js > "$OUT/build.txt" 2>&1 ); be=$?
echo "BUILD | exit $be" >> "$OUT/verdicts.txt"
if [ "$be" != 0 ]; then sum "FAILED (build)"; exit 1; fi
for g in $GATES; do run1 "$g"; done
if [ -f "$(dirname "$0")/extra.sh" ]; then ( cd flyDiy && OUT="$OUT" bash "../ci/$JOB/extra.sh" > "$OUT/extra.log" 2>&1 ); echo "EXTRA | exit $?" >> "$OUT/verdicts.txt"; sum RUNNING; fi
echo "end $(date -u +%FT%TZ)" >> "$OUT/meta.txt"
if grep -qE "FAIL|NO VERDICT" "$OUT/verdicts.txt"; then sum "DONE (reds: read against brutus5-final-3 e7faf15733's base)"; else sum "DONE ALL PASS"; fi
rm -f flyDiy/tools/run_gates_long.js
