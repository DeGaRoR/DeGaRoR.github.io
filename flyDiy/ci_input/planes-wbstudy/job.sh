#!/bin/bash
# JOB planes-wbstudy-2: run from flyDiy/ of a fresh detached worktree at THIS commit (= claude/deform-sizing-6 c50cf8d9c9 + this folder), after node tools/build.js.
# Usage: bash ci_input/planes-wbstudy/job.sh <outdir>   (the study runs all its cards, sized and unsized; its usage is at the top of _wb_study.js)
O=${1:?outdir}; mkdir -p "$O"
timeout 5400 node ci_input/planes-wbstudy/_wb_study.js > "$O/study.txt" 2>&1; echo "exit $?" > "$O/exit.txt"
