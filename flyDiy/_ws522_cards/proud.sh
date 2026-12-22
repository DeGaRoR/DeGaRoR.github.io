#!/bin/bash
# WS-522: probe the slim Cub's head tips (cowl frame), cut a side hole round them, shoot it with and without
cd "$(dirname "$0")/.." || exit 7
O=../ci/$1; mkdir -p $O
node tools/plane_shot.js --build _ws522_cards/cub_proud_none.json --views s --probe _ws522_cards/probe_heads.js --out $O/probe > $O/probe.log 2>&1
node _ws522_cards/place.js $O/probe.log _ws522_cards/cub_proud_none.json _ws522_cards/cub_proud_fit.json | tee $O/place.log || exit 3
cp _ws522_cards/cub_proud_fit.json $O/
# the hole's centre in the layers' frame = the earlier pair's frame shifted by the cowl-frame difference (the cowl only translates)
read X Y Z < <(grep '^AT ' $O/place.log | cut -c4-)
A=$(node -e "const [x,y,z]=process.argv.slice(1).map(Number);console.log([x,(y-0.01823-0.123).toFixed(3),(z-0.24346+2.874).toFixed(3)].join('/'))" $X $Y $Z)
echo "at $A" | tee -a $O/place.log
for c in cub_proud_fit cub_proud_none; do
  node tools/plane_shot.js --build _ws522_cards/$c.json --views at:$A/62/6/1.0,at:$A/100/2/1.2,at:$A/30/10/1.2 --probe _ws522_cards/probe.js --out $O; echo "### $c exit $?"
done
