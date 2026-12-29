#!/bin/bash
# REDS job (Garage, WS-771 part 2, A0 29 Dec: the DC-3's skip count first): pose_roll_probe, --n 12 (the DC-3) FIRST and pushed
# on its own, then --n 50,128. Same tool and arguments (stand 40, roll 300 by default) on both legs of the pair. A measurement, no verdict.
# Usage (repo root, a fresh detached worktree): bash ci/<job>/run.sh "$PWD/out-<job>"; push OUT after the DC-3 line, and again at the end.
OUT="${1:?out}"; JOB=$(basename "$(dirname "$0")"); mkdir -p "$OUT/n12" "$OUT/n50_128"; S="$OUT/summary.txt"
echo "JOB $JOB HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc) start $(date -u +%FT%TZ)" > "$S"
( cd flyDiy && node tools/build.js ) > "$OUT/build.txt" 2>&1; echo "BUILD exit $?" >> "$S"
( cd flyDiy && node --check tools/perf/pose_roll_probe.js ) >> "$S" 2>&1; echo "CHECK exit $?" >> "$S"
( cd flyDiy && node tools/perf/pose_roll_probe.js --n 12 --out "$OUT/n12" ) > "$OUT/n12.log" 2>&1; echo "DC3 (n 12) exit $? $(date -u +%T)" >> "$S"; ls "$OUT/n12" >> "$S"
echo "-- push now (the DC-3 is the urgent half), then go on" >> "$S"
( cd flyDiy && node tools/perf/pose_roll_probe.js --n 50,128 --out "$OUT/n50_128" ) > "$OUT/n50_128.log" 2>&1; echo "N50_128 exit $? $(date -u +%T)" >> "$S"; ls "$OUT/n50_128" >> "$S"
git checkout -- . 2>/dev/null; echo "DONE $JOB $(date -u +%FT%TZ)" >> "$S"
