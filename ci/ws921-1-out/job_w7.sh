#!/bin/bash
# ws921-1 (* A0 REDS, WS-921) on 23a105e10c: from the repo root: bash <this> <abs out dir>. Each gate ALONE, the 3 h copy, 13000 MB, --no-build --jobs=1 --verbose.
OUT=$1; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "ws921-1 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc) start $(date -u +%FT%TZ); master 6758e30af5 ancestor: $(git merge-base --is-ancestor 6758e30af5 HEAD && echo yes || echo NO), commits on it: $(git rev-list --count 6758e30af5..HEAD)" > "$S"
cd flyDiy
for f in src/viewer/render_premises.js tools/_patchfar_check.js; do node --check $f > "$OUT/check_$(basename $f).txt" 2>&1; e=$?; echo "CHECK $f | exit $e" >> "$S"; [ $e = 0 ] || { cat "$OUT/check_$(basename $f).txt" >> "$S"; echo "STOPPED at the first syntax error" >> "$S"; exit 1; }; done
t0=$(date +%s); node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $? | $(( $(date +%s)-t0 )) s (never committed)" >> "$S"
sed "s/job\.gate\.timeout || 1800_000/job.gate.timeout || 10800_000/" tools/run_gates.js > tools/run_gates_long.js
cmp -s tools/run_gates.js tools/run_gates_long.js && { echo "LONG COPY UNCHANGED - stop" >> "$S"; exit 9; } || echo "LONG COPY | cmp: differs ($(cmp tools/run_gates.js tools/run_gates_long.js | head -1))" >> "$S"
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
  grep -hE "^GATE [A-Z0-9_-]+|^\s+FAIL|^[A-Z0-9_-]+ +(PASS|FAIL|SKIP[A-Z-]*|TIMEOUT|CUT|CRASH)\b|Killed|out of memory|exit code" "$OUT/$tag.log" | cut -c1-1000 >> "$S"; grep -hiE "[0-9.]+ ?ms\b|budget|longest|median|p95|slowest|wall|over [0-9]" "$OUT/$tag.log" | grep -vE "^\s+FAIL" | cut -c1-600 | sed "s/^/   timing: /" >> "$S"
  grep -hE "^\s*INFO" "$OUT/$tag.log" | cut -c1-1000 | sed "s/^/   info: /" >> "$S"; }
rowsPF(){ echo "   PATCHFAR's full row list ($1), word for word:" >> "$S"; grep -E "^\s*[0-9]+[a-z]?\. |^\s+(ok|FAIL|INFO)\s" "$OUT/$1.log" | cut -c1-1500 | sed 's/^/     /' >> "$S"; }
G="NODE_OPTIONS=--max-old-space-size=13000 node tools/run_gates_long.js --no-build --jobs=1 --verbose --only="
echo "== A (the branch as it is)" >> "$S"
for g in PATCHFAR COMMITHYGIENE TERRAINMATCH CONTACT LOOKS BOOT UISMOKE FRAMECOST PATCHWORKER PREMISES ROADLOD SMALLFAR COMPSTEPS; do run $g "${G}$g"; done; rowsPF PATCHFAR
M=src/viewer/render_premises.js; FROM='(freezeTick % 10 === 5 || FAR.pend)) farTick('; TO='(freezeTick % 10 === 5)) farTick('
echo "== M1: in $M (HEAD's copy), every '$FROM' -> '$TO' (working tree only, nothing committed)" >> "$S"
FROM="$FROM" TO="$TO" P="$M" node -e 'const fs=require("fs"),p=process.env.P,s=fs.readFileSync(p,"utf8"),n=s.split(process.env.FROM).length-1;fs.writeFileSync(p,s.split(process.env.FROM).join(process.env.TO));console.log(n)' > "$OUT/M1_count.txt" 2>&1
n=$(cat "$OUT/M1_count.txt"); git diff -- $M > "$OUT/M1.diff"; echo "   M1 replacements: $n (1 expected); git diff --stat: $(git diff --stat -- $M | tail -1)" >> "$S"
if [ "$n" = 1 ]; then
  t0=$(date +%s); node tools/build.js > "$OUT/build_M1.log" 2>&1; echo "   BUILD (M1) | exit $? | $(( $(date +%s)-t0 )) s" >> "$S"
  run PATCHFAR_M1 "${G}PATCHFAR"; rowsPF PATCHFAR_M1
  echo "   M1 must FAIL row 3 and end 'GATE PATCHFAR: FAIL': FAIL rows of row 3: $(grep -cE '^\s+FAIL\s+3([a-z]|\b)' "$OUT/PATCHFAR_M1.log"), GATE line: $(grep -E '^GATE PATCHFAR: ' "$OUT/PATCHFAR_M1.log" | tr '\n' ' ')" >> "$S"
else echo "   M1 NOT RUN: the count is $n, not 1" >> "$S"; fi
git checkout -q -- $M; git diff --quiet -- $M && echo "   M1 undone: $M back to HEAD (git diff empty)" >> "$S" || { echo "   M1 NOT UNDONE - stop" >> "$S"; exit 8; }
rm -f tools/run_gates_long.js; cd ..; echo "tracked files changed after (the build only): $(git status --short --untracked-files=no | wc -l); render_premises.js vs HEAD: $(git diff --quiet -- flyDiy/src/viewer/render_premises.js && echo same || echo DIFFERS)" >> "$S"
echo "DONE ws921-1 $(date -u +%FT%TZ)" >> "$S"
