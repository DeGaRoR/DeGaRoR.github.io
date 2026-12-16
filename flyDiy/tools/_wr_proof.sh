#!/bin/bash
# REDS proof, never lands: run from flyDiy/. The old WORLDRENDER 10 times with the planting's state at the count, the new 8 times, two planted faults
cd tools || exit 1
git show origin/master:flyDiy/tools/test_world_render.js | sed 's|^const imp = byTag(.plane.), solid3D.*$|&\nconsole.log("PROBE imp", inst(imp), "canopy", solid3D, "busy", WF.ringStat().busy, "queued", WF.ringStat().queued);|' > _wr_probe_tmp.js
echo "## old gate"; for i in 1 2 3 4 5 6 7 8 9 10; do echo "old $i: $(node _wr_probe_tmp.js 2>&1 | grep "PROBE\|^GATE\|missing trees" | tr '\n' '|' | cut -c1-240)"; done; rm -f _wr_probe_tmp.js
echo "## new gate"; for i in 1 2 3 4 5 6 7 8; do s=$SECONDS; echo "new $i: $(node test_world_render.js 2>&1 | grep "the ring planted\|^GATE\|missing\|planted after" | tr '\n' '|' | cut -c1-300) $((SECONDS-s)) s"; done
echo "## planted faults, want FAIL"; R=../src/viewer/render_world.js
m(){ node -e "const fs=require('fs');let t=fs.readFileSync('$R','utf8');if(t.split(process.argv[1]).length!==2)throw 'anchor';fs.writeFileSync('$R',t.replace(process.argv[1],()=>process.argv[2]))" "$2" "$3" || { echo "$1: NO ANCHOR"; return; }
 echo "fault, $1: $(node test_world_render.js 2>&1 | grep '^GATE\|missing\|ring planted' | tr '\n' '|' | cut -c1-420)"; git checkout -q -- $R; }
m "a species without room in the impostor mesh" "let nTot = 0; for (const r of recs) nTot" "let nTot = 0; for (const r of recs.slice(1)) nTot"
m "one tree in 50 never written" "MI.setMatrixAt(J, m4); MI.setColorAt(J, c3); MIL[J++] = lay[si];" "if (i % 50) MI.setMatrixAt(J, m4); MI.setColorAt(J, c3); MIL[J++] = lay[si];"
echo PROOF DONE
