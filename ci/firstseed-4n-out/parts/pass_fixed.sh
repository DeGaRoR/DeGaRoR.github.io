#!/bin/bash
# firstseed-4n by passes (WORKER-2), FIXED skip (a gate counts as run only with a gate row: "<g> | exit N | T s | ..."; the build's "BUILD | exit" row no longer hides the BUILD gate): ci/firstseed-4n/run.sh (392b4f1c1) line for line, with a skip of gates that already have a verdict row and no new gate after 5400 s; pass 1 alone clears verdicts, runs COMMITHYGIENE and the build.
set -u
JOB=firstseed-4n  # WORKER-2: the part runs from the scratchpad, so its own basename would be wrong
OUT="${1:?out dir}"; mkdir -p "$OUT/gates"
R="$(git rev-parse --show-toplevel)"; cd "$R"
GATES="$(cat "$R/ci/$JOB/gates.txt" | tr '\n' ' ')"
S="$OUT/summary.txt"
[ -f "$OUT/meta.txt" ] || { echo "JOB $JOB"; echo "HEAD $(git rev-parse HEAD)"; echo "node $(node -v) nproc $(nproc) start $(date -u +%FT%TZ)"; } > "$OUT/meta.txt"
sum() { { echo "$1 $JOB"; cat "$OUT/meta.txt"; echo "== verdicts"; cat "$OUT/verdicts.txt" 2>/dev/null; echo "== FAIL rows, word for word"; for f in "$OUT"/gates/*.log; do [ -f "$f" ] || continue; grep -E "^\s+FAIL|ERROR|KNOWN" "$f" | sed "s#^#$(basename "$f" .log) | #" | cut -c1-400; done; [ -f "$OUT/extra.log" ] && { echo "== extra.log (tail 80)"; tail -80 "$OUT/extra.log" | cut -c1-300; }; } > "$S"; }
run1() { local g="$1" log="$OUT/gates/$1.log"; local t0=$(date +%s)
  node flyDiy/tools/run_gates.js --no-build --jobs=1 --verbose --only="$g" > "$log" 2>&1; local e=$?
  local v; v="$(grep -E "^GATE $g[^A-Z0-9-]*: " "$log" | tr '\n' ';')"; [ -z "$v" ] && v="NO VERDICT"
  echo "$g | exit $e | $(( $(date +%s) - t0 )) s | $v" >> "$OUT/verdicts.txt"; sum "RUNNING"; }
if [ "${REBUILD:-}" = 1 ]; then  # WORKER-2: a fresh worktree for the gates left over: the job's own build line again, before them
( cd flyDiy && rm -rf tools/.joincache && node tools/build.js > "$OUT/build_again.txt" 2>&1 ); be=$?; echo "BUILD-AGAIN (fresh worktree, for the gates left over) | exit $be" >> "$OUT/verdicts.txt"; [ "$be" != 0 ] && { sum "FAILED (build again)"; exit 1; }
fi
if [ ! -f "$OUT/verdicts.txt" ]; then  # WORKER-2: pass 1 only
: > "$OUT/verdicts.txt"
run1 COMMITHYGIENE
( cd flyDiy && rm -rf tools/.joincache && node tools/build.js > "$OUT/build.txt" 2>&1 ); be=$?
echo "BUILD | exit $be" >> "$OUT/verdicts.txt"
if [ "$be" != 0 ]; then sum "FAILED (build)"; exit 1; fi
fi
T0=$SECONDS  # WORKER-2: start no new gate after 5400 s in a pass; a gate with a verdict row already is skipped
for g in $GATES; do grep -qE "^$g \| exit [0-9]+ \| [0-9]+ s \| " "$OUT/verdicts.txt" && continue; [ $((SECONDS - T0)) -ge 5400 ] && { echo "PAUSED before $g"; exit 0; }; run1 "$g"; done
if [ -f "$R/ci/$JOB/extra.sh" ]; then echo "extra.sh present: WORKER-2 stops here"; exit 5; fi
echo "end $(date -u +%FT%TZ)" >> "$OUT/meta.txt"
if grep -qE "FAIL|NO VERDICT" "$OUT/verdicts.txt"; then sum "DONE (reds: read against master d33acdc92a's base)"; else sum "DONE ALL PASS"; fi

