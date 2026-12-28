#!/bin/bash
# REDS job ws734-on-n (A0 28 Dec): Game's WS-734 stack tip claude/bindw-1 47db28b4f9, everything ON (the defaults), 18 node gates alone
# Usage from the worktree root: bash ci/ws734-on-n/run.sh "$PWD/out-ws734-on-n"
bash "$(dirname "$0")/gj.sh" "$1"; e=$?
exit $e
