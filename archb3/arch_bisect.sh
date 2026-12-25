#!/bin/bash
# arch_bisect.sh (* A0 REDS, 25 Dec eve): GATE ARCHETYPES went red in Brutus-3's count (fullb3-1: Caravan-alike "the circuit
# completes - null" + "full stop inside 700 s - FINAL at 700 s"; Archaeopteryx-alike "rejected-takeoff"), PASS in Brutus-2's.
# Flies the two cards alone (_arch_check.js --only=<key>) on live, the count tree and the Brutus-3 merges between, 3 at a time.
# Usage: bash arch_bisect.sh <repo clone> <out dir>
set -u
REPO=$1; OUT=$2; mkdir -p "$OUT"; W=/tmp/archb3; mkdir -p $W
REFS="${ARCH_REFS:-00457e2f319d5690143eb84f28a4b85997a1b7a4 b6e680b924652c02ba51e8eb3eebc2f98ab0c19d 59eff5d4a3 8508ba202d 88fda5ec42 b9438a3844 61886294b2 400129cded 6365c00b11 184b46a49a 8f487b1a8e 4ca2120cbf4b71b94dc0e3b45f92245196ed9684}"
one() {
  r=$1; d=$W/$r
  git -C "$REPO" worktree add -f --detach "$d" "$r" >/dev/null 2>&1 || { echo "$r WORKTREE FAIL" > "$OUT/arch_$r.txt"; return; }
  cd "$d/flyDiy" || return
  { echo "== $r HEAD $(git rev-parse HEAD)"; node tools/build.js > "$OUT/build_$r.log" 2>&1; echo "build $?";
    for k in caravan archaeopteryx; do timeout 1500 node tools/_arch_check.js --only=$k > "$OUT/arch_${r}_$k.log" 2>&1; echo "$k rc $?";
      grep -E "^\s*(ok|FAIL)\s" "$OUT/arch_${r}_$k.log" | grep -iE "circuit completes|full stop|rejected|NaN" | sed 's/^/   /'; done; } > "$OUT/arch_$r.txt" 2>&1
}
export -f one; export REPO OUT W
printf '%s\n' $REFS | xargs -P 3 -I{} bash -c 'one {}'
{ for r in $REFS; do cat "$OUT/arch_$r.txt"; done; echo "REDS ARCHB3 DONE"; } > "$OUT/summary_${ARCH_TAG:-all}.txt"
