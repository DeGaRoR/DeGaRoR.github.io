#!/bin/bash
# JOB ws772-9 (WS-772, * Planes · seaplanes): from flyDiy/ of a fresh worktree at THIS commit (master 4d5ce1961a + ci_input/ws772/).
# A fresh build, then probe9.js: be103, the page's loop with the pilot off (B) and the page's sim stepped by hand (E), every method
# on the sim and its world wrapped: what the page calls between steps, per frame; member 591's caps per frame. Node only, reads only.
# Usage: bash ci_input/ws772/job9.sh <outdir>
O=${1:?outdir}; mkdir -p "$O"
node tools/build.js > "$O/build.txt" 2>&1; echo "build $?" > "$O/exit.txt"
timeout 3000 node ci_input/ws772/probe9.js > "$O/probe9.txt" 2>&1; echo "probe9 $?" >> "$O/exit.txt"
echo "ALL DONE $(date -u +%FT%TZ)" >> "$O/exit.txt"
