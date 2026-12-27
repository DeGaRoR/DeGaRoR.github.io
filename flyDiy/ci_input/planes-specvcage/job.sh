#!/bin/bash
# JOB planes-specvcage-1: run from flyDiy/ of a fresh detached master worktree, after node tools/build.js. Usage: bash ci_input/planes-specvcage/job.sh <outdir>
O=${1:?outdir}; mkdir -p "$O"; H=ci_input/planes-specvcage
PART="$O/part.jsonl" timeout 3000 node $H/specvcage.js $(cat $H/cards.txt) > "$O/specvcage_out.json" 2> "$O/specvcage_err.log"; echo "exit $?" > "$O/exit.txt"
node -e "const r=JSON.parse(require('fs').readFileSync(process.argv[1]));const L=[];for(const[f,v]of Object.entries(r)){if(v.err){L.push('ERR '+f+' '+v.err);continue;}L.push(String(v.n).padStart(4)+'  '+f);for(const[p,a,b]of v.d.slice(0,60))L.push('        '+p+': saved '+JSON.stringify(a)+' -> loaded '+JSON.stringify(b));if(v.d.length>60)L.push('        ... '+(v.d.length-60)+' more');}console.log(L.join('\n'))" "$O/specvcage_out.json" > "$O/table.txt"
