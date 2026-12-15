#!/bin/bash
# the OLD side of the turn-around probe (rev 40's own core: FLYDIY_STALE_OK is meant, the copy is another tree's core) + the names of the solids the scan finds
cd "$(dirname "$0")/.." || exit 1
rm -rf tools_old && cp -r tools tools_old
for f in flight_core.js _taxiclear_lib.js; do git show e79a64b60222cf1605f3a19e8adfd83de688b7d7:flyDiy/tools/$f > tools_old/$f; done
echo "== OLD all"; FLYDIY_STALE_OK=1 node --max-old-space-size=4096 tools/_p_w11.js tools_old all 2>&1 | cut -c1-300
echo "== SOLIDS"; node --max-old-space-size=4096 tools/_p_solids.js 2>&1 | cut -c1-260
rm -rf tools_old
