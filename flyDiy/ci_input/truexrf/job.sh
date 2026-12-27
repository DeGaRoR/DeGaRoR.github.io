#!/usr/bin/env bash
# ci input truex-rf-1 (not for merging): A0's condition (1) for T-RUEX - REAL-FIGURES' Cessna on the user's card of 26 Dec
# against the 8 Nov card, the SAME instrument both (real_check --build=<file> --ref=c172r: airframe / POH / best / game at
# MIN / TYP / MTOW), then GATE REALBAND (c172v2 now reads the new file), PLANELISTS and REALREFS on this tree.
# This tree = master 129e7b9ce3 + claude/planes-truex-1 81f00bd556. From flyDiy/: bash ci_input/truexrf/job.sh <out>
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
st "HEAD $(git rev-parse HEAD)"
node tools/build.js > "$OUT/build.txt" 2>&1; st "build exit $?"
node tools/real_check.js --build=builds/cessna172r_2026-12-26.json --ref=c172r --json="$OUT/rf_new.json" --md="$OUT/rf_new.md" > "$OUT/rf_new.txt" 2>&1 &
P1=$!
node tools/real_check.js --build=builds/cessna172r_2026-11-08.json --ref=c172r --json="$OUT/rf_old.json" --md="$OUT/rf_old.md" > "$OUT/rf_old.txt" 2>&1 &
P2=$!
wait $P1; st "real_check new exit $?"; wait $P2; st "real_check old exit $?"
node tools/run_gates.js --only=PLANELISTS,REALREFS,REALBAND --jobs=1 > "$OUT/gates.txt" 2>&1; st "gates exit $?"
# the pair, number by number (every numeric leaf of the two JSONs that differs by more than 0.5 %)
node -e '
const fs=require("fs");const a=JSON.parse(fs.readFileSync(process.argv[1]));const b=JSON.parse(fs.readFileSync(process.argv[2]));
const out=[];const walk=(x,y,p)=>{ if(typeof x==="number"&&typeof y==="number"){const d=Math.abs(x-y),r=d/Math.max(1e-9,Math.abs(x));if(d>1e-6&&r>0.005)out.push(p+": "+x+" -> "+y+" ("+(r*100).toFixed(1)+" %)");return;}
 if(x&&y&&typeof x==="object"&&typeof y==="object")for(const k of new Set([...Object.keys(x),...Object.keys(y)]))walk(x[k],y[k],p?p+"."+k:k);};
walk(a,b,"");console.log(out.length+" numbers move > 0.5 % (old -> new):");console.log(out.slice(0,200).join("\n"));' "$OUT/rf_old.json" "$OUT/rf_new.json" > "$OUT/pair.txt" 2>&1
{ echo "DONE truex-rf-1"; cat "$OUT/steps.txt"; echo; grep -E "^GATE [A-Z]+: " "$OUT/gates.txt"; grep -hE "^ *FAIL" "$OUT/gates.txt" | cut -c1-260 | head -30
  echo; echo "== the pair (old 8 Nov -> new 26 Dec)"; head -120 "$OUT/pair.txt" | cut -c1-240
  echo; echo "== real_check new (tail)"; tail -40 "$OUT/rf_new.txt" | cut -c1-240; echo; echo "== real_check old (tail)"; tail -40 "$OUT/rf_old.txt" | cut -c1-240
  echo DONE-SUM; } > "$OUT/summary.txt"
