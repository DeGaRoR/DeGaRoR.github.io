#!/bin/bash
# REDS job destto-abba-1 (A0 28 Dec): is DESTTO slower on the RC's code or on the machine? GATE DESTTO alone, A B B A on ONE worker:
# (--jobs=3: DESTTO in its 3 shards, as Brutus-4 counted it - 4 runs in ~2 h, not ~5 h)
# A = the RC built f408d481e1 (this commit's parent), B = live built e1957d192a (a second worktree). Both are built commits: no build.
# Usage: bash ci/destto-abba-1/run.sh "$PWD/out-destto-abba-1"   (from this worktree's root)
R=$(pwd); O="$1"; mkdir -p "$O"; S="$O/summary.txt"; [ -f flyDiy/tools/run_gates.js ] || { echo "run from the repo root"; exit 2; }
git fetch -q origin e1957d192a6c5e0b5da6c1c3bd51eb37ee3adeeb 2>/dev/null || git fetch -q origin master
B=$(dirname "$R")/live-e1957d; [ -d "$B" ] || git worktree add -q --detach "$B" e1957d192a6c5e0b5da6c1c3bd51eb37ee3adeeb || { echo "FAIL no live worktree" > "$S"; exit 3; }
{ echo "RUNNING destto-abba-1"; echo "A $(git -C $R rev-parse --short=10 HEAD~1) (RC built)  B $(git -C $B rev-parse --short=10 HEAD) (live built)"; echo "nproc $(nproc) node $(node -v)"; } > "$S"
mk() { node -e "const f=require('fs');const a=f.readFileSync('tools/run_gates.js','utf8');const b=a.replace('job.gate.timeout || 1800_000','10800_000');if(a===b)process.exit(9);f.writeFileSync('tools/run_gates_long.js',b)"; }
(cd $R/flyDiy && mk) && (cd $B/flyDiy && mk) || { echo "FAIL long copy" >> "$S"; exit 4; }
i=0; for T in A B B A; do i=$((i+1)); D=$R; [ $T = B ] && D=$B
  t0=$(date +%s); (cd $D/flyDiy && node tools/run_gates_long.js --no-build --jobs=3 --verbose --only=DESTTO) > "$O/run${i}_$T.log" 2>&1; rc=$?; t1=$(date +%s)
  echo "run $i $T rc $rc wall $((t1-t0)) s | $(grep -E '^GATE DESTTO' $O/run${i}_$T.log | tail -1 | cut -c1-80) | $(grep -E '^DESTTO +(PASS|FAIL)' $O/run${i}_$T.log | head -1)" >> "$S"; done
sed -i '1s/^RUNNING/DONE/' "$S"; rm -f $R/flyDiy/tools/run_gates_long.js $B/flyDiy/tools/run_gates_long.js; cat "$S"
