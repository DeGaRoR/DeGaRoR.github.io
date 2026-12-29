#!/bin/bash
# JOB ws772-8 (WS-772, * Planes · seaplanes): from flyDiy/ of a fresh worktree at THIS commit (master 4d5ce1961a + ci_input/ws772/).
# A fresh build, then probe8.js: be103, one node page per mode (_page_node.js, a virtual clock, no Chrome) up to the water start's
# roll-out end, then 30 frames five ways (A the page's loop; B the loop with the pilot's update a no-op; D by hand, pilot + step;
# E by hand, step only; F a fresh core sim) - cg, buoyancy, yields, breaks, every ctl change, frame by frame. Node only, reads only.
# Usage: bash ci_input/ws772/job8.sh <outdir>
O=${1:?outdir}; mkdir -p "$O"
node tools/build.js > "$O/build.txt" 2>&1; echo "build $?" > "$O/exit.txt"
timeout 3000 node ci_input/ws772/probe8.js > "$O/probe8.txt" 2>&1; echo "probe8 $?" >> "$O/exit.txt"
echo "ALL DONE $(date -u +%FT%TZ)" >> "$O/exit.txt"
