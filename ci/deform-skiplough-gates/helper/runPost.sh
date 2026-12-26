# after B: DMGGEAR on BASE alone (skislope's 3 BASE runs were CUT at 1800 s with two trees at once; FIX finished it alone in 1076 s)
O=/workspace/wt/tm/ci/deform-skiplough-gates/out
while [ ! -f $O/BDONE ]; do sleep 60; done
( cd /workspace/wt/fc/flyDiy && node --max-old-space-size=6144 tools/run_gates.js --no-build --jobs=1 --verbose --only=DMGGEAR > $O/P_base_DMGGEAR.log 2>&1; echo "exit $?" >> $O/P_base_DMGGEAR.log )
bash /tmp/claude-0/s/656458915344/scratchpad/r6/pushSpg.sh "post: DMGGEAR base alone" > /dev/null 2>&1; echo > $O/PDONE
