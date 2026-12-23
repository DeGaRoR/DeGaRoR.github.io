# every plane_lists row with a file (skipping /private/i), tm_modes.js each, 4 at a time -> modes/<row>.out, fleet.jsonl
cd /workspace/wt/tm/flyDiy; O=../ci/deform-tailmodes; rm -f $O/fleet.jsonl
node -e "const L=require('./builds/lists/plane_lists.json');L.planes.forEach((p,i)=>{if(p.file&&!/private/i.test(p.file))console.log(i+'\t'+p.file)})" > $O/fleet_rows.txt
while IFS=$'\t' read i f; do echo "$i|$f"; done < $O/fleet_rows.txt | xargs -P 4 -I{} bash -c 'r="{}"; i=${r%%|*}; f=${r#*|}; if [ ! -f "$f" ]; then echo "MISSING $f" > '$O'/modes/$i.out; exit 0; fi; timeout 900 node --max-old-space-size=4096 '$O'/tm_modes.js "$f" --json='$O'/fleet.jsonl > '$O'/modes/$i.out 2>&1; echo "exit $?" >> '$O'/modes/$i.out'
echo ALLDONE
