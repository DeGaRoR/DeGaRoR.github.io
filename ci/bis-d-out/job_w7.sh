#!/bin/bash
# bis-<letter> (* A0 REDS, URGENT: the piece that turns POSETOL and DMGUPLOAD red on Brutus-6). From the repo root of a worktree at master 6758e30af5:
#   bash <this> <abs out dir> <X full sha or ''>   (X empty = master alone)
OUT=$1; X=$2; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "bis HEAD before $(git rev-parse HEAD) (master 6758e30af5); X=${X:-none}; node $(node -v); start $(date -u +%FT%TZ)" > "$S"
BUILT='^flyDiy/(index\.html|dev\.html|sw\.js|version\.json|tools/flight_core\.js|lab/|chunks/)'
if [ -n "$X" ]; then
  git -c user.name=WORKER-7 -c user.email=noreply@anthropic.com merge --no-ff --no-edit "$X" > "$OUT/merge.log" 2>&1; mrc=$?
  echo "MERGE --no-ff $X | exit $mrc" >> "$S"
  if [ $mrc != 0 ]; then
    CF=$(git diff --name-only --diff-filter=U); echo "   conflicts: $(echo $CF)" >> "$S"
    OTHER=$(echo "$CF" | grep -vE "$BUILT" | grep -v '^$')
    if [ -n "$OTHER" ]; then echo "STOPPED: a conflict outside the built files: $(echo $OTHER)" >> "$S"; git merge --abort; exit 3; fi
    for f in $CF; do git checkout --ours -- "$f" && git add -- "$f"; done
    git -c user.name=WORKER-7 -c user.email=noreply@anthropic.com commit -q --no-edit >> "$OUT/merge.log" 2>&1; echo "   built-file conflicts taken from master's side; merge committed locally (never pushed): exit $?" >> "$S"
  fi
  echo "== git log --oneline 6758e30af5..$X" >> "$S"; git log --oneline 6758e30af5..$X | cut -c1-200 >> "$S"
  echo "== git diff --stat 6758e30af5 HEAD -- flyDiy/src" >> "$S"; git diff --stat 6758e30af5 HEAD -- flyDiy/src >> "$S"
fi
echo "HEAD now $(git rev-parse HEAD)" >> "$S"
cd flyDiy; rm -rf tools/.joincache
t0=$(date +%s); node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $? | $(( $(date +%s)-t0 )) s (never committed)" >> "$S"
node -e '
const fs=require("fs");const E=[["tools/_posetol_check.js","    T.frames++;","    T.frames++; if (T.frames >= 144 && T.frames <= 146) { try { for (const n of names) { const s = FP(n).sim(), c = s.cgPos(); console.log(\x27  DIAG f\x27 + T.frames + \x27 \x27 + n + \x27 \x27 + T.phase + \x27 cg \x27 + c.map(x => x.toFixed(4)).join(\x27,\x27) + \x27 t \x27 + (s.t != null ? s.t.toFixed(4) : \x27?\x27)); } } catch (e) { console.log(\x27  DIAG err \x27 + e.message); } }"],
["tools/_dmg_upload_check.js","let twins = 0, ws = 0; const names = {};","let twins = 0, ws = 0; const names = {}, desc = {};"],
["tools/_dmg_upload_check.js","const k = o.name || o.type; names[k] = (names[k] || 0) + 1; });","const k = o.name || o.type; names[k] = (names[k] || 0) + 1; const dk = nameOf(o) + \x27 | mat \x27 + (o.material ? (o.material.name || \x27\x27) + \x27:\x27 + o.material.type : \x27-\x27) + \x27 | verts \x27 + (o.geometry && o.geometry.attributes && o.geometry.attributes.position ? o.geometry.attributes.position.count : \x27?\x27); desc[dk] = (desc[dk] || 0) + 1; });"],
["tools/_dmg_upload_check.js","return { twins, ws, names }; };","return { twins, ws, names, desc }; };"],
["tools/_dmg_upload_check.js","d.push(k + \x27 \x27 + (A.names[k] || 0) + \x27 -> \x27 + B.names[k]); return d; };","d.push(k + \x27 \x27 + (A.names[k] || 0) + \x27 -> \x27 + B.names[k]); if (d.length && A.desc && B.desc) for (const q in B.desc) if ((B.desc[q] || 0) > (A.desc[q] || 0)) d.push(\x27DIAG \x27 + q + \x27 \x27 + (A.desc[q] || 0) + \x27 -> \x27 + B.desc[q]); return d; };"]];
const n=[];for(const [p,a,b] of E){let s=fs.readFileSync(p,"utf8");const c=s.split(a).length-1;n.push(c);if(c===1)fs.writeFileSync(p,s.split(a).join(b));}console.log(n.join(" "));' > "$OUT/diag_counts.txt" 2>&1
echo "DIAG edits, counts in order (POSETOL; DMGUPLOAD x4; 1 1 1 1 1 expected): $(cat "$OUT/diag_counts.txt")" >> "$S"
[ "$(cat "$OUT/diag_counts.txt")" = "1 1 1 1 1" ] || { echo "STOPPED: a count is not 1" >> "$S"; git checkout -q -- tools/_posetol_check.js tools/_dmg_upload_check.js; exit 4; }
for f in tools/_posetol_check.js tools/_dmg_upload_check.js; do node --check $f >> "$OUT/diag_counts.txt" 2>&1 && echo "   node --check $f (edited): exit 0" >> "$S" || { echo "STOPPED: $f does not parse after the edit" >> "$S"; exit 5; }; done
git diff -- tools/_posetol_check.js tools/_dmg_upload_check.js > "$OUT/diag.diff"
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
rep(){ L="$OUT/$1.log"; echo "   $1 - every DIAG line, word for word:" >> "$S"; grep -E "DIAG" "$L" | cut -c1-2000 | sed 's/^/     /' >> "$S"
  echo "   $1 - phase / NEGATIVE CONTROL / metal / roll-out / extra lines, word for word:" >> "$S"; grep -iE "phase|NEGATIVE|metal|crash br|wreck|ROLL-OUT|extra" "$L" | grep -v DIAG | cut -c1-2000 | sed 's/^/     /' >> "$S"
  grep -qE "^GATE [A-Z]+: " "$L" || { echo "   $1 ENDED EARLY (no GATE verdict line) - the last 30 lines of its log:" >> "$S"; tail -30 "$L" | sed 's/^/     /' >> "$S"; }; }
run POSETOL "NODE_OPTIONS=--max-old-space-size=13000 node tools/_posetol_check.js"; rep POSETOL
run DMGUPLOAD0 "NODE_OPTIONS=--max-old-space-size=13000 node tools/_dmg_upload_check.js --shard=0/3"; rep DMGUPLOAD0
git checkout -q -- tools/_posetol_check.js tools/_dmg_upload_check.js; cd ..; echo "the two check files checked out back: $(git diff --quiet -- flyDiy/tools/_posetol_check.js flyDiy/tools/_dmg_upload_check.js && echo yes || echo NO)" >> "$S"
echo "DONE bis $(date -u +%FT%TZ)" >> "$S"
