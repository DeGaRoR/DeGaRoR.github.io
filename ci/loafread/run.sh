#!/bin/bash
# WS-823 long-frame read (Garage·phone, 29 Dec; A0: "the 1060 through Assist, base vs weak, 30 idle seconds, phone profile, with source
# and line"). A READ, not a gate. Two trees built side by side (git worktrees of this repo): base = t28-8 4d5ce1961a, weak =
# claude/ready/garage-weakphone-1 eb8ec08db2. read.js on each: the phone garage idle 30 s, real GPU, with / without a blocker's sheet.
# Usage (repo root), under the runner's 1060 token with FLYDIY_REMOTE_CHROME set:  bash ci/loafread/run.sh OUT
# Runs ~6 min of browser (2 trees x 2 cases x ~1.5 min) plus two builds.
OUT=$(cd "$(dirname "${1:-out}")" && pwd)/$(basename "${1:-out}"); mkdir -p "$OUT"; H=$(pwd)/ci/loafread; ROOT=$(pwd)
node --check $H/read.js > "$OUT/check.txt" 2>&1; echo "CHECK | exit $?" > "$OUT/summary.txt"
echo "REMOTE | FLYDIY_REMOTE_CHROME=${FLYDIY_REMOTE_CHROME:-(unset: the local Chrome)}" >> "$OUT/summary.txt"
for t in base:4d5ce1961a weak:eb8ec08db2; do
  n=${t%%:*}; s=${t##*:}; D=$ROOT/../loafread-$n
  git worktree add -f --detach "$D" "$s" > "$OUT/wt_$n.txt" 2>&1
  ( cd "$D/flyDiy" && node tools/build.js > "$OUT/build_$n.txt" 2>&1 ); echo "BUILD | $n $s | exit $?" >> "$OUT/summary.txt"
  node --max-old-space-size=4096 $H/read.js "$D/flyDiy" "$n" "$OUT/loaf_$n.json" > "$OUT/read_$n.log" 2>&1
  echo "READ | $n | exit $? | $( [ -f "$OUT/loaf_$n.json" ] && wc -c < "$OUT/loaf_$n.json" || echo 0) bytes" >> "$OUT/summary.txt"
  node -e "
const o=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));
for(const c of o.cases||[]){ if(c.error){console.log('CASE | $n '+c.name+' | ERROR '+c.error.slice(0,200));continue;}
  console.log('CASE | $n '+c.name+' | '+JSON.stringify(c.sum));
  for(const s of (c.page.scripts||[]).slice(0,8)) console.log('  SCRIPT | $n '+c.name+' | '+s.n+'x '+s.ms+' ms (forced '+s.forced+') | '+s.at+' | '+(s.text||''));
  for(const m of (c.page.mutTop||[]).slice(0,8)) console.log('  WRITE | $n '+c.name+' | '+m[1]+'x | '+m[0]); }
" "$OUT/loaf_$n.json" >> "$OUT/summary.txt" 2>&1
  git worktree remove -f "$D" >> "$OUT/wt_$n.txt" 2>&1
done
echo DONE >> "$OUT/summary.txt"
