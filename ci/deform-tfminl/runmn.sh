# deform-tfminl: from /workspace/wt/tn/flyDiy (6c2cdc8f1a built). Per plane x variant: rr.js (unsized ratios + certificate) ; tools/_size_probe.js --tol=1.02 --rounds=5 --cap=8 <rules> --mapdir=out/<V>_<plane>;
# sz2t.js --map=<that map> <rules> (unsized + sized destroy). B = tailRootFrame=1 (reference ON THIS COMMIT); E = + tailRootFrameMinL=0.2; F = + tailRootFrameMinL=0.3.
cd /workspace/wt/tn/flyDiy; O=/workspace/wt/tm/ci/deform-tfminl/out
L=builds/candidates/ls4_2026-11.json; BV=builds/player/beaver_2026-12-04.json
{ echo "E $L --rule=tailRootFrame=1 --rule=tailRootFrameMinL=0.2"; echo "F $L --rule=tailRootFrame=1 --rule=tailRootFrameMinL=0.3"; echo "E $BV --rule=tailRootFrame=1 --rule=tailRootFrameMinL=0.2"; echo "B $L --rule=tailRootFrame=1"; echo "B $BV --rule=tailRootFrame=1"; } |
xargs -P ${P:-3} -L1 bash -c 'V=$0; f=$1; shift; X="$*"; n=$(basename $f .json | cut -d_ -f1); O='$O'; T=$O/${V}_$n; mkdir -p $T; s=$(date +%s)
 node --max-old-space-size=4000 /workspace/wt/tm/ci/deform-tfminl/rr.js $f $X > $T/rr.json 2> $T/rr.err; echo "exit $? wall $(( $(date +%s) - s )) s" >> $T/rr.err; s=$(date +%s)
 node --max-old-space-size=4000 tools/_size_probe.js $f --tol=1.02 --rounds=5 --cap=8 $X --mapdir=$T > $T/sz.log 2>&1; echo "exit $? wall $(( $(date +%s) - s )) s" >> $T/sz.log; s=$(date +%s)
 m=$(ls $T/map_*.json | head -1); node --max-old-space-size=4000 /workspace/wt/tm/ci/deform-tfminl/sz2t.js $f --map=$m $X > $T/d.json 2> $T/d.err; echo "exit $? wall $(( $(date +%s) - s )) s" >> $T/d.err'
echo ALLDONE > $O/ALLDONE
