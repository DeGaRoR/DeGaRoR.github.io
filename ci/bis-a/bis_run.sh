#!/bin/bash
# bis_run.sh <flyDiy dir> <name> <log> -- <cmd...>: one diagnostic run alone with NODE_OPTIONS=--max-old-space-size=13000; exit, wall, peak RSS
D=$1; N=$2; LOG=$3; shift 4; cd $D; T0=$(date +%s)
NODE_OPTIONS=--max-old-space-size=13000 "$@" > $LOG 2>&1 & P=$!
tree(){ echo $1; for c in $(pgrep -P $1); do tree $c; done; }
PT=0; while kill -0 $P 2>/dev/null; do T=0; for p in $(tree $P); do r=$(ps -o rss= -p $p 2>/dev/null | tr -d ' '); [ -n "$r" ] && T=$((T+r)); done; [ $T -gt $PT ] && PT=$T; sleep 2; done
wait $P; e=$?; echo "$N exit $e, wall $(( $(date +%s)-T0 )) s, peak tree RSS $PT kB" | tee -a $LOG
