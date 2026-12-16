#!/bin/bash
# bash tools/_p_set.sh trace|planes|live : from flyDiy/, after the build. One log a flight in ../pset_<what>/, three at a time
w=$1; o=../pset_$w; mkdir -p $o
N="node --max-old-space-size=4096 tools/_p_circt.js"
CH=chinook_2026-09-21_corrected.json; RU=rufus_2026-10-18_certified.json
case $w in
 trace) L="jodel,w11,8/250 jodel,w11,8/70 stol,w11,8/70 jodel,w11,0/0 jodel,w11,4/250"; export TRACE=1;;
 planes) L="jodel,w17,8/250 stol,w17,8/250 $CH,w11,8/250 $CH,w17,8/250 $RU,w11,8/250 $RU,w17,8/250 beaver,w11,8/250 beaver,w17,8/250 c172,w17,8/250";;
 live) L="jodel,w11,8/250 stol,w11,8/250 stol,w11,8/70 cub,w11,8/250 cub,w17,8/250 jodel,w17,8/250 stol,w17,8/250 $CH,w11,8/250 $CH,w17,8/250 $RU,w11,8/250 $RU,w17,8/250 beaver,w11,8/250 beaver,w17,8/250 c172,w17,8/250";;
esac
for x in $L; do IFS=, read c s d <<< "$x"; n=$(echo "${c%%_*}_${s}_$d" | tr '/' '-'); while [ $(jobs -rp | wc -l) -ge 3 ]; do wait -n; done; ( $N $c $s $d > $o/$n.log 2>&1 ) & done; wait
grep -hE '^CIRC|touch|Error' $o/*.log > $o/ALL.txt; echo "$w done"
