#!/bin/bash
# [CLOUD] DEFORM deform-standdiag: diag.js (the peak probe, stamped: the spawn drop / settled / a 1 m/s touchdown) on LIVE
# e1957d192a for REDS' six (DC-3, Carbon Cub, STOL Cub, Cessna STOL, Beaver, Twin Otter) + the Lazair. checkout -f, build,
# the probe - NEVER a checkout after the build
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
if [ "$0" != "/tmp/standdiag_run.sh" ]; then cp "$0" /tmp/standdiag_run.sh; cp ci_tools/deform-standdiag/diag.js /tmp/standdiag.js; exec bash /tmp/standdiag_run.sh; fi
R=$(pwd); O=$R/ci/deform-standdiag; mkdir -p $O; : > $O/out.txt
git checkout -q -f e1957d192a46e09ff299bcc73bb32e49b884e126 || { echo "checkout FAILED" > $O/out.txt; exit 1; }
echo "HEAD $(git rev-parse --short=10 HEAD)" >> $O/out.txt
rm -rf flyDiy/tools/.joincache
cd flyDiy && node tools/build.js > $O/build.txt 2>&1; echo "build rc $?" >> $O/out.txt
for f in builds/candidates/dc3_2026-10.json builds/candidates/carbon_cub_ss.json builds/candidates/stol_cub_showcase.json builds/cessna_stol_2026-12-07.json builds/player/beaver_c-iyuk_2026-12-10.json builds/player/twin_otter_v2_2026-12-24.json builds/player/lazair_2026-12-04.json; do
  [ -f $f ] || { echo "MISSING $f" >> $O/out.txt; continue; }
  timeout 600 node /tmp/standdiag.js $f >> $O/out.txt 2>&1 || echo "  rc $? on $f" >> $O/out.txt
done
cd $R; { echo "DONE deform-standdiag"; cat $O/out.txt | cut -c1-300; } > $O/summary.txt; cat $O/summary.txt
