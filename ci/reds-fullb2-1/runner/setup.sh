#!/bin/bash
# WORKER-7's lane runner for reds-fullb2-1. Usage (from the repo checkout): BASE=<an empty scratch dir> bash setup.sh
# Then: progress in $BASE/rf/progress.txt; every line pushed to claude/ci-results-reds-fullb2-1; $BASE/rf/ALLDONE at the end.
set -e
: ${BASE:?}; export BASE REF=3d854a84c27e3d19210c3d96f2d6763cb9284177 ID=reds-fullb2-1 DONE_TITLE="REDS FULL B2 1 DONE"
export REFNOTE="claude/a0-brutus-2 = master 88761dc5a + 15 merges; SOURCES ONLY: L01 BUILT,COMMITHYGIENE on the tree as committed, L02 the build (never committed)"
export LISTNOTE="fullb2/reds-fullb2-1.txt @ b69015bae (claude/reds-full-jobs)"
REPO=$(git rev-parse --show-toplevel); mkdir -p $BASE/rf/out
git fetch -q origin $REF b69015bae19f0312945fba74298db45353b6e04d claude/ci-results-reds-fullb2-1
git worktree add -q --detach $BASE/wt $REF
git worktree add -q -B claude/ci-results-reds-fullb2-1 $BASE/out FETCH_HEAD 2>/dev/null || git worktree add -q -B claude/ci-results-reds-fullb2-1 $BASE/out origin/claude/ci-results-reds-fullb2-1
git -C $BASE/out reset -q --hard $(git rev-parse FETCH_HEAD)
cp $BASE/out/ci/$ID/runner/{run.sh,push.sh,sum.py} $BASE/rf/; chmod +x $BASE/rf/*.sh
git show b69015bae19f0312945fba74298db45353b6e04d:fullb2/reds-fullb2-1.txt > $BASE/rf/lines.txt
printf "job: reds-fullb2-1 (* A0 REDS; Assist and A0)\nref: %s; git rev-parse HEAD in the worktree = %s\nlist: fullb2/reds-fullb2-1.txt @ b69015bae19f0312945fba74298db45353b6e04d\nutc start %s; nproc %s; node %s; runner WORKER-7f (cloud) for WORKER-7, one lane, nothing beside it\n" $REF $(git -C $BASE/wt rev-parse HEAD) $(date -u +%FT%TZ) $(nproc) $(node -v) > $BASE/rf/meta.txt
[ "$(git -C $BASE/wt rev-parse HEAD)" = "$REF" ] || { echo WRONG HEAD; exit 9; }
cd /tmp; setsid nohup env BASE=$BASE REF=$REF ID=$ID DONE_TITLE="$DONE_TITLE" REFNOTE="$REFNOTE" LISTNOTE="$LISTNOTE" $BASE/rf/run.sh > $BASE/rf/run.outer 2>&1 < /dev/null &
sleep 5; cat $BASE/rf/progress.txt
