#!/bin/bash
# WS-634 SCRATCH (never to merge): the swirl budget's runs on a cloud worker. From flyDiy/: bash tools/ws634/job.sh <set>
#   set A: new law 0.5 on the floats (at0,P,ap) + the old law's pilot rows again with the right aileron sign
#   set B: new law 0.5 on the land planes (at0,P,ap) + the split (old and new) + the sign check
#   set C: the wing range's ends 0.4 / 0.6 (floats at0,P; 172R P; split at 4 s)
set -u; SET=$1; TR=$(pwd); W=$TR/tools/ws634; R=$W/out_$SET; mkdir -p $R
node tools/build.js > $R/build.log 2>&1 || { echo BUILD-FAIL; tail -5 $R/build.log; exit 2; }
node $W/bake.js --tree $TR --out $R/specs.json > $R/bake.log 2>&1 || { echo BAKE-FAIL; tail -5 $R/bake.log; exit 3; }
S=$R/specs.json; PX="--exp daSign=-1,drSign=1 --tmax 45 --bins"
to() { node $W/takeoff.js --tree $TR --specs $S "$@" 2>&1 | grep -E "^ROW|^BIN|Error"; }
sp() { node $W/split.js --tree $TR --specs $S "$@" 2>&1 | grep -E "^SPLIT|Error"; }
case $SET in
A) for p in works cubF c172F; do to --plane $p --mode at0,P,ap $PX --budget 0.5,1 --out $R/to_${p}_new.json; done
   for p in works cubF c172F; do to --plane $p --mode P $PX --out $R/to_${p}_oldP.json; done ;;
B) for p in c172r cubL c172L; do to --plane $p --land --mode at0,P,ap $PX --budget 0.5,1 --out $R/to_${p}_new.json; done
   for p in c172r cubL c172L; do to --plane $p --land --mode P $PX --out $R/to_${p}_oldP.json; done
   for B in old 0.5,1; do BA=""; [ $B != old ] && BA="--budget $B"
     for p in works cubF c172F; do sp --plane $p --at 2,4 $BA | sed "s/^SPLIT/SPLIT[$B]/"; done
     sp --plane c172r --at 2,4,8 $BA | sed "s/^SPLIT/SPLIT[$B]/"; done
   for p in works cubF c172F; do node $W/signcheck.js --tree $TR --plane $p --specs $S --bw 0.5,1 2>&1 | grep -E "^SIGN|Error|snap"; done
   node $W/signcheck.js --tree $TR --plane c172r --bw 0.5,1 2>&1 | grep -E "^SIGN|Error|snap" ;;
C) for B in 0.4,1 0.6,1; do
     for p in works cubF c172F; do to --plane $p --mode at0,P $PX --budget $B --out $R/to_${p}_${B/,/_}.json; done
     to --plane c172r --land --mode P $PX --budget $B --out $R/to_c172r_${B/,/_}.json
     for p in works cubF c172F; do sp --plane $p --at 4 --budget $B | sed "s/^SPLIT/SPLIT[$B]/"; done; done ;;
esac
echo DONE-$SET
