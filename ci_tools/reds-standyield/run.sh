#!/bin/bash
# reds-standyield (* A0 REDS, 26 Dec): GATE STANDYIELD (738ffb8b42) on the old live 00457e2f31 (must PASS: Deform 0 of 40) and on
# live Brutus-3 e1957d192a (must show the five taildraggers + the Twin Otter). Each tree: checkout -f, build, the gate copied in,
# its 4 shards two at a time (SY_PLANES=12,47 runs only those list numbers), the copy removed. NEVER a checkout after a build. Run from the repo root at this commit.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
if [ "$0" != "/tmp/sy_run.sh" ]; then cp "$0" /tmp/sy_run.sh; cp flyDiy/tools/_standyield_check.js /tmp/sy_gate.js; exec bash /tmp/sy_run.sh; fi
R=$(pwd); O=$R/ci/reds-standyield; mkdir -p $O; : > $O/steps.txt
for c in 00457e2f319d5690143eb84f28a4b85997a1b7a4 e1957d192a46e09ff299bcc73bb32e49b884e126; do
  n=$(echo $c | cut -c1-10)
  git checkout -q -f $c || { echo "$n checkout FAILED" >> $O/steps.txt; continue; }
  echo "$n HEAD $(git rev-parse --short=10 HEAD)" >> $O/steps.txt
  rm -rf flyDiy/tools/.joincache
  (cd flyDiy && node tools/build.js > $O/build_$n.txt 2>&1; echo "  build rc $?" >> $O/steps.txt
   cp /tmp/sy_gate.js tools/_standyield_check.js
   if [ -n "$SY_PLANES" ]; then timeout 1800 node tools/_standyield_check.js --planes $SY_PLANES > $O/g_${n}_p.txt 2>&1; else for pair in "0 1" "2 3"; do for i in $pair; do timeout 1800 node tools/_standyield_check.js --shard=$i/4 > $O/g_${n}_$i.txt 2>&1 & done; wait; done; fi
   rm -f tools/_standyield_check.js
   for i in 0 1 2 3 p; do [ -f $O/g_${n}_$i.txt ] || continue; echo "  shard $i: $(grep "^GATE" $O/g_${n}_$i.txt)" >> $O/steps.txt; grep "FAIL" $O/g_${n}_$i.txt | sed "s/^/    /" >> $O/steps.txt; done)
done
{ echo "DONE reds-standyield"; cat $O/steps.txt; } > $O/summary.txt; cat $O/summary.txt
