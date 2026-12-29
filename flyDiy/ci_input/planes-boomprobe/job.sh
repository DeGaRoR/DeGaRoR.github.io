#!/bin/bash
# JOB planes-boomprobe-1 (WS-786, A0 29 Dec): from flyDiy/ of a fresh worktree at THIS commit (master 4d5ce1961a + this folder).
# A fresh build, then probe.js: the carbon Mosquito's boom (GATE DESIGNCHECK's post test), shell on / truss alone, for the
# live HULL-B50 carbon row, the pre-B50 row and the crossed rows (mass vs k), plus a free stability run each. Reads only.
# Usage: bash ci_input/planes-boomprobe/job.sh <outdir>
O=${1:?outdir}; mkdir -p "$O"
node --check ci_input/planes-boomprobe/probe.js > "$O/check.txt" 2>&1 || { echo "STOPPED syntax" > "$O/summary.txt"; exit 1; }
node tools/build.js > "$O/build.txt" 2>&1; echo "build $?" > "$O/exit.txt"
timeout 3000 node --max-old-space-size=6144 ci_input/planes-boomprobe/probe.js > "$O/probe.txt" 2>&1; echo "probe $?" >> "$O/exit.txt"
{ tail -1 "$O/probe.txt" | grep -q '^DONE$' && echo "DONE planes-boomprobe-1" || echo "FAILED planes-boomprobe-1"; cat "$O/exit.txt"; } > "$O/summary.txt"
