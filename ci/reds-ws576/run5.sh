#!/bin/bash
# REDS WS-582 (never to land), Garage ws563-j: is the first bake in a fresh process unsettled enough to flip a verdict?
# Per card, alone (--only): designBake flown as the gate flies it (plain), then the SECOND bake flown (ARCH_WARM=1), then the
# game birth (ARCH_ALLGAME+GAMETAIL) with and without the warm-up. Master's built files. Run from the repo root: OUT=ci/<id> bash ...
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"; cd flyDiy
echo "HEAD $(git rev-parse HEAD)" >> "$O/run.txt"
for c in da62 twinBush skymaster pushPull p38 fourEngine mw5 pittsAlike; do
  for mode in plain warm game gamewarm; do
    case $mode in plain) E="";; warm) E="ARCH_WARM=1";; game) E="ARCH_ALLGAME=1 ARCH_GAMETAIL=1";; gamewarm) E="ARCH_WARM=1 ARCH_ALLGAME=1 ARCH_GAMETAIL=1";; esac
    env $E timeout 900 node tools/_arch_check.js --only=$c > "$O/${c}_${mode}.log" 2>&1
    a=$(grep -E "(ok|FAIL) +.*the circuit completes" "$O/${c}_${mode}.log" | head -1 | sed -E 's/ +/ /g' | cut -c1-110)
    b=$(grep -E "(ok|FAIL) +.*full stop inside" "$O/${c}_${mode}.log" | head -1 | sed -E 's/ +/ /g' | cut -c1-90)
    w=$(grep -o "ARCH_WARM: 1st vs 2nd bake.*" "$O/${c}_${mode}.log" | head -1 | cut -c1-400)
    echo "$c $mode: $a | $b ${w:+| $w}" >> "$O/run.txt"
  done
done
echo "END 0" >> "$O/run.txt"
