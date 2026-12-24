#!/bin/bash
: ${BASE:?}; : ${REF:?}; F=$BASE/rf; R=$REF; W=$BASE/wt/flyDiy
( while [ ! -f $F/ALLDONE ]; do for p in $(pgrep -f "chrom(e|ium)" 2>/dev/null); do echo "$(date -u +%TZ) killed chrome pid $p: $(ps -o args= -p $p | cut -c1-120)" >> $F/chrome_watch.log; kill $p; done; sleep 5; done ) &
cd $W; n=0; : > $F/lines_as_run.txt
grep -v '^#' $F/lines.txt | grep -v '^\s*$' > $F/cmds.txt
while IFS= read -r line; do n=$((n+1)); L=$(printf 'L%02d' $n)
  [ -n "$START" ] && [ $n -lt $START ] && continue
  [ "$(git rev-parse HEAD)" = "$R" ] || { echo "$L WRONG HEAD $(git rev-parse HEAD)" >> $F/progress.txt; exit 9; }
  run=$(echo "$line" | python3 -c "
import sys,re; l=sys.stdin.read().rstrip('\n'); B={'DMGGLASS','FLOATDUP','IMPSHARE','GARAGEBUGS'}
def f(m):
    ids=[i for i in m.group(1).split(',') if i not in B]; return '--only='+','.join(ids) if ids else '--only='
print(re.sub(r'--only=([A-Z0-9,\-]+)',f,l))")
  echo "$L $run" >> $F/lines_as_run.txt
  if echo "$run" | grep -qE -- "--only=( |$)"; then echo "$L SKIPPED whole (every id SKIPPED-BROWSER) $(date -u +%FT%TZ)" >> $F/progress.txt; echo "line skipped: all ids SKIPPED-BROWSER" > $F/out/$L.log; $F/push.sh "$L skipped (browser only)"; continue; fi
  K0=$(dmesg | grep -c "Killed process"); echo "$L START $(date -u +%FT%TZ)" >> $F/progress.txt
  { echo "\$ (flyDiy/) $run"; echo "# as listed: $line"; echo "# HEAD $R checked; UTC start $(date -u +%FT%TZ)"; } > $F/out/$L.log
  bash -c "$run" >> $F/out/$L.log 2>&1 < /dev/null; rc=$?
  K1=$(dmesg | grep -c "Killed process"); echo "# rc=$rc end $(date -u +%FT%TZ); OOM kills during: $((K1-K0))" >> $F/out/$L.log
  echo "$L END $(date -u +%FT%TZ) rc=$rc kills $((K1-K0))" >> $F/progress.txt
  # reruns: ids of this line with no PASS/FAIL GATE line, or a killed child
  ids=$(echo "$run" | grep -oE -- "--only=[A-Z0-9,\-]+" | sed 's/--only=//' | tr ',' ' ')
  for g in $ids; do
    blk=$(awk -v g="$g" '$0 ~ "^=== "g"(/[0-9]+)? ===$"{f=1;next} /^=== /{f=0} f' $F/out/$L.log)
    if ! echo "$blk" | grep -qE "^GATE $g( \[shard [^]]*\])?: (PASS|FAIL)" || echo "$blk" | grep -qE "exit null|SIGKILL"; then
      echo "$L rerun $g alone START $(date -u +%FT%TZ)" >> $F/progress.txt
      echo "\$ (flyDiy/) node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=$g   # rerun alone (no GATE line or OOM in $L)" > $F/out/${L}_rerun_$g.log
      node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=$g >> $F/out/${L}_rerun_$g.log 2>&1 < /dev/null; echo "# rc=$? end $(date -u +%FT%TZ)" >> $F/out/${L}_rerun_$g.log
      echo "$L rerun $g END $(date -u +%FT%TZ)" >> $F/progress.txt
    fi
  done
  $F/push.sh "$L done (rc=$rc)"
done < $F/cmds.txt
touch $F/ALLDONE; $F/push.sh "${DONE_TITLE:?}"
