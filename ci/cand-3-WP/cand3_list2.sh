#!/bin/bash
# A0's order (11:51Z): after PROGRAMS (and DRIVE-TRIP, already running when the order came): TREESHEETS IMPSHARE NOCONES SPLAT, then only if time: TOWNSLICE PAVEMENT PREMISES LOOKS FLIGHTREC. No gate starts after 13:15Z; a gate still running at 13:15Z is stopped (no verdict) and the rest pushed.
WT=$PWD; O=$WT/ci/cand-3-WP; END=$(date -u -d "2026-12-30 13:15:00" +%s)
while kill -0 6116 2>/dev/null; do sleep 5; done; grep -qE "^DRIVE-TRIP exit" $O/DRIVE-TRIP.log && bash /tmp/claude-0/s/347597138356/scratchpad/q/fbpush.sh $WT cand-3-WP "after DRIVE-TRIP"
printf '%s\n' PROGRAMS DRIVE-TRIP TREESHEETS IMPSHARE NOCONES SPLAT TOWNSLICE PAVEMENT PREMISES LOOKS FLIGHTREC > $O/gates_from_for-w1.txt
for g in TREESHEETS IMPSHARE NOCONES SPLAT TOWNSLICE PAVEMENT PREMISES LOOKS FLIGHTREC; do
  if [ $(date -u +%s) -ge $END ]; then echo "$g NOT RUN: 13:15Z reached" | tee -a $O/not_run.txt; continue; fi
  ( cd $WT/flyDiy && exec node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=$g > $O/$g.log 2>&1 ) & P=$!
  while kill -0 $P 2>/dev/null; do if [ $(date -u +%s) -ge $END ]; then pkill -TERM -P $P; kill $P; pkill -f "chrome-linux64/chrome " ; echo "$g STOPPED at 13:15Z (no verdict)" | tee -a $O/not_run.txt $O/$g.log; fi; sleep 5; done
  wait $P; echo "$g exit $?" | tee -a $O/$g.log; grep -E "^GATE $g:|^$g +(PASS|FAIL)" $O/$g.log
  bash /tmp/claude-0/s/347597138356/scratchpad/q/fbpush.sh $WT cand-3-WP "after $g"
done
