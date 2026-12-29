#!/bin/bash
# ws784-7 PART 1 of 2 (WORKER-2): ci/ws784-7/run.sh (32da8c92b) line for line, but FLOATBITS (4 shards x ~25-30 min) is past the 2-hour cap of one task here:
# its shards run as run_gates spawns them (from flyDiy/tools: node _floatbits_check.js --shard=i/4, which relaunches itself at 6144 MB), 2 per part, each with its own
# verdict row "FLOATBITS shard i/4" from its own GATE line (none = NO VERDICT). JOB and the gate list are set here (this file is not in ci/ws784-7/).
# REDS gate job (28 Dec): bash ci/<job>/run.sh "$PWD/out-<job>"   (from the repo root, a fresh detached worktree)
# The gate list is in this file (job lists live in a commit). COMMITHYGIENE runs before the build, then the build
# (never committed), then each gate ALONE with --jobs=1 --verbose. A gate with no GATE line = NO VERDICT (never a pass).
# The worker pushes OUT to its results branch after EVERY gate (summary.txt is rewritten each time).
set -u
JOB=ws784-7  # WORKER-2
OUT="${1:?out dir}"; mkdir -p "$OUT/gates"
R="$(git rev-parse --show-toplevel)"; cd "$R"
GATES="$(cat "$R/ci/$JOB/gates.txt" | tr '\n' ' ')"; [ "$(echo $GATES)" = "TANKTAIL FLOATBITS" ] || { echo "gates.txt is not TANKTAIL FLOATBITS: $GATES"; exit 9; }
S="$OUT/summary.txt"
{ echo "JOB $JOB"; echo "HEAD $(git rev-parse HEAD)"; echo "node $(node -v) nproc $(nproc) start $(date -u +%FT%TZ)"; } > "$OUT/meta.txt"
sum() { { echo "$1 $JOB"; cat "$OUT/meta.txt"; echo "== verdicts"; cat "$OUT/verdicts.txt" 2>/dev/null; echo "== FAIL rows, word for word"; for f in "$OUT"/gates/*.log; do [ -f "$f" ] || continue; grep -E "^\s+FAIL|ERROR|KNOWN" "$f" | sed "s#^#$(basename "$f" .log) | #" | cut -c1-400; done; [ -f "$OUT/extra.log" ] && { echo "== extra.log (tail 80)"; tail -80 "$OUT/extra.log" | cut -c1-300; }; true; } > "$S"; }
run1() { local g="$1" log="$OUT/gates/$1.log"; local t0=$(date +%s)
  node "${RG:-flyDiy/tools/run_gates.js}" --no-build --jobs=1 --verbose --only="$g" > "$log" 2>&1; local e=$?
  local v; v="$(grep -E "^GATE $g[^A-Z0-9-]*: " "$log" | tr '\n' ';')"; [ -z "$v" ] && v="NO VERDICT"
  echo "$g | exit $e | $(( $(date +%s) - t0 )) s | $v" >> "$OUT/verdicts.txt"; sum "RUNNING"; }
shard() { local i=$1 log="$OUT/gates/FLOATBITS.shard$1.log"; local t0=$(date +%s)  # WORKER-2
  ( cd flyDiy/tools && timeout 3300 node _floatbits_check.js --shard=$i/4 > "$log" 2>&1 ); local e=$?
  local v; v="$(grep -E "^GATE FLOATBITS[^A-Z0-9-]*: " "$log" | tr '\n' ';')"; [ -z "$v" ] && v="NO VERDICT$([ $e = 124 ] && echo ' (cut at 3300 s)')"
  echo "FLOATBITS shard $i/4 | exit $e | $(( $(date +%s) - t0 )) s | $v" >> "$OUT/verdicts.txt"; sum "RUNNING"; }
: > "$OUT/verdicts.txt"
run1 COMMITHYGIENE; sed "s/job\.gate\.timeout || 1800_000/job.gate.timeout || 10800_000/" flyDiy/tools/run_gates.js > flyDiy/tools/run_gates_long.js; RG=flyDiy/tools/run_gates_long.js
( cd flyDiy && rm -rf tools/.joincache && node tools/build.js > "$OUT/build.txt" 2>&1 ); be=$?
echo "BUILD | exit $be" >> "$OUT/verdicts.txt"
if [ "$be" != 0 ]; then sum "FAILED (build)"; exit 1; fi
run1 TANKTAIL  # gates.txt line 1 (the job's for loop)
shard 0; shard 1
