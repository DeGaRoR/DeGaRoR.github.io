#!/bin/bash
# tailtab: one process per build, from flyDiy/, resumable (a build with 2 lines in its own out file is skipped)
S=/tmp/claude-0/s/234689479037/scratchpad; T=$S/ttr; cd $S/tt/flyDiy
k=0
while IFS= read -r f; do
  o=$T/row_$k.jsonl
  if [ -f $o ] && [ $(wc -l < $o) -ge 2 ]; then k=$((k+1)); continue; fi
  a=$(date -u +%FT%TZ)
  node --max-old-space-size=3000 tailtab.js "$f" > $o 2> $T/row_$k.err < /dev/null; e=$?
  echo "$k | $f | exit $e | $a | $(date -u +%FT%TZ)" >> $T/steps.txt
  k=$((k+1))
done < $T/builds.txt
touch $T/done
