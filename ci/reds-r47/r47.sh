#!/bin/bash
# REDS (never to land): the 47 red names on master 30bc6dbc9 (built, --no-build), one share per job.
# Run from the repo root: OUT=ci/<id> GATES=A,B,C bash /tmp/r47.sh   (copy this file to /tmp first: it checks out master)
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"
git checkout -q --detach 30bc6dbc9c454b9a806e1f44de43fb22984d394e && echo "HEAD $(git rev-parse HEAD)" >> "$O/run.txt"; echo "GATES $GATES" >> "$O/run.txt"
cd flyDiy && node -e "const f=require('fs');const a=f.readFileSync('tools/run_gates.js','utf8');const b=a.replace('job.gate.timeout || 1800_000','10800_000');if(a===b)process.exit(9);f.writeFileSync('tools/run_gates_long.js',b)"
node tools/run_gates_long.js --no-build --jobs=2 --verbose --only=$GATES > "$O/gates.log" 2>&1; echo "run exit $?" >> "$O/run.txt"
grep -hE "^GATE [A-Z0-9]+:" "$O/gates.log" | sort >> "$O/run.txt"
rm -f tools/run_gates_long.js; cd "$R"; git checkout -q -- flyDiy; git clean -qfd flyDiy
echo "END 0" >> "$O/run.txt"
