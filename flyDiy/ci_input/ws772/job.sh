#!/bin/bash
# JOB ws772-1 (WS-772, * Planes · seaplanes): from flyDiy/ of a fresh worktree at THIS commit (master 4d5ce1961a + this folder).
# A fresh build, then survey.js: every boat and floatplane on the plane list (21 cards), the game's water start, idle, 5 s -
# yields / breaks (damage on) and each member's peak load over its strength (damageProbe). Node only, one card a process. Reads only.
# Usage: bash ci_input/ws772/job.sh <outdir>
O=${1:?outdir}; mkdir -p "$O"
node tools/build.js > "$O/build.txt" 2>&1; echo "build $?" > "$O/exit.txt"
timeout 3000 node ci_input/ws772/survey.js "$(pwd)" > "$O/survey.txt" 2>&1; echo "survey $?" >> "$O/exit.txt"
echo "ALL DONE $(date -u +%FT%TZ)" >> "$O/exit.txt"
