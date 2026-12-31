#!/bin/bash
# plantcuts-6 (* A0 REDS) on 57521a2908: from the repo root: bash <this> <abs out dir>. Each gate ALONE, the 3 h copy, 13000 MB, --no-build --jobs=1 --verbose.
OUT=$1; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "plantcuts-6 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc) start $(date -u +%FT%TZ); e7faf15733 ancestor: $(git merge-base --is-ancestor e7faf15733 HEAD && echo yes || echo NO); 89f02bce0c (plantcuts-5) ancestor: $(git merge-base --is-ancestor 89f02bce0c HEAD && echo yes || echo NO)" > "$S"
cd flyDiy
for f in src/viewer/cover_ring.js; do node --check $f > "$OUT/check_$(basename $f).txt" 2>&1; e=$?; echo "CHECK $f | exit $e" >> "$S"; [ $e = 0 ] || { cat "$OUT/check_$(basename $f).txt" >> "$S"; echo "STOPPED at the first syntax error" >> "$S"; exit 1; }; done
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
rows(){ echo "   15d / 15e rows of $1, word for word:" >> "$S"; grep -E "^\s+(ok|FAIL|INFO)\s+15[de]" "$OUT/$1.log" | cut -c1-1500 | sed 's/^/     /' >> "$S"; }
G="NODE_OPTIONS=--max-old-space-size=13000 node tools/run_gates_long.js --no-build --jobs=1 --verbose --only="
echo "== A (the branch as it is)" >> "$S"
for g in COMMITHYGIENE COVER COVERBLOCKS COVERGROW GREENGRASS; do run $g "${G}$g"; done; rows COVER
echo "   row-10 lines of COVERBLOCKS (A), word for word:" >> "$S"; sed -n "/^\s*10\. /,/^\s*11\. /p" "$OUT/COVERBLOCKS.log" | grep -vE "^\s*11\. " | cut -c1-1500 | sed 's/^/     /' >> "$S"
mut(){ # mut <tag> <expected count> <must row> <from> <to>
  echo "== $1: in src/viewer/cover_ring.js (HEAD's copy), every '$4' -> '$5' (working tree only, nothing committed)" >> "$S"
  FROM="$4" TO="$5" node -e 'const fs=require("fs"),p="src/viewer/cover_ring.js",s=fs.readFileSync(p,"utf8"),n=s.split(process.env.FROM).length-1;fs.writeFileSync(p,s.split(process.env.FROM).join(process.env.TO));console.log(n)' > "$OUT/$1_count.txt" 2>&1
  n=$(cat "$OUT/$1_count.txt"); git diff -- src/viewer/cover_ring.js > "$OUT/$1.diff"
  echo "   $1 replacements: $n ($2 expected); git diff --stat: $(git diff --stat -- src/viewer/cover_ring.js | tail -1)" >> "$S"
  if [ "$n" = "$2" ]; then
    t0=$(date +%s); node tools/build.js > "$OUT/build_$1.log" 2>&1; echo "   BUILD ($1) | exit $? | $(( $(date +%s)-t0 )) s" >> "$S"
    run COVER_$1 "${G}COVER"; rows COVER_$1
    echo "   $1 must print 'FAIL $3' and end 'GATE COVER: FAIL': FAIL $3 rows $(grep -cE "^\s+FAIL\s+$3\b" "$OUT/COVER_$1.log"), GATE line: $(grep -E '^GATE COVER: ' "$OUT/COVER_$1.log" | tr '\n' ' ')" >> "$S"
  else echo "   $1 NOT RUN: the count is $n, not $2" >> "$S"; fi
  git checkout -q -- src/viewer/cover_ring.js; git diff --quiet -- src/viewer/cover_ring.js && echo "   $1 undone: cover_ring.js back to HEAD (git diff empty)" >> "$S" || { echo "   $1 NOT UNDONE - stop" >> "$S"; exit 8; }
}
mut M1 1 15d 'world.stripPlantBlocked(x, z, p.wide * s)' 'false && world.stripPlantBlocked(x, z, p.wide * s)'
mut M5 2 15e 'const out = kk < 1 && hsh(' 'const out = false && hsh('
mut M6 2 15e '(kk < 1 ? frac / kk : frac)' '(frac)'
mut M7 1 15e 'mKeep = kpA > 0 && hv <= kpA;' 'mKeep = kp > 0 && hv <= kp;'
mut M8 1 15e 'if (!isShrub && vary) RR(); ' ''
rm -f tools/run_gates_long.js; cd ..; echo "tracked files changed after (the build only): $(git status --short --untracked-files=no | wc -l); cover_ring.js vs HEAD: $(git diff --quiet -- flyDiy/src/viewer/cover_ring.js && echo same || echo DIFFERS)" >> "$S"
echo "DONE plantcuts-6 $(date -u +%FT%TZ)" >> "$S"
