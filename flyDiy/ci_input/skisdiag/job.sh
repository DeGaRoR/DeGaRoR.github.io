#!/usr/bin/env bash
# ci input skisdiag-1 (not for merging): why the floatcg merge (acdde9006e) moves the no-float ultralight (GATE SKIS).
# From flyDiy/ of this branch: bash ci_input/skisdiag/job.sh <out>      (~20 min)
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); IN=/tmp/sd_in; rm -rf "$IN"; cp -r ci_input/skisdiag "$IN"
A=acdde9006eb5ee89b3ffa429cd6f245c2a287924; B=186e652de6dbe748e4f416f056008338247e62f0
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
mk() { local n=$1 sha=$2 d=/tmp/sd_wt_$1; git worktree remove -f "$d" 2>/dev/null; git worktree add -f --detach "$d" "$sha" >/dev/null 2>&1
       [ "$(git -C "$d" rev-parse HEAD)" = "$sha" ] || { st "TREE $n not at $sha - STOP"; exit 1; }; }
run() { local n=$1; ( cd /tmp/sd_wt_$n/flyDiy && node tools/build.js > "$OUT/build_$n.txt" 2>&1; st "$n build exit $?"
        FLYDIY_JOIN_NOCACHE=1 node tools/_skis_bytes.js tools/fixtures/build_v7_ultralight_2026-09-05.json > "$OUT/bytes_$n.txt" 2>&1; st "$n bytes exit $?"
        FLYDIY_JOIN_NOCACHE=1 FLYDIY_JOIN_PROBE="$IN/probe.js" node "$IN/spec.js" "$OUT/spec_$n.json" > "$OUT/probe_$n.txt" 2>&1; st "$n spec exit $?" ); }
mk A $A; mk B $B; mk Af $A; mk Ag $A
git -C /tmp/sd_wt_Af show $B:flyDiy/tools/_cage_float.js > /tmp/sd_wt_Af/flyDiy/tools/_cage_float.js     # A with B's float layer
git -C /tmp/sd_wt_Ag show $B:flyDiy/src/viewer/garage.js > /tmp/sd_wt_Ag/flyDiy/src/viewer/garage.js     # A with B's garage.js
run A & run B & wait; run Af & run Ag & wait
node -e "
const fs=require('fs'),flat=(o,p,out)=>{if(o&&typeof o==='object'){for(const k of Object.keys(o))flat(o[k],p?p+'.'+k:k,out)}else out[p]=o;return out};
const a=flat(JSON.parse(fs.readFileSync('$OUT/spec_A.json','utf8')),'',{}),b=flat(JSON.parse(fs.readFileSync('$OUT/spec_B.json','utf8')),'',{});
const ks=new Set([...Object.keys(a),...Object.keys(b)]);let n=0;for(const k of ks){if(JSON.stringify(a[k])!==JSON.stringify(b[k])){n++;if(n<=80)console.log('  '+k+': B '+JSON.stringify(b[k])+' -> A '+JSON.stringify(a[k]))}}console.log('  '+n+' paths differ');" > "$OUT/specdiff.txt" 2>&1
{ echo "DONE skisdiag-1: A = $A (floatcg merged), B = $B (its parent); Af = A with B's _cage_float.js; Ag = A with B's garage.js"; echo; cat "$OUT/steps.txt"; echo
  echo "== _skis_bytes (no cache), base 2c3738deac86 / 388c961209c3 / d3aee65b3f44:"; for n in B A Af Ag; do echo "  $n $(tail -1 $OUT/bytes_$n.txt)"; done
  echo; echo "== the probe (PAGE.load called again after the load):"; for n in B A Af Ag; do echo "  $n $(grep '^probe' $OUT/probe_$n.txt)"; done
  echo; echo "== the ultralight's spec, B -> A:"; cat "$OUT/specdiff.txt"; echo DONE-SUM; } > "$OUT/summary.txt"
for n in A B Af Ag; do git worktree remove -f /tmp/sd_wt_$n; done; git worktree prune
