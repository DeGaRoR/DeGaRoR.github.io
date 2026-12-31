#!/bin/bash
# every git command from the worktree's ROOT (git -C): birdq-2 ran them after cd flyDiy and the commit's tree landed IN flyDiy/
G="git -C /tmp/birdq-wt-28980"
if $G rev-parse -q --verify BISECT_HEAD >/dev/null; then $G checkout -f -q --detach BISECT_HEAD || exit 125; fi; $G clean -fdq
c=$($G rev-parse --short=10 HEAD); echo "=== $c $($G log -1 --format='%ci %s' | cut -c1-150)" >> "/workspace/worker6/out-pilot-birdq-3/ci/pilot-birdq-3/OUT/steps.txt"
[ -f "/tmp/birdq-wt-28980/flyDiy/tools/build.js" ] || { echo "  SKIP no flyDiy/tools/build.js in the worktree ($(ls "/tmp/birdq-wt-28980/flyDiy" 2>&1 | head -3 | tr '\n' ' '))" >> "/workspace/worker6/out-pilot-birdq-3/ci/pilot-birdq-3/OUT/steps.txt"; exit 125; }
cd "/tmp/birdq-wt-28980/flyDiy" || exit 125
rm -rf tools/.joincache; timeout 600 node tools/build.js > "/workspace/worker6/out-pilot-birdq-3/ci/pilot-birdq-3/OUT/build_last.log" 2>&1; b=$?
if [ $b -ne 0 ]; then echo "  SKIP build exit $b: $(tail -2 "/workspace/worker6/out-pilot-birdq-3/ci/pilot-birdq-3/OUT/build_last.log" | cut -c1-200)" >> "/workspace/worker6/out-pilot-birdq-3/ci/pilot-birdq-3/OUT/steps.txt"; $G reset -q --hard; $G clean -fdq; exit 125; fi
timeout 900 node "/workspace/wt-pilot-birdq-3/ci/birdq-3/bird.js" . > "/workspace/worker6/out-pilot-birdq-3/ci/pilot-birdq-3/OUT/bird_last.txt" 2>&1; r=$?; sed 's/^/  /' "/workspace/worker6/out-pilot-birdq-3/ci/pilot-birdq-3/OUT/bird_last.txt" | cut -c1-900 >> "/workspace/worker6/out-pilot-birdq-3/ci/pilot-birdq-3/OUT/steps.txt"; echo "  exit $r" >> "/workspace/worker6/out-pilot-birdq-3/ci/pilot-birdq-3/OUT/steps.txt"
$G reset -q --hard; $G clean -fdq
[ $r -eq 0 ] || [ $r -eq 1 ] || [ $r -eq 125 ] || r=125
exit $r
