#!/bin/bash
# [CLOUD] DEFORM deform-keelcut (A0 25 Dec, ONLY ON A0'S WORD): if FIN-KEEL's flight leaves the physics release, the cards
# whose load path draws a keel tab (the game spec's tail.keel) are cut again on the keel-free frame by the final recipe
# (--trim=4, three at once), the balance rule in force; then --into, --index, SIZING, SIZECORE; the cards copied out
R=$(pwd); O=$R/ci/deform-keelcut; mkdir -p $O/cards; : > $O/steps.txt; cd $R/flyDiy
node tools/build.js > $O/build.txt 2>&1; echo "build rc $? $(date +%T)" >> $O/steps.txt
node -e "
const fs=require('fs'),path=require('path'),LB=require('./tools/_load_build.js');const s=fs.readFileSync('tools/size_cards.js','utf8');
for(const f of eval(s.match(/const CARDS = (\[[\s\S]*?\]);/)[1])){const sp=LB.loadBuild(path.resolve(f)).spec;if(sp.tail&&sp.tail.keel)console.log(f);}" > $O/keelcards.txt 2>&1
echo "keel cards: $(wc -l < $O/keelcards.txt) $(date +%T)" >> $O/steps.txt
while read f; do
  while [ $(jobs -rp | wc -l) -ge 3 ]; do wait -n; done
  c=$(basename $f .json)
  ( timeout 7200 node tools/size_cards.js --cut=$f --trim=4 --out=$O/sizing_$c.json > $O/cut_$c.txt 2>&1; echo "== cut $c rc $? $(date +%T)" >> $O/steps.txt ) &
done < $O/keelcards.txt; wait
node tools/size_cards.js --into=$O > $O/into.txt 2>&1; echo "into rc $?" >> $O/steps.txt
node tools/size_cards.js --index > $O/index.txt 2>&1; echo "index rc $?" >> $O/steps.txt
(cd $R && git diff --name-only -- flyDiy/builds flyDiy/src/core/sizing_index.json) > $O/cards.txt
while read f; do mkdir -p "$O/cards/$(dirname "$f")"; cp "$R/$f" "$O/cards/$f"; done < $O/cards.txt
node tools/build.js > $O/build2.txt 2>&1
node tools/size_cards.js --check > $O/check.txt 2>&1; echo "check rc $?" >> $O/steps.txt
node tools/_size_core_check.js > $O/sizecore.txt 2>&1; echo "sizecore rc $?" >> $O/steps.txt
{ echo "DONE deform-keelcut"; cat $O/steps.txt; cat $O/keelcards.txt; for f in $O/cut_*.txt; do echo "$(basename $f): $(grep -h 'the pass from' $f | tail -1) $(grep -h '^BALANCE' $f)"; done; grep "^GATE\|FAIL" $O/check.txt $O/sizecore.txt | cut -c1-220; } > $O/summary.txt; cat $O/summary.txt
