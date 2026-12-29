#!/bin/bash
# JOB ws772-10 (WS-772, * Planes · seaplanes): from flyDiy/ of a fresh worktree at THIS commit (master 4d5ce1961a + ci_input/ws772/).
# A fresh build, then probe10.js: be103 started at its FLOATING pose (measured: a fresh core sim settled 600 steps) against the start
# as it is (keel 1 cm over the water): the page's loop and the core (damageProbe), 300 frames each. Node only, reads only.
# Usage: bash ci_input/ws772/job9.sh <outdir>
O=${1:?outdir}; mkdir -p "$O"
node tools/build.js > "$O/build.txt" 2>&1; echo "build $?" > "$O/exit.txt"
timeout 3000 node ci_input/ws772/probe10.js > "$O/probe10.txt" 2>&1; echo "probe10 $?" >> "$O/exit.txt"
echo "ALL DONE $(date -u +%FT%TZ)" >> "$O/exit.txt"
