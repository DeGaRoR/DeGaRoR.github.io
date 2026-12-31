#!/bin/bash
# swirlnew-9 (* A0 REDS, Engines WS-899): from the repo root: bash <this> <abs out dir>. Each gate ALONE, the 3 h copy, --no-build --jobs=1 --verbose.
OUT=$1; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "swirlnew-9 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc) start $(date -u +%FT%TZ); 0dd6041601 (swirlnew-7) ancestor: $(git merge-base --is-ancestor 0dd6041601 HEAD && echo yes || echo NO)" > "$S"
cd flyDiy
sed "s/job\.gate\.timeout || 1800_000/job.gate.timeout || 10800_000/" tools/run_gates.js > tools/run_gates_long.js
cmp -s tools/run_gates.js tools/run_gates_long.js && { echo "LONG COPY UNCHANGED - stop" >> "$S"; exit 9; } || echo "LONG COPY | cmp: differs ($(cmp tools/run_gates.js tools/run_gates_long.js | head -1)); diff: $(diff tools/run_gates.js tools/run_gates_long.js | grep '^[<>]' | tr -s ' ' | cut -c1-160 | tr '\n' '|')" >> "$S"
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
for f in src/core/30_solver.js tools/_engtorque_check.js; do node --check $f > "$OUT/check_$(basename $f).txt" 2>&1; e=$?; echo "CHECK $f | exit $e" >> "$S"; [ $e = 0 ] || { cat "$OUT/check_$(basename $f).txt" >> "$S"; echo "STOPPED at the first syntax error" >> "$S"; rm -f tools/run_gates_long.js; exit 1; }; done
t0=$(date +%s); node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $? | $(( $(date +%s)-t0 )) s" >> "$S"
G="NODE_OPTIONS=--max-old-space-size=13000 node tools/run_gates_long.js --no-build --jobs=1 --verbose --only="
run COMMITHYGIENE "${G}COMMITHYGIENE"
run ENGTORQUE "${G}ENGTORQUE"
t0=$(date +%s); NODE_OPTIONS=--max-old-space-size=13000 node tools/_engtorque_check.js --selftest > "$OUT/ENGTORQUE_selftest.log" 2>&1; e=$?; echo "ENGTORQUE --selftest | exit $e | $(( $(date +%s)-t0 )) s | $(grep -iE 'caught [0-9]+ of [0-9]+' "$OUT/ENGTORQUE_selftest.log" | tr '\n' ' ')" >> "$S"
echo "   selftest: $(grep -c "^selftest caught:" "$OUT/ENGTORQUE_selftest.log") 'selftest caught' lines, $(grep -ciE "missed|not caught|survived|escaped" "$OUT/ENGTORQUE_selftest.log") missed/not-caught lines; last: $(grep -E "^[0-9]+/[0-9]+ checks|^GATE" "$OUT/ENGTORQUE_selftest.log" | tr "\n" " ")" >> "$S"; grep -E "^selftest caught:|missed|not caught|survived|escaped" "$OUT/ENGTORQUE_selftest.log" | sed "s/^/     /" >> "$S"
for g in ENGCONFIG HEADING RPM SIMWORKER SIMWORKER-EDGES SIMWORKER-PAGE SIMWORKER-START FLIGHTREC; do run $g "${G}$g"; done
echo "UISMOKE | SKIPPED-BROWSER: tools/test_ui_smoke.js drives a real browser page; this cloud worker runs node only (a box gate)" >> "$S"
run ENGCONFIG_swirlnew "FLYDIY_SWIRL=new ${G}ENGCONFIG"
rm -f tools/run_gates_long.js; cd ..; echo "tracked files changed after (the build): $(git status --short --untracked-files=no | wc -l)" >> "$S"
echo "DONE swirlnew-9 $(date -u +%FT%TZ)" >> "$S"
