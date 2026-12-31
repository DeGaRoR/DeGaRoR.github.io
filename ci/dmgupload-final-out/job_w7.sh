#!/bin/bash
# dmgupload-final (* A0 REDS, URGENT) on claude/ci/brutus6-final-built 5821f9cdfc (built; NOT rebuilt): from the repo root: bash <this> <abs out dir>.
OUT=$1; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "dmgupload-final HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc) start $(date -u +%FT%TZ); NO build (the branch is built)" > "$S"
cd flyDiy
sed "s/job\.gate\.timeout || 1800_000/job.gate.timeout || 10800_000/" tools/run_gates.js > tools/run_gates_long.js
cmp -s tools/run_gates.js tools/run_gates_long.js && { echo "LONG COPY UNCHANGED - stop" >> "$S"; exit 9; } || echo "LONG COPY | cmp: differs (made for the fallback; the direct runs do not use run_gates)" >> "$S"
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
metal(){ echo "   metal / roll-out / DIAG lines of $1, word for word:" >> "$S"; grep -iE "metal|crash br|wreck|twins|extra|ROLL-OUT|DIAG" "$OUT/$1.log" | cut -c1-2000 | sed 's/^/     /' >> "$S"; }
D="NODE_OPTIONS=--max-old-space-size=13000 node tools/_dmg_upload_check.js --shard=0/3"
for t in run1 run2; do
  run $t "$D"; metal $t
  if ! grep -qE "^GATE DMGUPLOAD" "$OUT/$t.log"; then echo "   $t printed no GATE line: the fallback through run_gates follows" >> "$S"; run ${t}_rg "NODE_OPTIONS=--max-old-space-size=13000 node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=DMGUPLOAD"; metal ${t}_rg; fi
done
echo "== DIAG (verdict NOT counted): 4 replacements on the working copy of tools/_dmg_upload_check.js" >> "$S"
node -e '
const fs=require("fs"),p="tools/_dmg_upload_check.js";let s=fs.readFileSync(p,"utf8");
const R=[["let twins = 0, ws = 0; const names = {};","let twins = 0, ws = 0; const names = {}, desc = {};"],
["const k = o.name || o.type; names[k] = (names[k] || 0) + 1; });","const k = o.name || o.type; names[k] = (names[k] || 0) + 1; const dk = nameOf(o) + \x27 | mat \x27 + (o.material ? (o.material.name || \x27\x27) + \x27:\x27 + o.material.type : \x27-\x27); desc[dk] = (desc[dk] || 0) + 1; });"],
["return { twins, ws, names }; };","return { twins, ws, names, desc }; };"],
["d.push(k + \x27 \x27 + (A.names[k] || 0) + \x27 -> \x27 + B.names[k]); return d; };","d.push(k + \x27 \x27 + (A.names[k] || 0) + \x27 -> \x27 + B.names[k]); if (d.length && A.desc && B.desc) for (const q in B.desc) if ((B.desc[q] || 0) > (A.desc[q] || 0)) d.push(\x27DIAG \x27 + q + \x27 \x27 + (A.desc[q] || 0) + \x27 -> \x27 + B.desc[q]); return d; };"]];
const n=R.map(([a,b])=>{const c=s.split(a).length-1;s=s.split(a).join(b);return c;});fs.writeFileSync(p,s);console.log(n.join(" "));' > "$OUT/diag_counts.txt" 2>&1
echo "   replacement counts (1 1 1 1 expected): $(cat "$OUT/diag_counts.txt")" >> "$S"; git diff -- tools/_dmg_upload_check.js > "$OUT/diag.diff"
if [ "$(cat "$OUT/diag_counts.txt")" = "1 1 1 1" ] && node --check tools/_dmg_upload_check.js 2>> "$OUT/diag_counts.txt"; then
  echo "   node --check of the patched copy: exit 0" >> "$S"; run diag "$D"; metal diag
else echo "   DIAG NOT RUN (counts or syntax: $(tail -2 "$OUT/diag_counts.txt" | tr '\n' ' '))" >> "$S"; fi
git checkout -q -- tools/_dmg_upload_check.js; git diff --quiet -- tools/_dmg_upload_check.js && echo "   the check file checked out back to HEAD (git diff empty)" >> "$S" || echo "   CHECK FILE NOT RESTORED" >> "$S"
rm -f tools/run_gates_long.js; cd ..; echo "tracked files changed after: $(git status --short --untracked-files=no | wc -l)" >> "$S"
echo "DONE dmgupload-final $(date -u +%FT%TZ)" >> "$S"
