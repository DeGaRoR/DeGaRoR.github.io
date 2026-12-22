#!/bin/bash
# cap.sh <seconds> <command...>: runs the command in its own process group; at <seconds> every descendant (timeout puts its child in another group) gets TERM, then KILL
# The timer closes the queue's lock fd (9) and its sleep is killed with it when the command ends first (an orphaned sleep once held wt.lock for 75 min).
T=$1; shift; setsid bash -c "$*" & p=$!
tree() { local c; for c in $(pgrep -P $1); do tree $c; echo $c; done; }
( exec 9>&-; sleep $T; kill -0 $p 2>/dev/null && { echo "CAP: the whole run stopped at $T s ($(date -u +%FT%TZ))"; L="$(tree $p) $p"; kill -TERM $L 2>/dev/null; kill -TERM -- -$p 2>/dev/null; sleep 10; kill -KILL $L 2>/dev/null; } ) 9>&- & w=$!
wait $p; rc=$?; pkill -P $w 2>/dev/null; kill $w 2>/dev/null; exit $rc
