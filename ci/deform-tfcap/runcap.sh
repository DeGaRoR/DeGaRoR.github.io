# deform-tfcap: from /workspace/wt/tn/flyDiy (6c2cdc8f1a built). All on E = --rule=tailRootFrame=1 --rule=tailRootFrameMinL=0.2. Per plane x variant: rr.js (unsized ratios + certificate);
# tools/_size_probe.js --tol=1.02 --rounds=5 --cap=8 <flags> --mapdir=out/<V>_<plane>; sz2t.js --map <rules> (unsized + sized destroy). --capfit goes to the probe only (the map carries it).
# G = E + capfit 20; H = E + tailBoxDepth 0.2; I = E + tailBoxDepth 0.26; J = H + capfit 20. Beaver / C172: H, I, plus E for C172 (not run before on this commit).
cd /workspace/wt/tn/flyDiy; O=/workspace/wt/tm/ci/deform-tfcap/out
L=builds/candidates/ls4_2026-11.json; BV=builds/player/beaver_2026-12-04.json; CS=builds/cessna172r_2026-11-08.json; E="--rule=tailRootFrame=1 --rule=tailRootFrameMinL=0.2"
{ echo "G $L $E --capfit=20"; echo "H $L $E --rule=tailBoxDepth=0.2"; echo "I $L $E --rule=tailBoxDepth=0.26"; echo "J $L $E --rule=tailBoxDepth=0.2 --capfit=20";
  echo "H $BV $E --rule=tailBoxDepth=0.2"; echo "I $BV $E --rule=tailBoxDepth=0.26"; echo "E $CS $E"; echo "H $CS $E --rule=tailBoxDepth=0.2"; echo "I $CS $E --rule=tailBoxDepth=0.26"; } |
xargs -P ${P:-3} -L1 bash -c 'V=$0; f=$1; shift; X="$*"; R=$(echo "$X" | grep -o "\-\-rule=[^ ]*" | tr "\n" " "); n=$(basename $f .json | cut -d_ -f1); O='$O'; T=$O/${V}_$n; mkdir -p $T; s=$(date +%s)
 node --max-old-space-size=4000 /workspace/wt/tm/ci/deform-tfcap/rr.js $f $R > $T/rr.json 2> $T/rr.err; echo "exit $? wall $(( $(date +%s) - s )) s" >> $T/rr.err; s=$(date +%s)
 node --max-old-space-size=4000 tools/_size_probe.js $f --tol=1.02 --rounds=5 --cap=8 $X --mapdir=$T > $T/sz.log 2>&1; echo "exit $? wall $(( $(date +%s) - s )) s" >> $T/sz.log; s=$(date +%s)
 m=$(ls $T/map_*.json | head -1); node --max-old-space-size=4000 /workspace/wt/tm/ci/deform-tfcap/sz2t.js $f --map=$m $R > $T/d.json 2> $T/d.err; echo "exit $? wall $(( $(date +%s) - s )) s" >> $T/d.err; echo "$X" > $T/flags.txt'
echo ALLDONE > $O/ALLDONE
