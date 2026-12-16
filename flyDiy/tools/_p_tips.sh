#!/bin/bash
# bash tools/_p_tips.sh a|b : from flyDiy/. One log a whole flight HOME > strip in ../ptips/, four at a time
o=../ptips; mkdir -p $o; CH=chinook_2026-09-21_corrected.json; RU=rufus_2026-10-18_certified.json
case $1 in a) L="cub,w11,250 cub,w11,70 cub,w17,250 cub,w17,70";; b) L="$CH,w11,250 $CH,w11,70 $RU,w11,250 $RU,w11,70 $CH,w17,250 $CH,w17,70";; esac
for x in $L; do IFS=, read c s d <<< "$x"; while [ $(jobs -rp | wc -l) -ge 4 ]; do wait -n; done; ( WDIR=$d node --max-old-space-size=3500 tools/_p_tip.js fly $c HOME $s day > $o/${c%%_*}_${s}_$d.log 2>&1 ) & done; wait; echo "$1 done"
