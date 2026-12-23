# deform-tfdef: from /workspace/wt/tk/flyDiy (04a9abd01e built). The 21 deform-table builds x {A = today (no rule), K = tailRootFrame=1 + tailRootFrameMinL=0.18}, one process per step:
# rr.js (unsized ratios + certificate: unconv names at round 0); tools/_size_probe.js --tol=1.02 --rounds=5 --cap=8 <rules> --mapdir=out/<V>/<card>; sz2t.js --map <rules> (destroy unsized/sized).
# Then the glider trial: /workspace/wt/gt/flyDiy (6922a4208e) LS4 A and K the same way -> out/GT_<V>/
cd /workspace/wt/tk/flyDiy; O=/workspace/wt/tm/ci/deform-tfdef/out; K="--rule=tailRootFrame=1 --rule=tailRootFrameMinL=0.18"
step='V=$0; f=$1; shift; X="$*"; n=$(basename $f .json); T=$O/$V/$n; mkdir -p $T; s=$(date +%s)
 node --max-old-space-size=4000 $D/rr.js $f $X > $T/rr.json 2> $T/rr.err; echo "exit $? wall $(( $(date +%s) - s )) s" >> $T/rr.err; s=$(date +%s)
 node --max-old-space-size=4000 tools/_size_probe.js $f --tol=1.02 --rounds=5 --cap=8 $X --mapdir=$T > $T/sz.log 2>&1; echo "exit $? wall $(( $(date +%s) - s )) s" >> $T/sz.log; s=$(date +%s)
 node --max-old-space-size=4000 $D/sz2t.js $f --map=$T/map_$n.json $X > $T/d.json 2> $T/d.err; echo "exit $? wall $(( $(date +%s) - s )) s" >> $T/d.err'
export O D=/workspace/wt/tm/ci/deform-tfdef
while read f; do echo "A $f"; echo "K $f $K"; done < $D/builds.txt | xargs -P ${P:-3} -L1 bash -c "$step"
cd /workspace/wt/gt/flyDiy; { echo "GT_A builds/candidates/ls4_2026-11.json"; echo "GT_K builds/candidates/ls4_2026-11.json $K"; } | xargs -P 2 -L1 bash -c "$step"
echo ALLDONE > $O/ALLDONE
