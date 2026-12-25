#!/bin/bash
# [CLOUD] DEFORM deform-m2b: 4b-2b (9e64b7af19) - GATE SIZING (size_cards --check) and GATE SIZECORE, and the PC-6's
# derived sheet (fiche numbers) on 4b-2b vs M1 7b8044a5ba's parent tree... the PC-6 HELD adds no mass: its build compared
R=$(pwd); O=$R/ci/deform-m2b; mkdir -p $O; cd $R/flyDiy
node tools/build.js > $O/build.txt 2>&1; echo "build rc $?" > $O/steps.txt
node tools/size_cards.js --check > $O/check.txt 2>&1; echo "check rc $?" >> $O/steps.txt
node tools/_size_core_check.js > $O/sizecore.txt 2>&1; echo "sizecore rc $?" >> $O/steps.txt
cat > /tmp/pc6m.js <<'JS'
const C=require('./tools/flight_core.js'),LB=require('./tools/_load_build.js'),path=require('path');
const s=LB.loadBuild(path.resolve('builds/candidates/pc6_drafting_2026-11-11.json')).spec,d=C.buildGen(s);let m=0;d.nodes.forEach(n=>m+=n.m);
const Z=d.parts.sizing||{};console.log('PC-6 node mass',m.toFixed(4),'beams',d.beams.length,'sizing applied',!!Z.applied,'held',!!(s.sizing&&s.sizing.held),'sig',Z.of||'-');
JS
node /tmp/pc6m.js > $O/pc6_4b2b.txt 2>&1
(cd $R && git checkout -q 7b8044a5ba~1 -- flyDiy/builds/candidates/pc6_drafting_2026-11-11.json flyDiy/src/core/sizing_index.json flyDiy/tools/size_cards.js) && node /tmp/pc6m.js > $O/pc6_before.txt 2>&1; (cd $R && git checkout -q HEAD -- flyDiy)
{ echo "DONE deform-m2b"; cat $O/steps.txt; grep "^GATE\|FAIL\|HELD\|pc6\|twin" $O/check.txt | cut -c1-220; grep "^GATE\|FAIL\|STALE\|HELD" $O/sizecore.txt | cut -c1-220 | head -30; echo "4b-2b: $(cat $O/pc6_4b2b.txt)"; echo "before: $(cat $O/pc6_before.txt)"; } > $O/summary.txt; cat $O/summary.txt
