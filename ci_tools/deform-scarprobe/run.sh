#!/bin/bash
# [CLOUD] DEFORM deform-scarprobe(-2): DMGSCAR 2H on the Cub (trial-3), the stray wreck point - how far from the grass cull, which piece
R=$(pwd); O=$R/ci/deform-scarprobe-2; mkdir -p $O; cd flyDiy
cp $R/ci_tools/deform-scarprobe/scar_probe.js tools/_scar_probe.js
node tools/build.js > $O/build.txt 2>&1
node tools/_scar_probe.js --build cub > $O/cub.txt 2>&1
grep '^RESULT ' $O/cub.txt | tail -1 | cut -c8- > $O/cub.json
node -e "const r=JSON.parse(require('fs').readFileSync('$O/cub.json','utf8'));for(const c of r.cases)if(c.restPts!=null)console.log(c.label, '| pts', c.restPts, 'out', c.restOut, '|', (c.outAt||[]).join(' ; '), '| pieces', c.pieces, 'restArea', c.restArea)" > $O/rows.txt 2>&1
{ echo "DONE deform-scarprobe-2"; cat $O/rows.txt; } > $O/summary.txt
