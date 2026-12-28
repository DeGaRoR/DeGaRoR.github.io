#!/bin/bash
# REDS job ws734-off-n (A0 28 Dec): Game's WS-734 stack tip claude/bindw-1 47db28b4f9, ALL OFF (the four switches off in app.js, uncommitted) - rows must equal the RC count (live path), 18 node gates alone
# Usage from the worktree root: bash ci/ws734-off-n/run.sh "$PWD/out-ws734-off-n"
node ci/mut_alloff.js flyDiy/src/viewer/app.js || { mkdir -p "$1"; echo "FAILED (mutation did not apply)" > "$1/summary.txt"; exit 9; }
bash "$(dirname "$0")/gj.sh" "$1"; e=$?
git checkout -q -- flyDiy/src/viewer/app.js
exit $e
