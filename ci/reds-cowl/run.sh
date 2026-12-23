#!/bin/bash
# REDS probe (never to land): the metal Cessna's cowl-deck inputs, node vs page, on master 8dec759d6 (built).
# Run from the repo root of a checkout at the probe branch: OUT=ci/<id> bash ci/reds-cowl/run.sh  (v2: + the cowl shells parent chain and world box)
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"; rm -rf /tmp/reds-cowl; cp -r ci/reds-cowl /tmp/reds-cowl
git checkout -q --detach 8dec759d69ab53a0ca2d5745bd10ef3e4429c302 && echo "HEAD $(git rev-parse HEAD)" >> "$O/run.txt"
cp /tmp/reds-cowl/cowl_node.js /tmp/reds-cowl/cowl_probe_body.js /tmp/reds-cowl/jpp_cowl.js flyDiy/tools/
(cd flyDiy && node tools/cowl_node.js metal > "$O/node.json" 2> "$O/node.err"; echo "node exit $?" >> "$O/run.txt"
 COWL_BODY=tools/cowl_probe_body.js node tools/jpp_cowl.js --only metal --jobs 1 --out /tmp/reds-cowl/jpp_out.json > "$O/page.log" 2>&1; echo "page exit $?" >> "$O/run.txt")
rm -f flyDiy/tools/cowl_node.js flyDiy/tools/cowl_probe_body.js flyDiy/tools/jpp_cowl.js; git status --short | head -5 >> "$O/run.txt"
echo "END 0" >> "$O/run.txt"
