#!/usr/bin/env bash
# ci input noseanchor-2 (after noseleg-p1: mountKind not enumerable, NOSELEG declared to JOINPARITY) (not for merging): the nose leg's anchor row (claude/planes-noseanchor-1).
# From flyDiy/ of THIS branch: bash ci_input/noseanchor/job.sh <out>      (~3-4 h on 4 cores; trees in git worktrees)
#  (1) xtree, the gear's signature per card (27 nose-wheel cards): gate tree (COWL-FRAME, a9410bcc0) as is, noseleg-1
#      (d1b1d0234) as is, noseanchor as is and with s2Anchor 1. PROOF: noseanchor as is = noseleg-1 on every card (the
#      absent row changes nothing); noseanchor on the cowl = the gate tree on every card (the cowl's choice IS 23 Dec's gear)
#  (2) gates on noseanchor (NOSELEG + the keys and the legs), and on noseleg-1 the ones not run there yet (the base column)
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
NA=02d9334d9f0eea902cc5353b957df58dbebbdca2; FIX=d1b1d023449fed35a2f058e7794ad3df43c53deb; GATE=a9410bcc04208021e5d9afa1729c089bd654f63a
IN=/tmp/na_in; rm -rf "$IN"; cp -r ci_input/noseanchor "$IN"
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
mk() { local n=$1 sha=$2 d=/tmp/na_wt_$1; git worktree remove -f "$d" 2>/dev/null; git worktree add -f --detach "$d" "$sha" >/dev/null 2>&1
       local h; h=$(git -C "$d" rev-parse HEAD); [ "$h" = "$sha" ] || { st "TREE $n HEAD $h != $sha - STOP"; exit 1; }
       ( cd "$d/flyDiy" && node tools/build.js > "$OUT/build_$n.txt" 2>&1 ); st "tree $n $sha build exit $?"; }
xt() { local n=$1 lab=$2 an=$3; ( cd /tmp/na_wt_$n/flyDiy && node --max-old-space-size=6144 "$IN/xtree.js" "$lab" $an > "$OUT/xtree_$lab.txt" 2>&1 ); st "xtree $lab exit $?"; }
mk gate $GATE; mk fix $FIX; mk na $NA
xt gate gate & xt fix fix & xt na na_cowl 1 & wait
xt na na_as_is &
( cd /tmp/na_wt_fix/flyDiy && node tools/run_gates.js --only=NOSELEG,ANGLEDLEG,JOINPARITY,GEAR,PROPCLEAR,SKIS,STOL,PARKED,FLEET,COMMITHYGIENE --jobs=1 > "$OUT/gates_fix.txt" 2>&1; st "gates fix exit $?" ) &
wait
( cd /tmp/na_wt_na/flyDiy && node tools/run_gates.js --only=NOSELEG,SKIS,ANGLEDLEG,STOL,PARKED,FLEET,GEAR,CLIP,JOINPARITY,PROPCLEAR,COMMITHYGIENE --jobs=2 > "$OUT/gates_na.txt" 2>&1; st "gates na exit $?" )
# the comparison
cmpx() { local a=$1 b=$2; join -j1 <(grep '^SIG ' "$OUT/xtree_$a.txt" | awk '{print $2, $3}' | sort) <(grep '^SIG ' "$OUT/xtree_$b.txt" | awk '{print $2, $3}' | sort) |
         awk -v A="$a" -v B="$b" '{ if ($2 == $3) s++; else { d++; print "  DIFF list:" $1 " (" A " " $2 " / " B " " $3 ")" } } END { print "  " A " vs " B ": " s+0 " same, " d+0 " differ" }';
         echo "  cards: $a $(grep -c '^SIG ' "$OUT/xtree_$a.txt"), $b $(grep -c '^SIG ' "$OUT/xtree_$b.txt"); errors: $(grep -hc '^ERROR\|^NOGEAR' "$OUT/xtree_$a.txt" "$OUT/xtree_$b.txt" | paste -sd+)"; }
{ echo "DONE noseanchor-2 on $NA (noseanchor) | $FIX (noseleg-1) | $GATE (gate tree, COWL-FRAME)"; echo; cat "$OUT/steps.txt"; echo
  echo "== (1) the absent row changes nothing: noseanchor as is = noseleg-1"; cmpx na_as_is fix
  echo "== (1) the cowl's choice IS 23 Dec's gear: noseanchor with s2Anchor 1 = the gate tree"; cmpx na_cowl gate
  echo "== (1) which cards the choice changes: noseanchor on the cowl vs as is"; cmpx na_cowl na_as_is
  echo; echo "== (2) gates, noseanchor:"; grep -E "^GATE [A-Z]+: " "$OUT/gates_na.txt"; echo "== (2) gates, noseleg-1 (base):"; grep -E "^GATE [A-Z]+: " "$OUT/gates_fix.txt"
  echo; echo "== NOSELEG rows (noseanchor):"; sed -n '/=== NOSELEG ===/,/GATE NOSELEG/p' "$OUT/gates_na.txt" | grep -E "ok |FAIL|GATE"
  echo; echo "== xtree lines, noseanchor on the cowl:"; grep -E '^(SIG|ERROR|NOGEAR) ' "$OUT/xtree_na_cowl.txt" | cut -c1-260
  echo; echo "== every FAIL line, noseanchor then noseleg-1:"; grep -hE "^ *FAIL" "$OUT/gates_na.txt" | cut -c1-260 | head -30; echo "--"; grep -hE "^ *FAIL" "$OUT/gates_fix.txt" | cut -c1-260 | head -30
  echo DONE-SUM; } > "$OUT/summary.txt"
for n in gate fix na; do git worktree remove -f /tmp/na_wt_$n; done; git worktree prune
