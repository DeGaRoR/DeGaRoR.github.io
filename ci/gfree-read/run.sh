#!/bin/bash
# GFREE-1 + DASH-1 round-trip read (Garage·phone, 31 Dec; A0: the return at most +0.2 s, nothing arriving after the first
# picture, the MB freed, the dash draw-down's ms). A READ, not a gate; on claude/garage-mem-both (measuring only, never merged).
# Usage (repo root), under the runner's GPU token (FLYDIY_REMOTE_CHROME=1060 for the 1060):  bash ci/gfree-read/run.sh OUT
# One build, then measure.js on ?gfx=retro: base (no switch) and both (?gfree=1&dash=half), GF_N (5) round trips each, ~12-20 min.
OUT=$(cd "$(dirname "${1:-out}")" && pwd)/$(basename "${1:-out}"); mkdir -p "$OUT"; H=$(pwd)/ci/gfree-read
S="$OUT/summary.txt"; echo "HEAD $(git rev-parse --short HEAD) REMOTE=${FLYDIY_REMOTE_CHROME:-(local)}" > "$S"
( cd flyDiy && node tools/build.js > "$OUT/build.txt" 2>&1 ); echo "BUILD | exit $?" >> "$S"
node --max-old-space-size=4096 $H/measure.js "$(pwd)/flyDiy" "$OUT" base,both > "$OUT/measure.log" 2>&1; echo "MEASURE | exit $?" >> "$S"
node -e "
const o=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));
for(const c of o.cases){ if(c.error){console.log('CASE | '+c.name+' | ERROR '+c.error.slice(0,200));continue;}
  console.log('CASE | '+c.name+' | preset '+c.preset+' | back trip median '+c.backTripMedian+' ms (done '+c.backDoneMedian+') | trips '+c.loops.map(l=>l.back&&l.back.tripMs).join(' '));
  console.log('  GFREE | '+c.name+' | '+JSON.stringify(c.gfree&&{mb:c.gfree.mb,items:c.gfree.items,ms:c.gfree.ms,tex:[c.gfree.texBefore,c.gfree.texAfter]}));
  console.log('  DASH | '+c.name+' | '+JSON.stringify(c.dashMs&&{on:c.dashMs.dash&&c.dashMs.dash.on,down:c.dashMs.downMs,halfUp:c.dashMs.halfUpMs,fullUp:c.dashMs.fullUpMs})); }
" "$OUT/gfree.json" >> "$S" 2>&1
git checkout -- flyDiy/index.html flyDiy/dev.html flyDiy/sw.js flyDiy/version.json flyDiy/tools/flight_core.js 2>/dev/null
echo DONE >> "$S"
