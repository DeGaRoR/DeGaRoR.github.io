#!/bin/bash
# [CLOUD] DEFORM deform-mount: the Twin Otter's mount post (STANDYIELD list:128, a base red) - the wing-engine cards'
# mounts on claude/ready/deform-spawngrace-2 5297af921a (merged in Brutus-4; the order v2, v1, base - base and the twin's v1 were read 26 Dec): base / v1 (the CG locators' legs to the bay lumped like the fans) / v2 (v1 +
# the post lumped), each built from its own 61_gen_frame copy (ci_tools/deform-mount/g61_*.js laid over the file, then
# the build; no checkout at all); mprobe.js per card (the flight's fingerprint + the damage probe, stamped and raw)
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
if [ "$0" != "/tmp/mount_run.sh" ]; then cp "$0" /tmp/mount_run.sh; mkdir -p /tmp/mnt; cp ci_tools/deform-mount/*.js /tmp/mnt/; exec bash /tmp/mount_run.sh; fi
R=$(pwd); O=$R/ci/deform-mount; mkdir -p $O; : > $O/out.txt
echo "HEAD $(git rev-parse --short=10 HEAD)" >> $O/out.txt
cmp -s /tmp/mnt/g61_base.js flyDiy/src/core/61_gen_frame.js && echo "base copy = the tree's file" >> $O/out.txt || echo "BASE COPY DIFFERS" >> $O/out.txt
for v in v2 v1 base; do
  cp /tmp/mnt/g61_$v.js flyDiy/src/core/61_gen_frame.js; rm -rf flyDiy/tools/.joincache
  echo "===== $v" >> $O/out.txt
  (cd flyDiy && node tools/build.js > $O/build_$v.txt 2>&1; echo "build rc $?" >> $O/out.txt
   for f in builds/player/twin_otter_v2_2026-12-24.json builds/player/baron_2026-12-20.json builds/candidates/dc3_2026-10.json builds/player/lazair_2026-12-04.json builds/candidates/build_v7_ultralight_2026-09-05_floats.json builds/boatlab/be103.json builds/boatlab/fourBare.json; do
     [ -f $f ] || { echo "MISSING $f" >> $O/out.txt; continue; }
     timeout 600 node /tmp/mnt/mprobe.js $f >> $O/out.txt 2>&1 || echo "  rc $? on $f" >> $O/out.txt
   done
   timeout 900 node tools/_standyield_check.js --planes 128 > $O/sy128_$v.txt 2>&1; echo "  STANDYIELD 128 rc $? $(grep "^GATE" $O/sy128_$v.txt)" >> $O/out.txt; grep -iE "FAIL|yield" $O/sy128_$v.txt | cut -c1-260 | head -6 >> $O/out.txt)
done
cp /tmp/mnt/g61_base.js flyDiy/src/core/61_gen_frame.js
cd $R; { echo "DONE deform-mount"; cut -c1-330 $O/out.txt; } > $O/summary.txt; cat $O/summary.txt
