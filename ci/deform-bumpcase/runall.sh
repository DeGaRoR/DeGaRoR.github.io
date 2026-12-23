cd /workspace/wt/bump/flyDiy; O=../ci/deform-bumpcase
while read f w; do n=$(basename $f .json); echo "== $f $w $(date -u +%T)" ; t0=$(date +%s); timeout 1500 node $O/bump_chk.js $f $w > $O/bump_$n.out 2>&1; echo "exit $? wall $(( $(date +%s)-t0 )) s" >> $O/bump_$n.out; tail -3 $O/bump_$n.out; done <<'L'
builds/candidates/ls4_2026-11.json 477
builds/cub_2026-09-20_corrected.json
builds/cessna172r_2026-11-08.json
builds/archaeopteryx_2026-11-10.json
builds/candidates/pc6_drafting_2026-11-11.json
builds/candidates/dc3_2026-10.json
builds/player/pa28_cherokee_2026-12-04.json
builds/player/lazair_2026-12-04.json
L
echo ALLDONE
