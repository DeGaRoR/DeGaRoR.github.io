#!/usr/bin/env bash
# ci input truex-g1 (not for merging): T-RUEX (the listed Cessna 172, n 50 -> the user's card of 26 Dec) - EVERY CARD GATE
# (A0's rule, 7 Dec: every gate that reads the roster + A0's named set; gates.txt, from master's run_gates.js), card | master.
# This tree = master 129e7b9ce3 + claude/planes-truex-1 (970ac5069b). The master column builds 129e7b9ce3 in a worktree.
# From flyDiy/ of THIS branch: bash ci_input/truexg/job.sh <out> [k n]   (part k of n: gates.txt round-robin, to split)
OUT=${1:?out}; K=${2:-1}; N=${3:-1}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
MASTER=$(git rev-parse 129e7b9ce3)
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
LIST=$(awk -v k="$K" -v n="$N" '((NR-1) % n) == (k-1)' ci_input/truexg/gates.txt | paste -sd, -)
st "HEAD $(git rev-parse HEAD), part $K of $N: $LIST"
node tools/build.js > "$OUT/build_card.txt" 2>&1; st "build card exit $?"
D=/tmp/tg_wt_master; git worktree remove -f "$D" 2>/dev/null; git worktree add -f --detach "$D" "$MASTER" >/dev/null 2>&1
[ "$(git -C "$D" rev-parse HEAD)" = "$MASTER" ] || { st "MASTER TREE WRONG - STOP"; exit 1; }
( cd "$D/flyDiy" && node tools/build.js > "$OUT/build_master.txt" 2>&1 ); st "build master exit $?"
node tools/run_gates.js --only="$LIST" --jobs=2 > "$OUT/gates_card.txt" 2>&1; st "gates card exit $?"
( cd "$D/flyDiy" && node tools/run_gates.js --only="$LIST" --jobs=2 > "$OUT/gates_master.txt" 2>&1 ); st "gates master exit $?"
{ echo "DONE truex-g1 part $K of $N (card = master + planes-truex-1 | master $MASTER)"; cat "$OUT/steps.txt"; echo
  echo "== gate | card | master"
  for g in $(echo "$LIST" | tr , ' '); do c=$(grep -E "^GATE $g: " "$OUT/gates_card.txt" | head -1 | sed "s/^GATE $g: //" | cut -c1-40); m=$(grep -E "^GATE $g: " "$OUT/gates_master.txt" | head -1 | sed "s/^GATE $g: //" | cut -c1-40); echo "$g | ${c:--} | ${m:--}"; done
  echo; echo "== FAIL lines on the card only (not on master):"
  comm -23 <(grep -hE "^ *FAIL" "$OUT/gates_card.txt" | sed 's/  */ /g' | sort -u) <(grep -hE "^ *FAIL" "$OUT/gates_master.txt" | sed 's/  */ /g' | sort -u) | cut -c1-260 | head -60
  echo DONE-SUM; } > "$OUT/summary.txt"
git worktree remove -f "$D"; git worktree prune
