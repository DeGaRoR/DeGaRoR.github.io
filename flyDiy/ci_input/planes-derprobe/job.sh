#!/bin/bash
# JOB planes-derprobe-1 (WS-784): from flyDiy/ of a fresh worktree at THIS commit (master 4d5ce1961a + this folder).
# A fresh build, then probe.js (list:27, engNacAt 0.15 and 0.42: ON / OFF / PLAIN x2). Reads only.
# Usage: bash ci_input/planes-derprobe/job.sh <outdir>
O=${1:?outdir}; mkdir -p "$O"
node tools/build.js > "$O/build.txt" 2>&1; echo "build $?" > "$O/exit.txt"
timeout 3000 node --max-old-space-size=6144 ci_input/planes-derprobe/probe.js > "$O/probe.txt" 2>&1; echo "probe $?" >> "$O/exit.txt"
