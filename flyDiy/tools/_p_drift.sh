#!/bin/bash
# bash tools/_p_drift.sh : from flyDiy/. The short finals at w11 traced with the bank, the sideslip and the controls, one log each in ../pdrift/
o=../pdrift; mkdir -p $o; export TRACE=1
for x in jodel,8/250 stol,8/250 stol,8/70 cub,8/250 jodel,0/0 jodel,4/250 jodel,8/70 cub,8/70; do IFS=, read c d <<< "$x"; while [ $(jobs -rp | wc -l) -ge 4 ]; do wait -n; done; ( node --max-old-space-size=3500 tools/_p_drift.js $c w11 $d > $o/${c}_$(echo $d | tr / -).log 2>&1 ) & done; wait; echo done
