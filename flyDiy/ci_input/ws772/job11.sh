#!/bin/bash
# JOB ws772-11 (WS-772, * Planes · seaplanes): from flyDiy/ of a fresh worktree at THIS commit (master 4d5ce1961a + ci_input/ws772/).
# A fresh build, then survey2.js: every boat and floatplane on the plane list (21 cards), the certificate stamped as the game does
# (genCertAttach as the bench worker), the game's water start idle and with the controls through their travel, 5 s each -
# yields, breaks, and the certificate's paper-thin members (stamped under 10 % of their physics). Node only, one card a process.
# Usage: bash ci_input/ws772/job11.sh <outdir>
O=${1:?outdir}; mkdir -p "$O"
node tools/build.js > "$O/build.txt" 2>&1; echo "build $?" > "$O/exit.txt"
timeout 7000 node ci_input/ws772/survey2.js "$(pwd)" > "$O/survey2.txt" 2>&1; echo "survey2 $?" >> "$O/exit.txt"
echo "ALL DONE $(date -u +%FT%TZ)" >> "$O/exit.txt"
