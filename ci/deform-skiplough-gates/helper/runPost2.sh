# after runPost: DERIVED on BASE alone (skislope's BASE shards were OOM-killed with two trees at once; FIX passes every shard alone)
O=/workspace/wt/tm/ci/deform-skiplough-gates/out
while [ ! -f $O/PDONE ]; do sleep 60; done
( cd /workspace/wt/fc/flyDiy && node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --verbose --only=DERIVED > $O/P_base_DERIVED.log 2>&1; echo "exit $?" >> $O/P_base_DERIVED.log )
bash /tmp/claude-0/s/656458915344/scratchpad/r6/pushSpg.sh "post: DERIVED base alone" > /dev/null 2>&1; echo > $O/P2DONE
