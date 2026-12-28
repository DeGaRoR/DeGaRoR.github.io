#!/bin/bash
# JOB ws772-6 (WS-772, * Planes · seaplanes): from flyDiy/ of a fresh worktree at THIS commit (master 4d5ce1961a + ci_input/ws772/).
# A fresh build, then ctltest.js: the core alone (no page), be103 and fourBare on the water start, the autopilot's controls of
# ws772-5 one at a time (flap ramp, elevator ramp, fuel/trim, set flaps) - which breaks the sponson ties. Node only, reads only.
# Usage: bash ci_input/ws772/job6.sh <outdir>
O=${1:?outdir}; mkdir -p "$O"
node tools/build.js > "$O/build.txt" 2>&1; echo "build $?" > "$O/exit.txt"
timeout 1800 node ci_input/ws772/ctltest.js "$(pwd)" > "$O/ctl.txt" 2>&1; echo "ctltest $?" >> "$O/exit.txt"
echo "ALL DONE $(date -u +%FT%TZ)" >> "$O/exit.txt"
