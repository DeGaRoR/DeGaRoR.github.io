#!/bin/bash
# REDS job destto-abba-2 (A0 28 Dec, the short form): DESTTO's air:cub + store:cub alone, A B B A on ONE worker, ms per simulated second.
# A = the RC built f408d481e1 (this commit's parent), B = live built e1957d192a (a second worktree). Built commits: no build.
# Usage from this worktree's root: bash ci/destto-abba-2/run.sh "$PWD/out-destto-abba-2"
R=$(pwd); O="$1"; mkdir -p "$O"; S="$O/summary.txt"; [ -f flyDiy/tools/_destto_check.js ] || { echo "run from the repo root"; exit 2; }
git cat-file -e e1957d192a6c5e0b5da6c1c3bd51eb37ee3adeeb 2>/dev/null || git fetch -q origin e1957d192a6c5e0b5da6c1c3bd51eb37ee3adeeb 2>/dev/null || git fetch -q origin master
B=$(dirname "$R")/live-e1957d; [ -d "$B" ] || git worktree add -q --detach "$B" e1957d192a6c5e0b5da6c1c3bd51eb37ee3adeeb || { echo "FAIL no live worktree" > "$S"; exit 3; }
{ echo "RUNNING destto-abba-2"; echo "A $(git -C $R rev-parse --short=10 HEAD~1) (RC built)  B $(git -C $B rev-parse --short=10 HEAD) (live built)"; echo "nproc $(nproc) node $(node -v)"; } > "$S"
i=0; for T in A B B A; do i=$((i+1)); D=$R; [ $T = B ] && D=$B
  (cd $D/flyDiy && node -r "$R/ci/destto-abba-2/simclock.js" tools/_destto_check.js --only air:cub,store:cub) > "$O/run${i}_$T.log" 2>&1; rc=$?
  echo "run $i $T rc $rc | $(grep -E '^\s+(air|store):cub' $O/run${i}_$T.log | tr -s ' ' | tr '\n' ' ') | $(grep -E '^GATE DESTTO' $O/run${i}_$T.log | tail -1) | $(grep -E '^SIMCLOCK' $O/run${i}_$T.log)" >> "$S"; done
sed -i '1s/^RUNNING/DONE/' "$S"; cat "$S"
