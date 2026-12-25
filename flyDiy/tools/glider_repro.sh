#!/bin/bash
# GLIDERS (WS-524) repro: node only (PLANES="ls4" or "archae" for a half). Every launch of the two gliders to the Glider Field (w23); logs to $OUT (default _glider_out)
cd "$(dirname "$0")/.." || exit 1
O=${OUT:-_glider_out}; mkdir -p $O
echo "START $(date +%H:%M:%S) $(git log --oneline -1 | cut -c1-10)"
case " ${PLANES:-ls4 archae} " in *" archae "*) timeout 1500 node tools/pilot_trace.js builds/archaeopteryx_2026-11-10.json --world jolene --from w23 --to w23 > $O/archae_self.log 2>&1; echo "archae self rc=$?"; tail -8 $O/archae_self.log | cut -c1-400;; esac
for p in ${PLANES:-ls4 archae}; do for m in cartow winch push; do
  timeout 1500 node tools/glider_probe.js $p $m w23 > $O/${p}_$m.log 2>&1; echo "== $p $m rc=$?"; grep -E "^PLANE|^TOW|^WINCH|^REST|LIFT|RELEASED|BREAK|CRASH|STILL|SIM BAD|^END|Error" $O/${p}_$m.log | head -16 | cut -c1-420
done; done
echo "REPRO-END $(date +%H:%M:%S)"
