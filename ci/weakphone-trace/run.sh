#!/bin/bash
# WS-823 (Garage·phone, 29 Dec; A0: "the share per cause - blur, instruments, idle timers, drawing - and what the drawing could leave out").
# A READ, not a gate. The phone garage's idle 30 s (Chromium, software GL, phone metrics, CPU x6), with a blocker's cosmetic sheet, on FOUR
# trees built side by side (git worktrees of this repo): base = t28-8 4d5ce1961a, hud = hudquiet-1 4af6a60e68, idle = idletimers-1
# 89e52cd02c, weak = garage-weakphone-1 46e6252eb9 (all three + pblur). Shares: blur = weak(pblur=1) - weak(pblur=0); instruments = base -
# hud; idle timers = base - idle; what weak still spends with pblur=0 = drawing + the rest. Plus weak's draw list (draws.json).
# Usage (repo root): bash ci/weakphone-trace/run.sh OUT
OUT=$(cd "$(dirname "${1:-out}")" && pwd)/$(basename "${1:-out}"); mkdir -p "$OUT"; H=$(pwd)/ci/weakphone-trace; ROOT=$(pwd)
node --check $H/trace.js > "$OUT/check.txt" 2>&1; echo "CHECK | exit $?" > "$OUT/summary.txt"
for t in base:4d5ce1961a hud:4af6a60e68 idle:89e52cd02c weak:46e6252eb9; do
  n=${t%%:*}; s=${t##*:}; D=$ROOT/../wpt-$n
  git worktree add -f --detach "$D" "$s" > "$OUT/wt_$n.txt" 2>&1
  ( cd "$D/flyDiy" && node tools/build.js > "$OUT/build_$n.txt" 2>&1 ); echo "BUILD | $n $s | exit $?" >> "$OUT/summary.txt"
  node --max-old-space-size=4096 $H/trace.js "$D/flyDiy" "$n" > "$OUT/trace_$n.json" 2> "$OUT/trace_$n.err"
  echo "TRACE | $n | exit $? | $(wc -c < "$OUT/trace_$n.json") bytes" >> "$OUT/summary.txt"
  node -e "const o=require(process.argv[1]);for(const c of o.cases||[])console.log('CASE | $n '+c.name+' | '+JSON.stringify(c.sum||c.error))" "$OUT/trace_$n.json" >> "$OUT/summary.txt" 2>&1
  git worktree remove -f "$D" >> "$OUT/wt_$n.txt" 2>&1
done
node -e "
const R=n=>{try{return require(process.argv[1]+'/trace_'+n+'.json')}catch(e){return {cases:[]}}}, c=(n,k)=>{const x=(R(n).cases||[]).find(c=>c.name===k);return x&&x.sum?x.sum.taskMs:null};
const base=c('base','block'),hud=c('hud','block'),idle=c('idle','block'),wb=c('weak','block+blur'),w0=c('weak','block');
const d=(a,b)=>a==null||b==null?null:a-b;
console.log('SHARES | main-thread ms per 30 s idle, blocker in: base '+base+' | blur '+d(wb,w0)+' | instruments '+d(base,hud)+' | idle timers '+d(base,idle)+' | weak with all cures '+w0+' (drawing + the rest)');
" "$OUT" >> "$OUT/summary.txt" 2>&1
echo DONE >> "$OUT/summary.txt"
