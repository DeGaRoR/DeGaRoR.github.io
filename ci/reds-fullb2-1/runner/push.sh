#!/bin/bash
# needs BASE, ID; out repo at $BASE/out (orphan branch claude/ci-results-$ID, folder ci/$ID)
F=$BASE/rf; O=$BASE/out; cd $O; mkdir -p ci/$ID; cp $F/out/*.log $F/lines.txt $F/lines_as_run.txt $F/progress.txt $F/meta.txt ci/$ID/ 2>/dev/null; python3 $F/sum.py $O/ci/$ID >/dev/null 2>&1
git add -A; git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -m "ci $ID: $1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01RorUqEar3D1W8k4zDi8RNy"; for i in 1 2 3 4; do git push -q origin HEAD 2>/dev/null && break; sleep $((i*5)); done
