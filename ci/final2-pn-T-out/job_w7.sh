#!/bin/bash
# final2-pn-T (* A0 REDS): the timed readers of final-2, each gate ALONE, --jobs=1, NODE_OPTIONS=--max-old-space-size=13000, on the BUILT final-2; NO build.
# From the repo root: bash <this> <abs out dir>
OUT=$1; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "final2-pn-T HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc) start $(date -u +%FT%TZ); NO build (the built files are committed: version.json $(cat flyDiy/version.json))" > "$S"
echo "tracked files changed before: $(git status --short --untracked-files=no | wc -l)" >> "$S"
cd flyDiy
node -e "const f=require('fs');const a=f.readFileSync('tools/run_gates.js','utf8');const b=a.replace('job.gate.timeout || 1800_000','10800_000');if(a===b)process.exit(9);f.writeFileSync('tools/run_gates_long.js',b)"; echo "LONG COPY | exit $?  (the uncommitted 3 h-timer copy tools/run_gates_long.js)" >> "$S"
samp(){ # $1 = tag; samples every 2 s the RSS of every node process: the sum and the biggest one, keeps the peaks
  local pk=0 pkone=0 pkcmd=""; while [ ! -f "$OUT/.stop_$1" ]; do
    read t one cmd < <(ps -eo rss=,args= | awk '/[n]ode /{t+=$1; if($1>m){m=$1; c=$0}} END{print t+0, m+0, substr(c,1,140)}')
    [ "$t" -gt "$pk" ] && pk=$t; [ "$one" -gt "$pkone" ] && { pkone=$one; pkcmd=$cmd; }
    echo "$pk $pkone $pkcmd" > "$OUT/peak_$1.txt"; sleep 2; done; }
run(){ local tag=$1; shift; local k0; k0=$(dmesg | grep -c 'Killed process'); rm -f "$OUT/.stop_$tag"; samp $tag & local sp=$!
  echo "== $tag start $(date -u +%T): $*" >> "$S"; ( bash -c "$*" ) > "$OUT/$tag.log" 2>&1; local rc=$?
  touch "$OUT/.stop_$tag"; wait $sp; local k1; k1=$(dmesg | grep -c 'Killed process')
  read pk pkone pkcmd < "$OUT/peak_$tag.txt"
  echo "   $tag exit $rc $(date -u +%T); peak RSS of all node processes $((pk/1024)) MB, of the biggest one $((pkone/1024)) MB ($pkcmd); OOM kills during $((k1-k0))" >> "$S"
  [ $((k1-k0)) -gt 0 ] && dmesg | grep 'Killed process' | tail -$((k1-k0)) | sed 's/^/   dmesg: /' >> "$S"
  grep -hE "^GATE [A-Z0-9_-]+|^\s+FAIL|^[A-Z0-9_-]+ +(PASS|FAIL|SKIP[A-Z-]*|TIMEOUT|CUT|CRASH)\b|Killed|out of memory|exit code" "$OUT/$tag.log" | cut -c1-1000 >> "$S"; grep -hiE "[0-9.]+ ?ms\b|budget|longest|median|p95|slowest|wall|over [0-9]" "$OUT/$tag.log" | grep -vE "^\s+FAIL" | cut -c1-600 | sed "s/^/   timing: /" >> "$S"; }
for g in DERIVED PATCHWORKER TOWNSLICE DMGPAGEW GDSLICE HOUSEWORKER STRIPWORKER INSTANT NACLAG; do
  run $g "NODE_OPTIONS=--max-old-space-size=13000 node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=$g"
done
rm -f tools/run_gates_long.js; cd ..; echo "tracked files changed after: $(git status --short --untracked-files=no | wc -l)" >> "$S"
echo "DONE final2-pn-T $(date -u +%FT%TZ)" >> "$S"
