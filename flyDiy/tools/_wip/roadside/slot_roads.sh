#!/bin/bash
# slot.sh - ONLY under cpu_token.sh run MAPREDS-STILLS --gpu (A0 16 Dec: the box is ours until 20:00, the user need not be away;
# nothing after 19:30, so no start after 19:08; the card goes back when a landing waits for it)
W=D:/Dev/_wt/world-mapreds-stills; K=D:/Dev/_tmp/world/afb41/gpu; OUT=$K/run_roads2; T=D:/Dev/flydiy-notes/cpu_tokens
mkdir -p $OUT; [ -e $OUT/ran ] && { echo "already ran: $(cat $OUT/ran)"; exit 0; }
H=$((10#$(date +%H%M))); [ "$(date +%m%d)" = 1216 ] && [ $H -lt 1908 ] || { echo "$(date +%T) too late to start (A0: nothing after 19:30)"; exit 8; }
landing(){ local f p; for f in $T/WAITER_*; do [ -e "$f" ] || continue; p=${f##*_}; tr '\0' ' ' < /proc/$p/cmdline 2>/dev/null | grep -q -- '--landing' && return 0; done; return 1; }
date > $OUT/ran; rm -f $OUT/STOP
echo "SLOT $(date +%T) tree $(git -C $W rev-parse --short HEAD)"
( mkdir -p $OUT/before $OUT/after; node $K/road_stills.js --repo $W --out $OUT/before --cap 700 --q roadside=0; node $K/road_stills.js --repo $W --out $OUT/after --cap 700 ) > $OUT/run.log 2>&1 & p=$!; wp=$(cat /proc/$p/winpid)
( while kill -0 $p 2>/dev/null; do sleep 3
    if landing; then sleep 10; landing && { echo "$(date +%T) a landing waits: the card given back" > $OUT/STOP; MSYS_NO_PATHCONV=1 taskkill /PID $wp /T /F > /dev/null; break; }; fi; done ) & g=$!
wait $p; e=$?; kill $g 2>/dev/null; echo "exit $e $(date +%T)"; [ -e $OUT/STOP ] && cat $OUT/STOP
grep -hE "IN THE WORLD|ROADW|STILL|FAILED|ERROR|NO TIME|DONE" $OUT/run.log | cut -c1-300
