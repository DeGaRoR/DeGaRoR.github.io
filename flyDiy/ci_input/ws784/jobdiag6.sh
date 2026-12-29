#!/bin/bash
# JOB ws784-6-diag (WS-784, * Planes · seaplanes, SCRATCH): from flyDiy/ of a fresh worktree at THIS commit (claude/ws784-floatcg-1
# fdbcfebd2c + ci_input (v2)/ws784/). A fresh build (not committed), then fbdiag.js on list:27 and list:58: seven loaded builds and what
# differs build to build; list:58's edited twice. Node only (_page_node.js, no Chrome), reads only.
# Usage: bash ci_input/ws784/jobdiag.sh <outdir>
O=${1:?outdir}; mkdir -p "$O"
node tools/build.js > "$O/build.txt" 2>&1; echo "build $?" > "$O/exit.txt"
timeout 3600 node --max-old-space-size=6144 ci_input/ws784/fbdiag.js "$(pwd)" --only 27,58 > "$O/diag.txt" 2>&1; echo "diag $?" >> "$O/exit.txt"
echo "ALL DONE $(date -u +%FT%TZ)" >> "$O/exit.txt"
