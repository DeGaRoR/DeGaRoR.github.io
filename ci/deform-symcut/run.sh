#!/bin/bash
W=/tmp/claude-0/s/508612108181/scratchpad; S=$W/sym
st() { echo "$1 start $(date -u +%FT%TZ)" >> $S/times.txt; }
en() { echo "$1 end $(date -u +%FT%TZ) exit $2" >> $S/times.txt; }
cd $W/sym_T && mkdir -p ci/deform-symcut/out
st 1a; node flyDiy/tools/build.js > ci/deform-symcut/build_T.log 2>&1; en 1a $?
st 1b; node flyDiy/tools/_size_core_check.js > ci/deform-symcut/out/sizecore.txt 2>&1; en 1b $?
st 2a; node flyDiy/tools/size_cards.js --cut=builds/candidates/ls4_2026-11.json --out=ci/deform-symcut/out/sizing_ls4_sym.json > $S/cut_ls4.log 2>&1; en 2a $?
st 2b; node flyDiy/tools/size_cards.js --cut=builds/archaeopteryx_2026-11-10.json --out=ci/deform-symcut/out/sizing_archae_sym.json > $S/cut_archae.log 2>&1; en 2b $?
cd $W/sym_W && mkdir -p ci/deform-symcut/out
st 3a; node flyDiy/tools/build.js > ci/deform-symcut/build_W.log 2>&1; en 3a $?
st 3b; node flyDiy/tools/_size_core_check.js > ci/deform-symcut/out/sizecore_wip.txt 2>&1; en 3b $?
echo done > $S/done.txt
