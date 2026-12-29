#!/usr/bin/env bash
# ci input noseleg-diag-3 (WS-752, not for merging; read only): where the session-dependent tail measure comes from on the
# Cherokee of planes-piper-2 (diag-2: yD/twY/AF/nose identical, only tail.vHeight/vChord/vSweep/stabH move by an ulp, and a
# fresh cowl boot keeps what the session's switch to the cowl rewrites). The new card and master's side by side.
# Tree = fd8c151849 + this folder. From flyDiy/: bash ci_input/nldiag3/job.sh <out>
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
st "HEAD $(git rev-parse HEAD)"
node --check ci_input/nldiag3/noseleg_diag3.js > "$OUT/check.txt" 2>&1 || { st "node --check FAILED"; { echo "FAILED noseleg-diag-3: node --check"; cat "$OUT/check.txt"; } > "$OUT/summary.txt"; exit 1; }
node tools/build.js > "$OUT/build.txt" 2>&1; st "build exit $?"
git show d33acdc92a:flyDiy/builds/player/pa28_cherokee_2026-12-04.json > "$OUT/card_master.json"
cp builds/player/pa28_cherokee_2026-12-04.json "$OUT/card_new.json"
for c in new master; do
  timeout 3600 node --max-old-space-size=6144 ci_input/nldiag3/noseleg_diag3.js "$OUT/card_$c.json" > "$OUT/diag_$c.txt" 2>&1; st "diag $c exit $?"
done
{ echo "DONE noseleg-diag-3"; cat "$OUT/steps.txt"; for c in new master; do echo; echo "#### $c"; grep -E "^==|^  " "$OUT/diag_$c.txt" | cut -c1-6000; done; echo DONE-SUM; } > "$OUT/summary.txt"
