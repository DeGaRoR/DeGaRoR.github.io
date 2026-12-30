#!/bin/bash
# cs_run.sh <out dir>: from flyDiy/, run CLOUDSOFT alone with the 3-hour copy; sample RSS every 2 s (the gate's whole process tree, and its largest process); write CLOUDSOFT.log, rss.txt, wall
O=$1; T0=$(date +%s)
node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=CLOUDSOFT > $O/CLOUDSOFT.log 2>&1 & P=$!
tree(){ echo $1; for c in $(pgrep -P $1); do tree $c; done; }
PT=0; PM=0; PMN=""
while kill -0 $P 2>/dev/null; do T=0; for p in $(tree $P); do r=$(ps -o rss= -p $p 2>/dev/null | tr -d ' '); [ -z "$r" ] && continue; T=$((T+r)); if [ $r -gt $PM ]; then PM=$r; PMN=$(ps -o comm= -p $p); fi; done; [ $T -gt $PT ] && PT=$T; echo "peak tree RSS $PT kB; peak single process $PM kB ($PMN)" > $O/rss.txt; sleep 2; done
wait $P; e=$?; W=$(( $(date +%s)-T0 ))
echo "CLOUDSOFT exit $e, wall $W s" | tee -a $O/CLOUDSOFT.log; cat $O/rss.txt
