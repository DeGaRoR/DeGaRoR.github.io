#!/bin/bash
# REDS job ws734-on2-c (A0 28 Dec): Game's WS-734 stack tip claude/bindw-1 d3155b524e, everything ON (the defaults), DMGGLASS + DMGDETERMINISM on cloud Chromium
# Usage from the worktree root: bash ci/ws734-on2-c/run.sh "$PWD/out-ws734-on2-c"
bash "$(dirname "$0")/gj.sh" "$1"; e=$?
exit $e
