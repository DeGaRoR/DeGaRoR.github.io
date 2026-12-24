#!/bin/bash
# WORKER-9: side C of jobs/livery_diag_2.sh re-run, because the script's checkout of C aborted (B's build had modified the
# built files: "Your local changes ... would be overwritten by checkout"). The SAME commands as the script's loop body, in a
# FRESH worktree at C, same env (caches off). Writes the *_C files into a separate dir.
set -u
C=7facf5224aa320f205dcedd0ef153294cf488045; OUT=$1; mkdir -p "$OUT"
export FLYDIY_PROCURE_NOCACHE=1 FLYDIY_JOIN_NOCACHE=1
WT=/tmp/claude-0/s/877877209957/scratchpad/w_ld2C
cd /workspace/DeGaRoR.github.io && { [ -d "$WT" ] || git worktree add -q --detach "$WT" $C; }
cd "$WT" && rm -rf "$WT/flyDiy/tools/.joincache"
echo "side C HEAD $(git rev-parse HEAD)" > "$OUT/summary_C.txt"
(cd flyDiy && node tools/build.js > "$OUT/build_C.log" 2>&1) || echo "build C FAILED" >> "$OUT/summary_C.txt"
cd flyDiy
timeout 2400 node --max-old-space-size=4096 tools/_procure_check.js --emit > "$OUT/procure_C.log" 2>&1
echo "procure C exit $?" >> "$OUT/summary_C.txt"
timeout 1500 node --max-old-space-size=4096 tools/engconfig_fixtures.js > "$OUT/fixtures_cmp_C.log" 2>&1
echo "fixtures compare C exit $?" >> "$OUT/summary_C.txt"
timeout 1500 node --max-old-space-size=4096 tools/engconfig_fixtures.js --write > "$OUT/fixtures_write_C.log" 2>&1
git diff --stat -- tools/fixtures/test_copies > "$OUT/fixtures_stat_C.txt"
git diff -U2 -- tools/fixtures/test_copies/build_v10_engcfg_four_2026-10-22.json | head -600 > "$OUT/four_diff_C.txt"
git checkout -q -- tools/fixtures/test_copies
{ echo "== side C"; grep -E "^GATE|EFF meridian\|c172f\|engine=io360|FAIL.*c172f" "$OUT/procure_C.log"; cat "$OUT/fixtures_cmp_C.log"; echo "-- fixtures stat:"; cat "$OUT/fixtures_stat_C.txt"; echo "-- four diff lines: $(wc -l < "$OUT/four_diff_C.txt")"; } >> "$OUT/summary_C.txt"
