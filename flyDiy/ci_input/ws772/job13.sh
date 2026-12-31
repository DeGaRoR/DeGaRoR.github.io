#!/bin/bash
# JOB ws772-13 (WS-772, * Planes · seaplanes, SCRATCH): survey2 v4 on Deform's AFTER tree, from flyDiy/ of a fresh worktree at
# THIS commit (claude/deform-ws772-wip 95fa59dfed + ci_input/ws772/). Node only, reads only. Per thin member of the 21 boats and
# floatplanes: the certificate's Ft / Fc, the floor Fw (leg.floorW x the weight), what the stamp took (Ft or FLOOR), the
# envelope's case, whether that case loads the member's own float, and the largest tension any ground / water case put
# through it (under Fw = the floor is the regulation's answer; a tie whose own float no case loads = the nodes missing).
# (v4 was written with no node on the box: node --check first, so a slip costs seconds, not the build.)
# Usage: bash ci_input/ws772/job13.sh <outdir>
mkdir -p "${1:?outdir}"; O=$(cd "$1" && pwd); FD=$(pwd)
echo "tree $(git rev-parse HEAD) $(date -u +%FT%TZ)" > "$O/exit.txt"
node --check ci_input/ws772/survey2.js > "$O/check.txt" 2>&1; rc=$?; echo "check $rc" >> "$O/exit.txt"
if [ $rc -eq 0 ]; then
  node tools/build.js > "$O/build.txt" 2>&1; echo "build $?" >> "$O/exit.txt"
  timeout 9000 node ci_input/ws772/survey2.js "$FD" > "$O/survey_v4.txt" 2>&1; echo "survey_v4 $?" >> "$O/exit.txt"
fi
echo "ALL DONE $(date -u +%FT%TZ)" >> "$O/exit.txt"
