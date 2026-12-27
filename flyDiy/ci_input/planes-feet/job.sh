#!/bin/bash
# JOB planes-feet-1: from flyDiy/ of a fresh detached worktree at THIS commit (master d33acdc92a + this folder), after node tools/build.js.
# Usage: bash ci_input/planes-feet/job.sh <outdir>   - prints the parked footprint of every default-list card the game shows
O=${1:?outdir}; mkdir -p "$O"
node tools/parked_feet.js --rows > "$O/rows.txt" 2>&1
timeout 1200 node tools/parked_feet.js --json "$O/feet.json" > "$O/table.txt" 2>&1; echo "exit $?" > "$O/exit.txt"
