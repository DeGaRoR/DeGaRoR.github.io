#!/bin/bash
# REDS job bootstall-note-1 (28 Dec): Garage-phone's claude/garage-bootstall-note-1 da35c5a304 (WS-770): master 4d5 + boot.js + tools/_bootstall_check.js + a run_gates row. Chromium, alone.
# Usage (repo root): bash ci/bootstall-note-1/run.sh OUT   1 node --check x3  build  2 BOOT  3 COMMITHYGIENE  4 BOOTSTALL (run_gates --jobs=1)  5 --selftest
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "bootstall-note-1 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING bootstall-note-1" >> "$S"; cd flyDiy || exit 2
{ node --check src/viewer/boot.js && node --check tools/_bootstall_check.js && node --check tools/run_gates.js; } > "$OUT/check.txt" 2>&1; E=$?; echo "CHECK | exit $E" >> "$S"; [ $E -eq 0 ] || { echo "FAIL bootstall-note-1 (syntax)" >> "$S"; exit 1; }
node tools/build.js > "$OUT/build.txt" 2>&1; B=$?; echo "BUILD | exit $B" >> "$S"; [ $B -eq 0 ] || { echo "FAIL bootstall-note-1 (build)" >> "$S"; exit 1; }
for G in BOOT COMMITHYGIENE BOOTSTALL; do T0=$(date +%s); node tools/run_gates.js --no-build --jobs=1 --verbose --only=$G > "$OUT/$G.log" 2>&1; E=$?; echo "$G | exit $E | $(( $(date +%s)-T0 )) s | $(grep -E "^GATE $G" "$OUT/$G.log" | sort | uniq -c | tr "\n" " ")" >> "$S"; done
T0=$(date +%s); node tools/_bootstall_check.js --selftest > "$OUT/selftest.txt" 2>&1; E=$?; echo "SELFTEST | exit $E | $(( $(date +%s)-T0 )) s | $(grep -E "^GATE" "$OUT/selftest.txt" | tail -1)" >> "$S"
git checkout -- . 2>/dev/null; sed -i "s/^RUNNING bootstall-note-1/RAN bootstall-note-1/" "$S"; echo "DONE bootstall-note-1" >> "$S"
