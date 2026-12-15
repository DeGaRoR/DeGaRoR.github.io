#!/bin/bash
# both sides of the w11 turn-around probe: OLD = rev 40's own core + census (e79a64b60), NEW = this tree (built)
cd "$(dirname "$0")/.." || exit 1
rm -rf tools_old && cp -r tools tools_old
git show e79a64b60222cf1605f3a19e8adfd83de688b7d7:flyDiy/tools/flight_core.js > tools_old/flight_core.js
git show e79a64b60222cf1605f3a19e8adfd83de688b7d7:flyDiy/tools/_taxiclear_lib.js > tools_old/_taxiclear_lib.js
for s in w11 all; do for d in tools_old tools; do echo "== $d $s"; node --max-old-space-size=4096 tools/_p_w11.js $d $s 2>&1 | tail -90 | cut -c1-300; done; done
rm -rf tools_old
