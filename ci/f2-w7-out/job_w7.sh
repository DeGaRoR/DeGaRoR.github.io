#!/bin/bash
# f2-w7 (* A0 REDS, URGENT) on claude/ready/brutus6-final-2 7024da2017: from the repo root: bash <this> <abs out dir>.
OUT=$1; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "f2-w7 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc) start $(date -u +%FT%TZ)" > "$S"
cd flyDiy; rm -rf tools/.joincache
t0=$(date +%s); node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD (sources only, .joincache removed) | exit $? | $(( $(date +%s)-t0 )) s (never committed)" >> "$S"
echo "sha256sum of the built files:" >> "$S"; sha256sum index.html dev.html sw.js version.json tools/flight_core.js | sed 's/^/   /' >> "$S"
sed "s/job\.gate\.timeout || 1800_000/job.gate.timeout || 10800_000/" tools/run_gates.js > tools/run_gates_long.js
cmp -s tools/run_gates.js tools/run_gates_long.js && { echo "LONG COPY UNCHANGED - stop" >> "$S"; exit 9; } || echo "LONG COPY | cmp: differs" >> "$S"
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
run DMGUPLOAD1 "NODE_OPTIONS=--max-old-space-size=13000 node tools/_dmg_upload_check.js --shard=1/3"
echo "   DMGUPLOAD1 metal / extra / ROLL-OUT SHOT lines, word for word:" >> "$S"; grep -iE "metal|extra|ROLL-OUT" "$OUT/DMGUPLOAD1.log" | cut -c1-2000 | sed 's/^/     /' >> "$S"
grep -qE "^GATE DMGUPLOAD: " "$OUT/DMGUPLOAD1.log" || { echo "   DMGUPLOAD1 ENDED EARLY (no GATE verdict line) - the last 30 lines:" >> "$S"; tail -30 "$OUT/DMGUPLOAD1.log" | sed 's/^/     /' >> "$S"; }
run TAKEOFF "NODE_OPTIONS=--max-old-space-size=13000 node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=TAKEOFF"
rm -f tools/run_gates_long.js; cd ..; echo "tracked files changed after (the build only): $(git status --short --untracked-files=no | wc -l)" >> "$S"
echo "DONE f2-w7 $(date -u +%FT%TZ)" >> "$S"
