#!/bin/bash
# livery-diag-2 (* Livery, 24 Dec): the PROCURE / ENGCONFIG reds measured with EVERY CACHE OFF.
# livery-diag-1 (W8) found A and B identical (io360 toM 21, the four = its file) while the bisect and brutus1-heads read
# "eff.toM 21 is the measured 25" and "four: DIFFERS" on the same code: the two gates' caches (os.tmpdir()
# flydiy-procure-*.json keyed by src/core but measured with the BUILT tools/flight_core.js; tools/.joincache) are suspect.
# Sides: A master 9bc7a13a5 (green), B brutus-1 cut 3 merge c4a7fe190 (red in the bisect), C brutus-1 tip 7facf5224.
# Runs one side at a time, never commits, writes only ci/livery-diag-2/. Usage from the repo root of a full clone:
#   bash livery_diag_2.sh
set -u
REPO=$(pwd); OUT=$REPO/ci/livery-diag-2; mkdir -p "$OUT"
A=9bc7a13a5ca5b3ca8282cd3131a76da4e91ead44
B=c4a7fe190e72895db5b8b677213d94569e679e9a
C=7facf5224aa320f205dcedd0ef153294cf488045
export FLYDIY_PROCURE_NOCACHE=1 FLYDIY_JOIN_NOCACHE=1
git fetch -q origin claude/a0-brutus-1 master || true
WT=$REPO/../livery-diag2-wt
[ -d "$WT" ] || git worktree add -q --detach "$WT" $A
echo "livery-diag-2: caches OFF (FLYDIY_PROCURE_NOCACHE=1 FLYDIY_JOIN_NOCACHE=1); sides A=$A B=$B C=$C" > "$OUT/summary.txt"
for side in A B C; do
  s=${!side}
  cd "$WT" && git checkout -q --detach "$s" && git checkout -q -- . && git clean -fdq flyDiy && rm -rf "$WT/flyDiy/tools/.joincache"
  echo "side $side HEAD $(git rev-parse HEAD)" >> "$OUT/summary.txt"
  (cd flyDiy && node tools/build.js > "$OUT/build_$side.log" 2>&1) || echo "build $side FAILED" >> "$OUT/summary.txt"
  cd flyDiy
  # 1. PROCURE, the whole gate with the measured rows printed (--emit changes nothing else)
  timeout 2400 node --max-old-space-size=4096 tools/_procure_check.js --emit > "$OUT/procure_$side.log" 2>&1
  echo "procure $side exit $?" >> "$OUT/summary.txt"
  # 2. the three cards rebaked and compared (what GATE ENGCONFIG's 'the cards' row runs), then written + diffed
  timeout 1500 node --max-old-space-size=4096 tools/engconfig_fixtures.js > "$OUT/fixtures_cmp_$side.log" 2>&1
  echo "fixtures compare $side exit $?" >> "$OUT/summary.txt"
  timeout 1500 node --max-old-space-size=4096 tools/engconfig_fixtures.js --write > "$OUT/fixtures_write_$side.log" 2>&1
  git diff --stat -- tools/fixtures/test_copies > "$OUT/fixtures_stat_$side.txt"
  git diff -U2 -- tools/fixtures/test_copies/build_v10_engcfg_four_2026-10-22.json | head -600 > "$OUT/four_diff_$side.txt"
  git checkout -q -- tools/fixtures/test_copies
  cd "$REPO"
done
{
  for side in A B C; do
    echo "== side $side"
    grep -E "^GATE|EFF meridian\|c172f\|engine=io360|FAIL.*c172f" "$OUT/procure_$side.log"
    cat "$OUT/fixtures_cmp_$side.log"
    echo "-- fixtures stat:"; cat "$OUT/fixtures_stat_$side.txt"
    echo "-- four diff lines: $(wc -l < "$OUT/four_diff_$side.txt")"
  done
  echo "livery-diag-2 DONE"
} >> "$OUT/summary.txt"
cat "$OUT/summary.txt"
