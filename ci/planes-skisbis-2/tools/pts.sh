#!/bin/bash
S=/tmp/claude-0/s/877877209957/scratchpad; B2=$S/sb2; W=$S/w_sb2
cd /workspace/DeGaRoR.github.io && git worktree add -q --detach $W 9bc7a13a5ca5b3ca8282cd3131a76da4e91ead44
for s in 9bc7a13a5ca5b3ca8282cd3131a76da4e91ead44 7dd1884f51e266209919b456008fdf895a4e1f32 b1bf1f6a8d05f3cac25a79a4e9e0e1033bebaf26 df5e50ba969b87d2500f7e4d505e6557bae449c3 6f35554915a9ba88fa7156eb83de3ab207616972 ca43f895e6323c8bd39e0456fd24f9b6adeb0863; do
  cd $W && git checkout -q -f --detach $s && git clean -fdq flyDiy
  [ "$(git rev-parse HEAD)" = "$s" ] && echo "HEAD ok $s $(date -u +%TZ)" >> $B2/heads.txt || { echo "HEAD WRONG $s" >> $B2/heads.txt; continue; }
  (cd flyDiy && node tools/build.js > $B2/build_${s:0:10}.log 2>&1) || echo "BUILD FAILED $s" >> $B2/heads.txt
  timeout 900 node $B2/dump2.js $W/flyDiy --json $B2/j/${s:0:10} > $B2/${s:0:10}.txt 2>&1; git checkout -q -f -- .
done; touch $S/.sb2_done
