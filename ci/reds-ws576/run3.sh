#!/bin/bash
# REDS WS-582 probe (never to land), A0 23 Dec: (1) the spec a GARAGE birth builds - the DA62, Twin bush, C172, P-38 design specs
# through the page's load door (page_birth.js = join_parity_page.js's capture) - diffed with the game birth (gameT);
# (2) single-knob A/Bs on the game birth (ARCH_KNOB = prop | z | fuel | all) for the 6 red cards + 2 controls;
# (3) the page births flown. Master 30bc6dbc9's built files. Run from the repo root: OUT=ci/<id> bash ci/reds-ws576/run3.sh
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"; S="$R/ci/reds-ws576/specs"; cd flyDiy
echo "HEAD $(git rev-parse HEAD)" >> "$O/run.txt"
node "$R/ci/reds-ws576/page_birth.js" --specs "$S/da62_design.json,$S/twinBush_design.json,$S/c172_design.json,$S/p38_design.json" --jobs 2 --out "$O/page_birth.json" > "$O/page_birth.log" 2>&1
echo "page_birth exit $?" >> "$O/run.txt"; cat "$O/page_birth.log" >> "$O/run.txt"
node -e "const fs=require('fs');const P=JSON.parse(fs.readFileSync(process.argv[1],'utf8')).builds;for(const k in P)fs.writeFileSync(process.argv[2]+'/'+k+'_page.json',JSON.stringify(P[k].spec,null,1))" "$O/page_birth.json" "$O" 2>> "$O/run.txt"
echo "== the page birth: engines / prop / fuel" >> "$O/run.txt"
for k in da62 twinBush c172 p38; do [ -f "$O/${k}_page.json" ] || continue
  node -e "const g=require(process.argv[1]);console.log(process.argv[2].padEnd(9),'engines',JSON.stringify((g.engines||[]).map(e=>({m:e.mount,x:e.x!=null?+(+e.x).toFixed(3):null,z:e.z!=null?+(+e.z).toFixed(3):null,s:e.sense}))),'| prop',g.prop?'D'+g.prop.D:'absent','| fuel',JSON.stringify(g.fuel||null).slice(0,80))" "$O/${k}_page.json" "$k" >> "$O/run.txt" 2>&1
  { echo "######## $k  page vs gameT (the game birth the probe flew)"; node "$R/ci/reds-ws576/diff.js" "$O/${k}_page.json" "$S/${k}_gameT.json"
    echo "######## $k  page vs design"; node "$R/ci/reds-ws576/diff.js" "$O/${k}_page.json" "$S/${k}_design.json"; } >> "$O/diffs_page.txt" 2>&1
done
echo "== single-knob A/Bs (game birth of the tailed spec; 'circuit completes' and 'full stop')" >> "$O/run.txt"
for c in da62 twinBush pushPull skymaster mw5 pittsAlike p38 fourEngine; do for kn in none prop z fuel all; do
  if [ $kn = none ]; then KV=; else KV=$kn; fi
  ARCH_ALLGAME=1 ARCH_GAMETAIL=1 ARCH_KNOB=$KV node tools/_arch_check.js --only=$c > "$O/ab_${c}_${kn}.log" 2>&1
  echo "$c $kn: $(grep -hE '(ok|FAIL) +.*(circuit completes|full stop inside)' "$O/ab_${c}_${kn}.log" | sed -E 's/^ +//' | tr '\n' ' ' | cut -c1-230)" >> "$O/run.txt"
done; done
echo "== the page births flown" >> "$O/run.txt"
for c in da62 twinBush c172 p38; do
  ARCH_ALLGAME=1 ARCH_PAGE="$O/page_birth.json" node tools/_arch_check.js --only=$c > "$O/page_fly_${c}.log" 2>&1
  echo "$c page: $(grep -hE '(ok|FAIL) +.*(circuit completes|full stop inside)' "$O/page_fly_${c}.log" | sed -E 's/^ +//' | tr '\n' ' ' | cut -c1-230)" >> "$O/run.txt"
done
echo "END 0" >> "$O/run.txt"
