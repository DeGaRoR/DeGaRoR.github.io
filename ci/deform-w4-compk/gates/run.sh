# deform-w4-compk (3): the gates, card then master, one after the other; then DERIVED (18 shards, each alone) only if memory allows
S=/tmp/claude-0/s/234689479037/scratchpad
G=DMGCOMPOSITE,DMGCERT,LIGHTWING,ULTRALIGHT,SAILPLANE,BENCH,PHYSPAGES,ACCEPT,DESIGNCHECK,DESIGNSIM,DESIGN,FLEX,WINGFLEX,LINKFLEX
for side in card master; do
  [ $side = card ] && W=$S/c13 || W=$S/m13
  cd $W/flyDiy
  a=$(date -u +%FT%TZ); node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --only=$G > $S/g13_$side.log 2>&1; e=$?
  echo "gates14 | node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --only=$G | exit $e | $a | $(date -u +%FT%TZ)" >> $S/g13_steps.txt
done
for side in card master; do
  [ $side = card ] && W=$S/c13 || W=$S/m13
  cd $W/flyDiy
  avail=$(awk '/MemAvailable/{print int($2/1048576)}' /proc/meminfo)
  echo "DERIVED $side: MemAvailable ${avail} GB before the start" >> $S/g13_steps.txt
  if [ "$avail" -ge 6 ]; then
    a=$(date -u +%FT%TZ); node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=1 --only=DERIVED > $S/g13_derived_$side.log 2>&1; e=$?
    echo "derived | node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=1 --only=DERIVED | exit $e | $a | $(date -u +%FT%TZ)" >> $S/g13_steps.txt
  else echo "derived | SKIPPED: MemAvailable ${avail} GB < 6 GB" >> $S/g13_steps.txt; fi
done
echo done > $S/g13_done
