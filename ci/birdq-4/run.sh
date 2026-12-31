#!/bin/bash
# REDS job birdq-4 (FLIGHTQ base red, 31 Dec): birdq-3 found the first bad commit, 00251b5d22 (HOTFIX 54, WS-068: the pusher
# engine mount braced to a second ring). This job flies diag.js (part 4's fly(), the roll logged every 0.5 s, sim.out at 7.5 s,
# the card's build and the engine's bearers) in three trees: dffa6a78b9 (its first parent, it flew), 00251b5d22 (rejected)
# and the Brutus-5 base (this job's parent), each in its own git worktree, every git command as git -C <root>.
# node + git only, no Chrome.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); S="$OUT/summary.txt"
R=$(git rev-parse --show-toplevel); P="$R/ci/birdq-4"
echo "birdq-4 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
[ "$(git rev-parse --is-shallow-repository)" = true ] && { git fetch -q --unshallow origin 2>>"$S"; echo "unshallowed | exit $?" >> "$S"; }
for c in dffa6a78b9 00251b5d22 $(git rev-parse --short=10 HEAD^); do
  WT="${TMPDIR:-/tmp}/birdq4-$c-$$"
  if ! git worktree add -q --detach "$WT" "$c" 2>>"$S"; then echo "== $c worktree add failed" >> "$S"; continue; fi
  if [ ! -f "$WT/flyDiy/tools/build.js" ]; then echo "== $c no flyDiy/tools/build.js" >> "$S"; git worktree remove --force "$WT"; continue; fi
  ( cd "$WT/flyDiy" && rm -rf tools/.joincache && timeout 600 node tools/build.js > "$OUT/build_$c.log" 2>&1 ); b=$?
  echo "== $c $(git log -1 --format='%ci %s' $c | cut -c1-140) | build exit $b" >> "$S"
  if [ $b -eq 0 ]; then
    ( cd "$WT/flyDiy" && timeout 900 node "$P/diag.js" . > "$OUT/diag_$c.txt" 2>&1 ); echo "  diag exit $?" >> "$S"
    grep -vE "^(PARAMS|OUT@7.5)" "$OUT/diag_$c.txt" | cut -c1-400 >> "$S"
  fi
  git worktree remove --force "$WT" 2>/dev/null
done
a="$OUT/diag_dffa6a78b9.txt"; b="$OUT/diag_00251b5d22.txt"
if [ -f "$a" ] && [ -f "$b" ]; then
  echo "== PARAMS and OUT@7.5 that differ, before (dffa6a78b9) -> after (00251b5d22)" >> "$S"
  for tag in PARAMS OUT@7.5; do
    diff <(grep "^$tag " "$a" | cut -d' ' -f2- | tr ' ' '\n') <(grep "^$tag " "$b" | cut -d' ' -f2- | tr ' ' '\n') | grep -E "^[<>]" | head -80 | sed "s/^/  $tag /" >> "$S"
  done
fi
echo "DONE birdq-4" >> "$S"
