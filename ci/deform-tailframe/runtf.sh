# deform-tailframe: from /workspace/wt/tf/flyDiy (3891dbec35 built). Per plane x variant, one process per step:
#  1) tools/_size_probe.js (tracked) --tol=1.02 --rounds=5 --cap=8 [variant flags] --mapdir=out/<V> -> out/<V>/map_<card>.json, sz_<card>.jsonl
#  2) sz2t.js <build> --map=out/<V>/map_<card>.json [--rule...] -> out/<V>/d_<card>.json (genFicheDestroy + replica, unsized and sized)
#  A: none; B: --rule=tailRootFrame=1; C: --capfit=20; D: --rule=tailRootFrame=1 --capfit=20. Plus rr.js unsized A and B -> out/rr_<A|B>_<card>.json
cd /workspace/wt/tf/flyDiy; O=/workspace/wt/tm/ci/deform-tailframe/out; mkdir -p $O/A $O/B $O/C $O/D
PL="builds/candidates/ls4_2026-11.json builds/player/beaver_2026-12-04.json builds/candidates/dc3_2026-10.json builds/cessna172r_2026-11-08.json builds/candidates/pc6_drafting_2026-11-11.json builds/player/spitfire_wip_2026-12-04.json builds/cub_2026-09-20_corrected.json"
for f in $PL; do n=$(basename $f .json); echo "rr A $f"; echo "rr B $f --rule=tailRootFrame=1"; echo "sz A $f"; echo "sz B $f --rule=tailRootFrame=1"; echo "sz C $f --capfit=20"; echo "sz D $f --rule=tailRootFrame=1 --capfit=20"; done |
xargs -P ${P:-3} -L1 bash -c 'k=$0; V=$1; f=$2; shift 2; X="$*"; n=$(basename $f .json); O='$O'; s=$(date +%s)
 if [ $k = rr ]; then node --max-old-space-size=4500 /workspace/wt/tm/ci/deform-tailframe/rr.js $f $X > $O/rr_${V}_$n.json 2> $O/rr_${V}_$n.err; echo "exit $? wall $(( $(date +%s) - s )) s" >> $O/rr_${V}_$n.err; exit 0; fi
 node --max-old-space-size=4500 tools/_size_probe.js $f --tol=1.02 --rounds=5 --cap=8 $X --mapdir=$O/$V > $O/$V/sz_$n.log 2>&1; echo "exit $? wall $(( $(date +%s) - s )) s" >> $O/$V/sz_$n.log
 R=$(echo "$X" | grep -o "\-\-rule=[^ ]*"); s=$(date +%s); node --max-old-space-size=4500 /workspace/wt/tm/ci/deform-tailframe/sz2t.js $f --map=$O/$V/map_$n.json $R > $O/$V/d_$n.json 2> $O/$V/d_$n.err; echo "exit $? wall $(( $(date +%s) - s )) s" >> $O/$V/d_$n.err'
echo ALLDONE > $O/ALLDONE
