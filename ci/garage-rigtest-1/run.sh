#!/bin/bash
# REDS job garage-rigtest-1 (Garage, W1): craftshadow_frames.js's world check + compare on claude/garage-drawcut-test-3r ae970e7cca.
# bash ci/garage-rigtest-1/run.sh <abs out dir>   (from the repo root; W1 has no GPU: no --gpu)
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh <abs out dir>"; exit 2; }
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); mkdir -p "$OUT"; S="$OUT/summary.txt"; : > "$S"
echo "HEAD $(git rev-parse HEAD) $(date -u +%FT%TZ)" | tee -a "$S"
step() { echo "== $1 rc $2 $(date -u +%T)" | tee -a "$S"; }
# 1. the compare's own selftest
node flyDiy/tools/craftshadow_frames.js --compare-selftest > "$OUT/1_selftest.log" 2>&1; step "1 compare-selftest" $?
grep -E "RIG COMPARE SELFTEST|^ *(ok|FAIL)" "$OUT/1_selftest.log" | head -20 >> "$S"
# 2. build, then strip a
( rm -rf flyDiy/tools/.joincache && cd flyDiy && node tools/build.js ) > "$OUT/build.log" 2>&1; step "build" $?
node flyDiy/tools/craftshadow_frames.js --out "$OUT/a" --tag a --card builds/cub_2026-09-20_corrected.json --views out,pit --frames 2 --every 5 > "$OUT/2_strip_a.log" 2>&1; step "2 strip a" $?
grep -E "NOT DRAWN|WORLD DRAWN|Target crashed|strip" "$OUT/2_strip_a.log" | cut -c1-300 | head -20 >> "$S"
# 3. strip b (same tag) and the compare
node flyDiy/tools/craftshadow_frames.js --out "$OUT/b" --tag a --card builds/cub_2026-09-20_corrected.json --views out,pit --frames 2 --every 5 > "$OUT/3_strip_b.log" 2>&1; step "3 strip b" $?
grep -E "NOT DRAWN|WORLD DRAWN|Target crashed|strip" "$OUT/3_strip_b.log" | cut -c1-300 | head -20 >> "$S"
node flyDiy/tools/craftshadow_frames.js --compare "$OUT/a" "$OUT/b" > "$OUT/3_compare.log" 2>&1; step "3 compare a b" $?
grep -E "RIG COMPARE" "$OUT/3_compare.log" | head -5 >> "$S"
# 4. the old evidence: garage-b2chrome's frames against themselves
git fetch -q origin claude/ci-results-garage-b2chrome && rm -rf "$OUT/old_b2" && mkdir -p "$OUT/old_b2" \
  && git archive origin/claude/ci-results-garage-b2chrome ci/garage-b2chrome-out/frames | tar -x -C "$OUT/old_b2"
F="$OUT/old_b2/ci/garage-b2chrome-out/frames"
node flyDiy/tools/craftshadow_frames.js --compare "$F" "$F" > "$OUT/4_compare_old.log" 2>&1; step "4 compare old b2 vs itself" $?
grep -E "RIG COMPARE" "$OUT/4_compare_old.log" | head -5 >> "$S"
rm -rf "$OUT/old_b2"
cd "$R"; git checkout -q -- flyDiy 2>/dev/null
echo "DONE $(date -u +%T)" | tee -a "$S"; cat "$S"
