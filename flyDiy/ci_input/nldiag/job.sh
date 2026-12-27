#!/usr/bin/env bash
# ci input noseleg-diag-1 (not for merging): why GATE NOSELEG's KEPT row reads 2.22e-16 m on the Cherokee of planes-piper-2
# (piper-fl-1 AFTER, W8): for the new card and for master's card, the cowl anchor's gear in session vs its save opened again
# over 5 builds, the fuselage's likewise, and what the save writes that the card does not. Read only.
# Tree = fd8c151849 + this script. From flyDiy/: bash ci_input/nldiag/job.sh <out>
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
st "HEAD $(git rev-parse HEAD)"
node tools/build.js > "$OUT/build.txt" 2>&1; st "build exit $?"
git show d33acdc92a:flyDiy/builds/player/pa28_cherokee_2026-12-04.json > "$OUT/card_master.json"
cp builds/player/pa28_cherokee_2026-12-04.json "$OUT/card_new.json"
for c in new master; do
  timeout 3600 node --max-old-space-size=6144 ci_input/nldiag/noseleg_diag.js "$OUT/card_$c.json" > "$OUT/diag_$c.txt" 2>&1; st "diag $c exit $?"
done
{ echo "DONE noseleg-diag-1"; cat "$OUT/steps.txt"; for c in new master; do echo; echo "#### $c"; grep -E "^==|^  " "$OUT/diag_$c.txt" | cut -c1-1500; done; echo DONE-SUM; } > "$OUT/summary.txt"
