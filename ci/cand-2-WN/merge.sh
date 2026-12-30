#!/bin/bash
# W9: the cand-2 / cand-2nw merges as REDS gave them: T=$(git merge-tree --write-tree X Y) && X=$(git commit-tree T -p X -p Y -m ...), pure git (no worktree touched)
cd /workspace/DeGaRoR.github.io
MSG=$'scratch\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01RorUqFG1jDnQLmBU4FnUGb'
fold() { local X=$1 Y=$2 T rc; T=$(git merge-tree --write-tree "$X" "$Y"); rc=$?; if [ $rc -ne 0 ]; then echo "STOP merge-tree rc=$rc: X=$X Y=$Y" >&2; echo "$T" | head -40 >&2; return 1; fi
  T=$(echo "$T" | head -1); git commit-tree "$T" -p "$X" -p "$Y" -m "$MSG"; }
B=$(git rev-parse f596644994^{commit})
P1=$(git rev-parse 7bfc9de5d8^{commit}); P2=$(git rev-parse f4548f9e14^{commit}); P3=$(git rev-parse d0a026df25^{commit}); P4=$(git rev-parse 1dd145ee87^{commit}); P5=$(git rev-parse cc124ee174^{commit}); P6=$(git rev-parse b7a4638d98^{commit})
echo "base $B"; echo "ws859-6 $P1"; echo "ws866-3 $P2"; echo "sidegather-lift-1 $P3"; echo "ws862-2 $P4"; echo "water-prem-4 $P5"; echo "impguard-4 $P6"
X=$B
for Y in $P1 $P2 $P3 $P4; do X=$(fold $X $Y) || exit 1; echo "  fold $Y -> $X"; done
COMMON=$X
C2=$(fold $COMMON $P5) || exit 1; echo "  fold $P5 -> $C2"; C2=$(fold $C2 $P6) || exit 1; echo "  fold $P6 -> $C2"
NW=$(fold $COMMON $P6) || exit 1; echo "  fold $P6 -> $NW (no water-prem-4)"
echo "cand-2 $C2"; echo "cand-2nw $NW"
