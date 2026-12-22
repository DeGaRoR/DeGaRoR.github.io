#!/bin/bash
# WS-519 stills framed on the chin scoop: probe the cowl's bottom in the layers' frame, then the three cards there
cd "$(dirname "$0")/.." || exit 7
O=../ci/$1; mkdir -p $O
node tools/plane_shot.js --build _ws519_cards/c172_depth_today.json --views s --probe _ws519_cards/probe_scoop.js --out $O/probe > $O/probe.log 2>&1
A=$(grep -o '"a":\[[^]]*\]' $O/probe.log | head -1 | sed 's/"a":\[//; s/\]//; s/,/\//g'); echo "point $A"
[ -z "$A" ] && { echo "no point"; exit 3; }
for c in c172_depth_today c172_depth_1p0 c172_depth_0p0; do
  node tools/plane_shot.js --build _ws519_cards/$c.json --views at:$A/90/-4/1.6,at:$A/50/-14/1.8 --probe _ws519_cards/probe_scoop.js --out $O; echo "### $c exit $?"
done
