#!/bin/bash
S=/tmp/claude-0/s/877877209957/scratchpad; D=$S/ft5; id=reds-fulltip-5; O=$S/out_$id/ci/$id; W=$S/w_ft5/flyDiy
SKIPRE='BENCHTIME|PHONETAP|GARAGETAPS|PILOTPAGE|SOFTGPU'
k=0
grep -vE '^\s*#|^\s*$' $D/list.txt | while IFS= read -r line; do
  n=$(printf %02d $k); k=$((k+1))
  if [ -e $D/l$n.end ]; then continue; fi
  cmd="$line"
  if echo "$cmd" | grep -q -- '--only='; then
    only=$(echo "$cmd" | grep -oE -- '--only=[A-Z0-9,-]+' | sed 's/--only=//'); keep=$(echo "$only" | tr ',' '\n' | grep -vxE "$SKIPRE" | paste -sd,)
    if [ -z "$keep" ]; then echo "every gate of this line skipped by rule: $only" > $D/l$n.log; echo "line $n ALL SKIPPED $(date -u +%TZ)" >> $D/steps.txt; touch $D/l$n.end; continue; fi
    cmd=$(echo "$cmd" | sed "s/--only=$only/--only=$keep/")
  fi
  echo "line $n start $(date -u +%TZ): $cmd" >> $D/steps.txt
  (cd $W && bash -c "$cmd") > $D/l$n.log 2>&1; r=$?
  echo "line $n exit $r $(date -u +%TZ)" >> $D/steps.txt
  if echo "$cmd" | grep -q -- '--only='; then
    for g in $(echo "$keep" | tr ',' ' '); do
      if ! grep -qE "^GATE $g:\s*(PASS|FAIL)" $D/l$n.log; then
        echo "line $n: $g no GATE line -> re-run alone $(date -u +%TZ)" >> $D/steps.txt
        (cd $W && node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=$g) > $D/l${n}_rerun_$g.log 2>&1; echo "line $n: $g re-run exit $? $(date -u +%TZ)" >> $D/steps.txt
      fi
    done
  fi
  touch $D/l$n.end
  cp $D/l$n*.log $D/steps.txt $O/ 2>/dev/null; python3 $D/summ.py $O/summary.txt > /dev/null
  $S/push.sh $S/out_$id claude/ci-results-$id "ci $id: line $n" >/dev/null 2>&1
done
(cd $W && rm -f tools/run_gates_long.js); touch $S/.ft5_done
