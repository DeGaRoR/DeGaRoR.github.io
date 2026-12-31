#!/bin/bash
# groundstore-1 RERUN (* A0 REDS, Airfields WS-909, for Brutus-6) on 3de0cae44e (8ea8bac674 withdrawn; cover_ring.js, app.js, _coverblocks_check.js changed): from the repo root: bash <this> <abs out dir>.
OUT=$1; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "groundstore-1 (rerun on 3de0cae44e) HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc) start $(date -u +%FT%TZ); 8ea8bac674 ancestor: $(git merge-base --is-ancestor 8ea8bac674 HEAD && echo yes || echo NO); e7faf15733 (final-3) ancestor: $(git merge-base --is-ancestor e7faf15733 HEAD && echo yes || echo NO)" > "$S"
cd flyDiy
for f in src/viewer/cover_ring.js src/viewer/render_world.js src/viewer/app.js tools/_coverblocks_check.js; do node --check $f > "$OUT/check_$(basename $f).txt" 2>&1; e=$?; echo "CHECK $f | exit $e" >> "$S"; [ $e = 0 ] || { cat "$OUT/check_$(basename $f).txt" >> "$S"; echo "STOPPED at the first syntax error" >> "$S"; exit 1; }; done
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
row15(){ echo "   row 15 of $1, every line word for word:" >> "$S"; grep -E "^\s*(ok|FAIL|INFO)?\s*15[a-z]?\b|^\s*(ok|FAIL|INFO)\s+15" "$OUT/$1.log" | cut -c1-1500 | sed 's/^/     /' >> "$S"; }
G="NODE_OPTIONS=--max-old-space-size=13000 node tools/run_gates_long.js --no-build --jobs=1 --verbose --only="
run COVERBLOCKS "${G}COVERBLOCKS"; row15 COVERBLOCKS
run COVERBLOCKS_nodrop "COVERBLOCKS_CONTROL=nodrop ${G}COVERBLOCKS"; row15 COVERBLOCKS_nodrop
echo "   the control's two lines: $(grep -E '^\s*FAIL\s+15b' "$OUT/COVERBLOCKS_nodrop.log" | head -1 | cut -c1-600) || $(grep -E '^GATE COVERBLOCKS: ' "$OUT/COVERBLOCKS_nodrop.log")" >> "$S"
for g in COMMITHYGIENE COVER COVERGROW COVERBOOT GREENGRASS GRASSSIDES LAWN ROCKMAP PACKINPUTS HANGARVIEW; do run $g "${G}$g"; done
echo "UISMOKE | SKIPPED-BROWSER: tools/test_ui_smoke.js drives a real browser page; this cloud worker runs node only (a box gate)" >> "$S"
for g in BOOT FRAMECOST; do run $g "${G}$g"; done
rm -f tools/run_gates_long.js; cd ..; echo "tracked files changed after (the build): $(git status --short --untracked-files=no | wc -l)" >> "$S"
echo "DONE groundstore-1 (3de0cae44e) $(date -u +%FT%TZ)" >> "$S"
