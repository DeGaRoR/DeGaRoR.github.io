#!/bin/bash
cd "/tmp/birdq-wt-14089/flyDiy" || exit 125
if git rev-parse -q --verify BISECT_HEAD >/dev/null; then git checkout -f -q --detach BISECT_HEAD || exit 125; fi; git clean -fdq .
c=$(git rev-parse --short=10 HEAD); echo "=== $c $(git log -1 --format='%ci %s' | cut -c1-150)" >> "/workspace/worker6/out-pilot-birdq-2/ci/pilot-birdq-2/OUT/steps.txt"
rm -rf tools/.joincache; timeout 600 node tools/build.js > "/workspace/worker6/out-pilot-birdq-2/ci/pilot-birdq-2/OUT/build_last.log" 2>&1; b=$?
if [ $b -ne 0 ]; then echo "  SKIP build exit $b: $(tail -2 "/workspace/worker6/out-pilot-birdq-2/ci/pilot-birdq-2/OUT/build_last.log" | cut -c1-200)" >> "/workspace/worker6/out-pilot-birdq-2/ci/pilot-birdq-2/OUT/steps.txt"; git reset -q --hard; git clean -fdq . ; exit 125; fi
timeout 900 node "/workspace/wt-pilot-birdq-2/ci/birdq-2/bird.js" . > "/workspace/worker6/out-pilot-birdq-2/ci/pilot-birdq-2/OUT/bird_last.txt" 2>&1; r=$?; sed 's/^/  /' "/workspace/worker6/out-pilot-birdq-2/ci/pilot-birdq-2/OUT/bird_last.txt" | cut -c1-900 >> "/workspace/worker6/out-pilot-birdq-2/ci/pilot-birdq-2/OUT/steps.txt"; echo "  exit $r" >> "/workspace/worker6/out-pilot-birdq-2/ci/pilot-birdq-2/OUT/steps.txt"
git reset -q --hard; git clean -fdq .
[ $r -eq 0 ] || [ $r -eq 1 ] || [ $r -eq 125 ] || r=125
exit $r
