#!/bin/bash
# JOB ws772-4 (WS-772, * Planes · seaplanes): from flyDiy/ of a fresh worktree at THIS commit (master 4d5ce1961a + ci_input/ws772/).
# A fresh build, then pageprobe.js: be103, one node page (_page_node.js, a virtual clock, no Chrome) up to the
# water start's roll-out, then fresh sims from the page's and the node's defs and worlds, the obstacles within 25 m, runs with obstacles (and trees) off, the page's sim against a fresh one field by field, the page's sim stepped directly, the page's own 40 frames. Reads only.
# Usage: bash ci_input/ws772/job2.sh <outdir>
O=${1:?outdir}; mkdir -p "$O"
node tools/build.js > "$O/build.txt" 2>&1; echo "build $?" > "$O/exit.txt"
timeout 3000 node ci_input/ws772/pageprobe.js > "$O/probe.txt" 2>&1; echo "probe $?" >> "$O/exit.txt"
echo "ALL DONE $(date -u +%FT%TZ)" >> "$O/exit.txt"
