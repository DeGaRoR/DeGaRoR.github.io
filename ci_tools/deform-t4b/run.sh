#!/bin/bash
# [CLOUD] DEFORM deform-t4b (A0 25 Dec): trial-4 + the balance rule (K1) + CARDS on Brutus-3's list (K2) - the 40 pickable
# planes before; the three new ones cut by the final recipe (--trim=4, in parallel), written in, the index, SIZING,
# SIZECORE, the corners; the 40 again after; the cards copied out
R=$(pwd); T=$R/ci_tools/deform-t4b; O=$R/ci/deform-t4b; mkdir -p $O/cards; : > $O/steps.txt
st() { echo "== $1 rc $2 $(date +%T)" >> $O/steps.txt; }
cd $R/flyDiy
node tools/build.js > $O/build.txt 2>&1; st build $?
node -e "const C=require('./tools/flight_core.js'),LB=require('./tools/_load_build.js');const s=LB.loadBuild(require('path').resolve('builds/player/twin_otter_v2_2026-12-24.json')).spec;const d=C.buildGen(s),E=C.genShakedown(d).envelope;console.log('TWIN OTTER v2 as drawn: worst corner '+E.staticMarginAft.toFixed(2)+' ('+E.worst.label+'), aft CG '+(E.aft.cgPct*100).toFixed(1)+' % MAC; corners: '+E.corners.map(c=>c.label+' '+c.staticMargin.toFixed(2)+' / '+(c.cgPct*100).toFixed(1)+' %').join(', ')+'; '+d.beams.length+' members, '+(d.spec.category||'normal'))" > $O/twin_otter_drawn.txt 2>&1; st twin-otter-drawn $?
node $T/list.js > $O/list_before.txt 2>&1; st list-before $?
for c in twin_otter_v2_2026-12-24 beaver_c-iyuk_2026-12-10 race_jojo_2026-12-24 pc6_drafting_2026-11-11; do
  while [ $(jobs -rp | wc -l) -ge 3 ]; do wait -n; done   # (three cuts at once, A0: the machine is shared)
  ( timeout 7200 node tools/size_cards.js --cut=$(ls builds/player/$c.json builds/candidates/$c.json 2>/dev/null | head -1) --trim=4 --out=$O/sizing_$c.json > $O/cut_$c.txt 2>&1; echo "== cut $c rc $? $(date +%T)" >> $O/steps.txt ) &
done; wait
node tools/size_cards.js --into=$O > $O/into.txt 2>&1; st into $?
node tools/size_cards.js --index > $O/index.txt 2>&1; st index $?
(cd $R && git diff --name-only -- flyDiy/builds flyDiy/src/core/sizing_index.json) > $O/cards.txt
while read f; do mkdir -p "$O/cards/$(dirname "$f")"; cp "$R/$f" "$O/cards/$f"; done < $O/cards.txt
node tools/build.js > $O/build2.txt 2>&1; st build2 $?
node tools/size_cards.js --check > $O/check.txt 2>&1; st check $?
node tools/_size_core_check.js > $O/sizecore.txt 2>&1; st sizecore $?
O=$O node $T/corners.js > $O/corners.txt 2>&1; st corners $?
node $T/list.js > $O/list_after.txt 2>&1; st list-after $?
{ echo "DONE deform-t4b"; cat $O/steps.txt; cat $O/twin_otter_drawn.txt; tail -12 $O/list_before.txt | cut -c1-200; for c in twin_otter beaver_c-iyuk race_jojo pc6; do grep -h "^trim\|the pass from\|^BALANCE" $O/cut_$c*.txt | tail -3 | sed "s/^/$c: /"; done; grep -h "twin_otter\|iyuk\|jojo\|pc6" $O/into.txt $O/check.txt | cut -c1-200; grep -h "GATE \|^SIZING" $O/check.txt $O/sizecore.txt; grep -h "^FAIL" $O/sizecore.txt | cut -c1-250; grep -v "SIZING STALE" $O/corners.txt | grep -i "otter\|iyuk\|jojo\|pc6" | cut -c1-300; tail -6 $O/list_after.txt | cut -c1-200; } > $O/summary.txt
