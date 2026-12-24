#!/bin/bash
S=/tmp/claude-0/s/877877209957/scratchpad; W=$S/w_sb; J=$S/sb/json
for s in 7dd1884f51e266209919b456008fdf895a4e1f32 b1bf1f6a8d05f3cac25a79a4e9e0e1033bebaf26 df5e50ba969b87d2500f7e4d505e6557bae449c3 6f35554915a9ba88fa7156eb83de3ab207616972; do
  cd $W && git checkout -q -f --detach $s && git clean -fdq flyDiy && [ "$(git rev-parse HEAD)" = "$s" ] && echo "HEAD ok $s" >> $J/heads.txt
  (cd flyDiy && node tools/build.js > /dev/null 2>&1); timeout 900 node $S/sb/dump.js $W/flyDiy --json $J/${s:0:10} > $J/${s:0:10}.txt 2>&1; git checkout -q -f -- .
done; touch $S/.sbj_done
