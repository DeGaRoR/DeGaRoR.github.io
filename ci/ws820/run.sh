#!/usr/bin/env bash
# ws820-1 (* Engines · heat, 28 Dec 2026; WS-820): the slope sweep - every land strip on Jolene, a C172R standing 10 s then the
# pilot's departure 20 s, the master ceiling (FLYDIY_CEILGRID=0) then CEIL-GRID's, on 2a047ec6ea (CEIL-GRID 6). Node only; the
# reads are counts, the ms a rough reading (the two legs one after the other, nothing else on the worker if it can).
#   bash ci/ws820/run.sh <outdir>   -> <outdir>/summary.txt ends in DONE
OUT=${1:-$PWD/ci/ws820-out}; mkdir -p "$OUT"; S="$OUT/summary.txt"; : > "$S"
R=$PWD; echo "B $(git rev-parse HEAD^)" >> "$S"
cd flyDiy && node tools/build.js > "$OUT/build.log" 2>&1; echo "build exit $?" >> "$S"
for g in 0 1; do
  timeout 5400 node --max-old-space-size=4000 "$R/ci/ws820/sweep.js" --grid=$g > "$OUT/grid$g.jsonl" 2> "$OUT/grid$g.err"; echo "grid=$g exit $? lines $(wc -l < "$OUT/grid$g.jsonl")" >> "$S"
done
node -e '
const fs=require("fs"),o=process.argv[1],L=g=>fs.readFileSync(o+"/grid"+g+".jsonl","utf8").trim().split("\n").filter(Boolean).map(JSON.parse).filter(r=>r.id);
const A=L(0),B=new Map(L(1).map(r=>[r.id,r]));
const f=r=>r.err?"ERR "+r.err:`slope ${r.slopeStartPct}% along ${r.alongPct}% across ${r.acrossPct}% moved ${r.moved}m | `+Object.entries(r.groups).map(([k,v])=>`${k} r${v.rMed} ${v.msMed}ms`).join(" ");
A.sort((x,y)=>((y.groups&&y.groups.DEP10||{}).rMed||0)-((x.groups&&x.groups.DEP10||{}).rMed||0));
for(const a of A){const b=B.get(a.id)||{};console.log(a.id.padEnd(8)+" M: "+f(a));console.log("".padEnd(8)+" G: "+(b.id?f(b):"none")+"  hash "+(a.hash===b.hash?"SAME":"DIFF"));}
' "$OUT" >> "$S" 2>&1
echo DONE >> "$S"
