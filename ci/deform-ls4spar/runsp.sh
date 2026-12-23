# deform-ls4spar: sp_probe.js on side A (/workspace/wt/spA) and side B (/workspace/wt/spB, the local merge), wgSparCap 1 / 1.5 / 2 / 2.65, 4 at a time -> out/<side>_<x>.out
O=/workspace/wt/spA/ci/deform-ls4spar
for s in A B; do for x in 1 1.5 2 2.65; do echo "$s $x"; done; done | xargs -P 4 -L 1 bash -c 'cd /workspace/wt/sp$0/flyDiy && timeout 1500 node --max-old-space-size=4096 ../ci/deform-ls4spar/sp_probe.js $1 > '$O'/out/$0_$1.out 2>&1; echo "exit $?" >> '$O'/out/$0_$1.out'
echo ALLDONE
