#!/bin/bash
cd "/tmp/birdq-wt-12984/flyDiy" || exit 125
c=$(git rev-parse --short=10 HEAD); echo "=== $c $(git log -1 --format='%ci %s' | cut -c1-150)" >> "/workspace/worker6/out-pilot-birdq-1/ci/pilot-birdq-1/OUT/steps.txt"
rm -rf tools/.joincache; timeout 600 node tools/build.js > "/workspace/worker6/out-pilot-birdq-1/ci/pilot-birdq-1/OUT/build_last.log" 2>&1; b=$?
if [ $b -ne 0 ]; then echo "  SKIP build exit $b: $(tail -2 "/workspace/worker6/out-pilot-birdq-1/ci/pilot-birdq-1/OUT/build_last.log" | cut -c1-200)" >> "/workspace/worker6/out-pilot-birdq-1/ci/pilot-birdq-1/OUT/steps.txt"; git checkout -q -- . ; git clean -fdq . ; exit 125; fi
timeout 900 node "/workspace/wt-pilot-birdq-1/ci/birdq-1/bird.js" . > "/workspace/worker6/out-pilot-birdq-1/ci/pilot-birdq-1/OUT/bird_last.txt" 2>&1; r=$?; sed 's/^/  /' "/workspace/worker6/out-pilot-birdq-1/ci/pilot-birdq-1/OUT/bird_last.txt" | cut -c1-900 >> "/workspace/worker6/out-pilot-birdq-1/ci/pilot-birdq-1/OUT/steps.txt"; echo "  exit $r" >> "/workspace/worker6/out-pilot-birdq-1/ci/pilot-birdq-1/OUT/steps.txt"
git checkout -q -- . ; git clean -fdq .
[ $r -eq 0 ] || [ $r -eq 1 ] || [ $r -eq 125 ] || r=125
exit $r
