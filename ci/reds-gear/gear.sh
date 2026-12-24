#!/bin/bash
# REDS probe (never to land): GATE DMGGEAR to its end (3 h cap) on a given tree, built here.
# Run from the repo root: OUT=ci/<id> REF=<sha> bash /tmp/gear.sh   (copy this file to /tmp first: it checks out REF)
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"
git checkout -q --detach "$REF" && echo "HEAD $(git rev-parse HEAD)" >> "$O/run.txt"
cd flyDiy && node tools/build.js > "$O/build.log" 2>&1; echo "build exit $?" >> "$O/run.txt"
node -e "const f=require('fs');const a=f.readFileSync('tools/run_gates.js','utf8');const b=a.replace('job.gate.timeout || 1800_000','10800_000');if(a===b)process.exit(9);f.writeFileSync('tools/run_gates_long.js',b)"
node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=DMGGEAR > "$O/gates.log" 2>&1; echo "DMGGEAR exit $?" >> "$O/run.txt"
grep -hE "^\s*FAIL|^GATE DMGGEAR|DMGGEAR +(PASS|FAIL)" "$O/gates.log" >> "$O/run.txt"
rm -f tools/run_gates_long.js; cd "$R"; git checkout -q -- flyDiy; git clean -qfd flyDiy
echo "END 0" >> "$O/run.txt"
