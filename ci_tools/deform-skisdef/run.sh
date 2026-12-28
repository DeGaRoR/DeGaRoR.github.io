#!/bin/bash
# [CLOUD] DEFORM deform-skisdef: GATE SKIS's v7 ultralight def on the RC 2cd9f6f185 (this ref's parent): 9a67892f120b against its base
# 2c3738deac86, the sheet and the 300 steps equal. A0 28 Dec: is the difference MOUNT-2's lump flags and nothing else - the def with those
# flags taken out gives the base's digest back? Two cores (build.js each): new = the tree as is; base = the same tree with 61_gen_frame.js
# from 2447f1459d (mount-1's parent). skisdef.js = _skis_bytes.js's def, written whole; cmp.js lists every differing leaf and digests
# the new def with the base's parts.dmg.lump put back. Also POD's twinf (the same build on floats). Node only. Restores flyDiy/.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-skisdef; G=$R/ci_tools/deform-skisdef; mkdir -p $O; : > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1)" >> $O/steps.txt
V7=tools/fixtures/build_v7_ultralight_2026-09-05.json
cd flyDiy
dump() { cp $G/skisdef.js tools/skisdef.js
  node tools/skisdef.js $V7 $O/def_$1.json >> $O/digests.txt 2>> $O/err_$1.txt; echo "  dump $1 rc $?" >> $O/steps.txt
  node tools/skisdef.js $V7 $O/deff_$1.json --floats >> $O/digests.txt 2>> $O/err_$1.txt; echo "  dump $1 floats rc $?" >> $O/steps.txt
  rm -f tools/skisdef.js; }
rm -rf tools/.joincache; node tools/build.js > $O/build_new.txt 2>&1; R1=$?; echo "build new rc $R1" >> $O/steps.txt; dump new
git -C $R show 2447f1459d:flyDiy/src/core/61_gen_frame.js > src/core/61_gen_frame.js
rm -rf tools/.joincache; node tools/build.js > $O/build_base.txt 2>&1; R2=$?; echo "build base rc $R2" >> $O/steps.txt; dump base
git -C $R checkout -q -- flyDiy
node $G/cmp.js $O/def_base.json $O/def_new.json > $O/cmp_skis.txt 2>&1
node $G/cmp.js $O/deff_base.json $O/deff_new.json > $O/cmp_floats.txt 2>&1
ST=DONE; [ $R1 = 0 ] && [ $R2 = 0 ] && [ -s $O/cmp_skis.txt ] && [ -s $O/cmp_floats.txt ] || ST=FAIL
cd $R; git checkout -q -- flyDiy
{ echo "$ST deform-skisdef"; cat $O/steps.txt; echo "== digests (base 2c3738deac86 expected on base, 9a67892f120b on new)"; cat $O/digests.txt; echo "== SKIS's v7 (base -> new)"; cat $O/cmp_skis.txt | cut -c1-3000; echo "== POD's twinf (floats)"; cat $O/cmp_floats.txt | cut -c1-3000; for f in $O/err_*.txt; do [ -s $f ] && { echo "== $(basename $f)"; head -5 $f; }; done; } > $O/summary.txt; cat $O/summary.txt; [ $ST = DONE ]
