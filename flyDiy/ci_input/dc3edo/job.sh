#!/bin/bash
# job.sh <outdir>: the trace on the good end, the first bad merge and Brutus-3's tip (built at each, never committed)
OUT=$1; mkdir -p $OUT; cp flyDiy/ci_input/dc3edo/trace.js /tmp/dc3trace.js
for sha in df5e50ba969b87d2500f7e4d505e6557bae449c3 6f35554915a9ba88fa7156eb83de3ab207616972 4ca2120cbf4b71b94dc0e3b45f92245196ed9684; do
  git checkout -q -f $sha && [ "$(git rev-parse HEAD)" = "$sha" ] || { echo "checkout $sha FAILED" >> $OUT/summary.txt; continue; }
  (cd flyDiy && node tools/build.js > $OUT/build_${sha:0:9}.txt 2>&1; echo "build exit $?" >> $OUT/build_${sha:0:9}.txt
   cp /tmp/dc3trace.js tools/_dc3trace_tmp.js && node --max-old-space-size=4096 tools/_dc3trace_tmp.js > $OUT/trace_${sha:0:9}.txt 2>&1; echo "exit $?" >> $OUT/trace_${sha:0:9}.txt; rm -f tools/_dc3trace_tmp.js)
  { echo "== ${sha:0:9} $(git log -1 --format=%s | cut -c1-100)"; grep -E "^(MASS|FLOATS|LIFT|RESULT|PHASE|BAD|  ledger)" $OUT/trace_${sha:0:9}.txt; } >> $OUT/summary.txt
done
echo DONE-SUM >> $OUT/summary.txt
