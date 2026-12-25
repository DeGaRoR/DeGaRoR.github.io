#!/bin/bash
# job.sh <outdir>: the PC-6 on Wiplines' ten-build dump on the last good point a6ee96595 and the first bad d47160ec8 (engunits-6),
# GATE DERIVED patched with d58.patch at each (built, never committed). Run from /tmp (it checks out other commits).
OUT=$1; mkdir -p $OUT; cp flyDiy/ci_input/d58/d58.patch /tmp/d58.patch
for sha in a6ee965958bdf3d24f2915ca654c11f664f730fb d47160ec8b; do
  git checkout -q -f $sha || { echo "checkout $sha FAILED" >> $OUT/summary.txt; continue; }
  s=$(git rev-parse --short=9 HEAD)
  git apply /tmp/d58.patch || { echo "patch $s FAILED" >> $OUT/summary.txt; continue; }
  (cd flyDiy && node tools/build.js > $OUT/build_$s.txt 2>&1; echo "build exit $?" >> $OUT/build_$s.txt
   DERIVED_DIAG58=1 node --max-old-space-size=6144 tools/_derived_check.js --planes list:58 > $OUT/d58_$s.txt 2>&1; echo "exit $?" >> $OUT/d58_$s.txt)
  git checkout -q -f -- .
  { echo "== $s $(git log -1 --format=%s | cut -c1-90)"; grep -E "spec\.gear\.floats\.x|settled|the stand|GATE DERIVED: (PASS|FAIL)" $OUT/d58_$s.txt; } >> $OUT/summary.txt
done
echo DONE-SUM >> $OUT/summary.txt
