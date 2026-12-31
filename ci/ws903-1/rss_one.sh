#!/bin/bash
# rss_one.sh <flyDiy dir> <gate> <log> <rssfile>: one gate alone on the 3-hour copy with NODE_OPTIONS=--max-old-space-size=13000; RSS of its whole process tree sampled every 2 s
cd $1; T0=$(date +%s)
NODE_OPTIONS=--max-old-space-size=13000 node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=$2 > $3 2>&1 & P=$!
tree(){ echo $1; for c in $(pgrep -P $1); do tree $c; done; }
PT=0; PM=0; PMN=""
while kill -0 $P 2>/dev/null; do T=0; for p in $(tree $P); do r=$(ps -o rss= -p $p 2>/dev/null | tr -d ' '); [ -z "$r" ] && continue; T=$((T+r)); if [ $r -gt $PM ]; then PM=$r; PMN=$(ps -o comm= -p $p); fi; done; [ $T -gt $PT ] && PT=$T; echo "$2 peak tree RSS $PT kB; peak single process $PM kB ($PMN)" > $4; sleep 2; done
wait $P; e=$?
echo "$2 exit $e, wall $(( $(date +%s)-T0 )) s" | tee -a $3; cat $4 | tee -a $3; grep -E "^GATE |^\s*FAIL" $3 | cut -c1-300
