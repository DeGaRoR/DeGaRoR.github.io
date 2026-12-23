#!/bin/bash
# REDS probe (never to land): GATE POD's floats def/sheet digests on this tree, as written and with the O-540-B2C5 put back
# to its pre-engrows 176 kg. Run from the repo root of a tree to measure (built here, never committed):
#   OUT=ci/<id> REF=<sha> bash /path/podfloats.sh
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"
git checkout -q --detach "$REF" || { echo "checkout failed" >> "$O/run.txt"; echo "END 9" >> "$O/run.txt"; exit 0; }
echo "HEAD $(git rev-parse HEAD)" >> "$O/run.txt"
digest() {  # $1 = label
  (cd flyDiy && node tools/build.js > "$O/build_$1.log" 2>&1; echo "build $1 exit $?" >> "$O/run.txt"
   cp tools/_pod_base.json /tmp/pod_base_keep.json
   node tools/_pod_check.js --bless > "$O/bless_$1.log" 2>&1; echo "bless $1 exit $?" >> "$O/run.txt"
   cp tools/_pod_base.json "$O/pod_base_$1.json"; cp /tmp/pod_base_keep.json tools/_pod_base.json)
}
digest asis
grep -n "o540_hartzell" -A2 flyDiy/src/core/00_registry.js | grep -oE "mass: [0-9.]+" | head -1 >> "$O/run.txt"
node -e "const f='flyDiy/src/core/00_registry.js',fs=require('fs');let s=fs.readFileSync(f,'utf8');const a=s.indexOf('o540_hartzell: {');const b=s.indexOf('mass: 168.7',a);if(a<0||b<0||b-a>400){console.log('anchor missing');process.exit(9)}s=s.slice(0,b)+'mass: 176'+s.slice(b+11);fs.writeFileSync(f,s);console.log('o540 put back to 176')" >> "$O/run.txt" 2>&1
digest o540_176
git checkout -q -- flyDiy; git clean -qfd flyDiy
node -e "
const fs=require('fs'),O=process.argv[1],B=JSON.parse(require('child_process').execSync('git show $REF:flyDiy/tools/_pod_base.json').toString());
const A=JSON.parse(fs.readFileSync(O+'/pod_base_asis.json')),P=JSON.parse(fs.readFileSync(O+'/pod_base_o540_176.json'));
for(const k of Object.keys(B)){const r=x=>x&&x[k]?x[k].def+' '+x[k].sh:'-';console.log(k.padEnd(8),'committed',r(B),'| as is',r(A),'| o540 176',r(P));}
" "$O" >> "$O/run.txt" 2>&1
echo "END 0" >> "$O/run.txt"
