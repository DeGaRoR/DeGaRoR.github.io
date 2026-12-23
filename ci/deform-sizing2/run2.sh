# deform-sizing2: sz2.js per build (one process each, 3 at a time): pass A = the loop (map saved) on the side's core; pass B = the same map on the k-unchanged core copy
cd /workspace/wt/sz/flyDiy; O=/workspace/wt/tm/ci/deform-sizing2/out; Z=/workspace/wt/tm/ci/deform-sizing2/sz2.js
L="player/pa28_cherokee_2026-12-04 player/spitfire_wip_2026-12-04 candidates/dc3_2026-10 candidates/camel_2026-10 archaeopteryx_2026-11-10 player/lazair_2026-12-04 player/chinook_stol_2026-12-04"
for b in $L; do echo $b; done | xargs -P 3 -I{} bash -c 'b={}; n=$(basename $b); node --max-old-space-size=4000 '$Z' builds/$b.json --mapout='$O'/map_$n.json > '$O'/$n.json 2> '$O'/$n.err; echo "exit $?" >> '$O'/$n.err'
for b in $L cub_2026-09-20_corrected; do echo $b; done | xargs -P 3 -I{} bash -c 'b={}; n=$(basename $b); [ -s '$O'/map_$n.json ] || n=cub; node --max-old-space-size=4000 '$Z' builds/$b.json --core=tools/flight_core_k1.js --map='$O'/map_$n.json > '$O'/k1_$n.json 2> '$O'/k1_$n.err; echo "exit $?" >> '$O'/k1_$n.err'
echo ALLDONE
