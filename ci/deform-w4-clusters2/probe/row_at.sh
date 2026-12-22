#!/bin/bash
# usage: row_at.sh <full sha>  - its own detached worktree, HEAD check, build, the twin row probe; nothing committed
W=/tmp/claude-0/s/508612108181/scratchpad; S=$1; D=$W/wt_${S:0:10}
cd /workspace/DeGaRoR.github.io
git cat-file -e $S^{commit} 2>/dev/null || timeout 280 git fetch -q --depth=1 origin $S
[ -d $D ] || git worktree add -q --detach $D $S
H=$(git -C $D rev-parse HEAD); [ "$H" = "$S" ] || { echo "$S WRONG HEAD $H"; exit 1; }
cd $D/flyDiy && node tools/build.js > $W/logs/build_${S:0:10}.log 2>&1; B=$?
R=$(node $W/tools/twin_row.js 2>&1 | tail -1)
echo "$S HEAD=$H build=$B :: $R"
