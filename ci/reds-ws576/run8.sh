#!/bin/bash
# REDS (never to land), WS-589: the shape row's birth with / without the chooser's stance fit (_shapefit_probe.js), then
# each card FLOWN (_arch_check --only, ARCH_PAGE = that birth's spec). Master's built files. From the repo root:
# OUT=ci/<id> bash ci/reds-ws576/run8.sh
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"; cd flyDiy
echo "HEAD $(git rev-parse HEAD)" >> "$O/run.txt"
CARDS="skymaster da62 twinBush pushPull mw5 pittsAlike p38 spitfire"
timeout 2400 node --max-old-space-size=3072 tools/_shapefit_probe.js "$O" $CARDS > "$O/probe.txt" 2>&1; echo "probe exit $?" >> "$O/run.txt"
grep -E "^== " "$O/probe.txt" | cut -c1-400 >> "$O/run.txt"
grep -E "half tanks" "$O/probe.txt" | sed -E 's/ +/ /g' | cut -c1-240 >> "$O/run.txt"
for c in $CARDS; do
  for mode in nofit fit; do
    env ARCH_ALLGAME=1 ARCH_PAGE="$O/shape_$mode.json" timeout 900 node tools/_arch_check.js --only=$c > "$O/${c}_${mode}.log" 2>&1
    a=$(grep -E "(ok|FAIL) +.*the circuit completes" "$O/${c}_${mode}.log" | head -1 | sed -E 's/ +/ /g' | cut -c1-110)
    b=$(grep -E "(ok|FAIL) +.*full stop inside" "$O/${c}_${mode}.log" | head -1 | sed -E 's/ +/ /g' | cut -c1-80)
    p=$(grep -c "ARCH_PAGE:" "$O/${c}_${mode}.log")
    echo "FLY $c $mode (page spec used: $p): $a | $b" >> "$O/run.txt"
  done
done
echo "END 0" >> "$O/run.txt"
