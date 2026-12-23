cd /workspace/wt/bump/flyDiy; O=../ci/deform-bumpcase
printf '%s\n' builds/candidates/pc6_drafting_2026-11-11.json builds/candidates/ls4_2026-11.json builds/player/lazair_2026-12-04.json builds/archaeopteryx_2026-11-10.json builds/candidates/dc3_2026-10.json builds/player/pa28_cherokee_2026-12-04.json builds/cessna172r_2026-11-08.json builds/cub_2026-09-20_corrected.json | xargs -P 4 -I{} sh -c 'timeout 1500 node '$O'/bump_gov.js {} 2>&1 | tail -3' > $O/bump_gov.out
echo ALLDONE >> $O/bump_gov.out
