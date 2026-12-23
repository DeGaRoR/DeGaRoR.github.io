#!/bin/bash
# REDS probe (never to land): COWL-FRAME proof on claude/reds-cowlframe-1 f9bb4cb18 (built here, never committed).
# 1. the cowl probe node vs page (expect page z1 = node z1, cowlDeck equal);
# 2. a fresh page capture of the metal Cessna, swapped alone into the fixture, then GATE JOINPARITY (expect check 1's metal row exact);
# 3. GATE POD on the fix (node's six builds' digests unchanged = node unaffected);
# 4. the metal fin: node's joined tail.Sv/vChord at cb7d86fa4^ and cb7d86fa4 (hotfix 80 fin-fold-1), to name it.
# Run from the repo root: OUT=ci/<id> bash /tmp/reds-cf/proof.sh   (copy ci/reds-cf AND ci/reds-cowl to /tmp first)
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"
FIX=f9bb4cb185f53f97873b351a8aa7976ccdbd0bd5
git checkout -q --detach $FIX && echo "HEAD $(git rev-parse HEAD)" >> "$O/run.txt"
cd flyDiy && node tools/build.js > "$O/build.log" 2>&1; echo "build exit $?" >> "$O/run.txt"
cp /tmp/reds-cowl/cowl_node.js /tmp/reds-cowl/cowl_probe_body.js /tmp/reds-cowl/jpp_cowl.js tools/
node tools/cowl_node.js metal > "$O/node.json" 2> "$O/node.err"; echo "cowl node exit $?" >> "$O/run.txt"
COWL_BODY=tools/cowl_probe_body.js node tools/jpp_cowl.js --only metal --jobs 1 --out /tmp/reds-cf/jpp_metal.json > "$O/page.log" 2>&1; echo "cowl page exit $?" >> "$O/run.txt"
rm -f tools/cowl_node.js tools/cowl_probe_body.js tools/jpp_cowl.js
node -e "const f=require('fs');const F='tools/fixtures/join_parity_page.json';const a=JSON.parse(f.readFileSync(F,'utf8'));const b=JSON.parse(f.readFileSync('/tmp/reds-cf/jpp_metal.json','utf8'));if(!b.builds.metal)process.exit(9);a.builds.metal=b.builds.metal;f.writeFileSync(F,JSON.stringify(a,null,1));console.log('metal row swapped, page mass '+b.builds.metal.page.mass)" >> "$O/run.txt" 2>&1
node -e "const f=require('fs');const a=f.readFileSync('tools/run_gates.js','utf8');const b=a.replace('job.gate.timeout || 1800_000','10800_000');if(a===b)process.exit(9);f.writeFileSync('tools/run_gates_long.js',b)"
node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=JOINPARITY > "$O/joinparity.log" 2>&1; echo "JOINPARITY exit $?" >> "$O/run.txt"
grep -hE "^\s*(FAIL|PASS) .*(metal|Cessna)|GATE JOINPARITY" "$O/joinparity.log" >> "$O/run.txt"
git checkout -q -- tools/fixtures/join_parity_page.json
node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=POD > "$O/pod.log" 2>&1; echo "POD exit $?" >> "$O/run.txt"
grep -hE "GATE POD" "$O/pod.log" >> "$O/run.txt"
rm -f tools/run_gates_long.js; cd "$R"; git checkout -q -- flyDiy; git clean -qfd flyDiy
for s in cb7d86fa4^ cb7d86fa4; do git checkout -q --detach $s && (cd flyDiy && node -e "process.env.FLYDIY_JOIN_NOCACHE='1';const LB=require(require('path').resolve('tools/_load_build.js'));const r=LB.loadValidated('metal');const t=r.spec.tail||{};console.log('FIN $s '+require('child_process').execSync('git rev-parse --short=9 HEAD').toString().trim()+' Sv '+t.Sv+' vChord '+t.vChord)" >> "$O/run.txt" 2>&1); git checkout -q -- flyDiy; git clean -qfd flyDiy; done
echo "END 0" >> "$O/run.txt"
