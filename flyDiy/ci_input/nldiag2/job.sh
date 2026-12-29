#!/usr/bin/env bash
# ci input noseleg-diag-2 (WS-752, not for merging; read only): where the Cherokee's cowl-anchor save swaps the last bits of
# tail.vSweep/stabH/vHeight/vChord (a two-point cycle). diag-1 plus PROBE at every build: CAGE_DATUM {zFw,yD}, the export's
# tail + fuselage.tailTop + gear.twY, CAGE_GEAR.AF z0/z1/checksum, the nose contact; and a second reopen (s1 -> sR -> sR2).
# The new card (planes-piper-2) and master's (the fixed point) side by side.
# Tree = fd8c151849 + this folder. From flyDiy/: bash ci_input/nldiag2/job.sh <out>
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
st "HEAD $(git rev-parse HEAD)"
node tools/build.js > "$OUT/build.txt" 2>&1; st "build exit $?"
git show d33acdc92a:flyDiy/builds/player/pa28_cherokee_2026-12-04.json > "$OUT/card_master.json"
cp builds/player/pa28_cherokee_2026-12-04.json "$OUT/card_new.json"
for c in new master; do
  timeout 5400 node --max-old-space-size=6144 ci_input/nldiag2/noseleg_diag2.js "$OUT/card_$c.json" > "$OUT/diag_$c.txt" 2>&1; st "diag $c exit $?"
done
{ echo "DONE noseleg-diag-2"; cat "$OUT/steps.txt"; for c in new master; do echo; echo "#### $c"; grep -E "^==|^  " "$OUT/diag_$c.txt" | cut -c1-2600; done; echo DONE-SUM; } > "$OUT/summary.txt"
