set -u
ID=thrplate-1; SHA=f789f2718d1fdc7a8a04ac6a0b0a5ca16f874103; MSHA=8dec759d6
LIST=CREWSKIN,CREWSYM,CREWSEATS,CREWLOAD,SHOULDER,PILOTS,SEATS,CLIP,FIT,FITMANUAL,CAGEFIT,CABINFAR,PANEL,DASH,PARTS,NODUMMY,GEN,SKINMAT,ROLLANIM,DESIGN,SAVE,INPUT,COMMITHYGIENE,BUILT
MAIN=/workspace/DeGaRoR.github.io; WT=/workspace/wt/$ID; MWT=/workspace/wt/$ID-master; OUT=/workspace/out/$ID; D=$OUT/ci/$ID; S=/workspace/w10bin/bin/summarize.js
START=$(date -u +%FT%TZ); LOG=/workspace/wt/$ID.log; : > $LOG
say() { echo "$*" >> $LOG; }
push() { cd $OUT; cp $LOG $D/run.log; [ -n "${1:-}" ] && echo "$1" > $D/summary.txt; git add -A ci; git -c user.name=WORKER-10 -c user.email=noreply@anthropic.com commit -q -m "ci $ID: ${2:-progress}" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01RorUqEVRcGjKAm7WHJ3ZbN" >/dev/null 2>&1; for i in 1 2 3 4; do git push -q origin HEAD:claude/ci-results-$ID 2>/dev/null && break; sleep 5; done; }
cd $MAIN; git fetch -q origin master:refs/remotes/origin/master; git fetch -q origin +refs/heads/claude/planes-thrplate:refs/remotes/origin/claude/planes-thrplate
mkdir -p $D; cd $OUT; [ -d .git ] || { git init -q; git checkout -q --orphan claude/ci-results-$ID; git remote add origin https://github.com/DeGaRoR/DeGaRoR.github.io; }
git -C $MAIN rev-parse origin/master > $D/origin_master.txt
cd $MAIN; rm -rf $WT; git worktree prune; git worktree add -q --detach $WT $SHA
{ echo "job: $ID"; echo "ref: $SHA (claude/planes-thrplate)"; echo "HEAD (checked out, detached): $(git -C $WT rev-parse HEAD)"; echo "origin/master at start: $(cat $D/origin_master.txt)"; echo "start UTC: $START"; echo "nproc: $(nproc)"; echo "node: $(node --version)"; echo "runner: WORKER-10 (cloud), node only"; } > $D/meta.txt
push "RUNNING" start
cd $WT; [ "$(git rev-parse HEAD)" = "$SHA" ] || { say "WRONG HEAD"; push "WRONG HEAD" wronghead; exit 9; }
say "### node flyDiy/tools/build.js"; node flyDiy/tools/build.js >> $LOG 2>&1; say "### build exit $?"
node -e "process.stdout.write(require('./flyDiy/version.json').build||'')" > $D/build_id.txt
cd $WT/flyDiy; C1="node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --verbose --only=$LIST"
say "### [branch] $C1"; echo "  (branch) $C1" >> $D/meta.txt
( $C1 > /workspace/wt/$ID.branch.log 2>&1; echo "### run_gates exit $?" >> /workspace/wt/$ID.branch.log ) & P=$!
while kill -0 $P 2>/dev/null; do sleep 180; cp /workspace/wt/$ID.branch.log $D/branch.log; push "" progress; done
cat /workspace/wt/$ID.branch.log >> $LOG; cp /workspace/wt/$ID.branch.log $D/branch.log
node $S $D/branch.log $LIST > $D/branch_summary.txt
# no GATE line -> once more alone
NV=$(grep -E "^[A-Z0-9-]+ NO VERDICT" $D/branch_summary.txt | cut -d' ' -f1 | tr '\n' ' ')
: > /workspace/wt/$ID.alone.log
for G in $NV; do C="node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=1 --verbose --only=$G"; echo "### [branch, alone] $C" >> /workspace/wt/$ID.alone.log; echo "  (branch, alone) $C" >> $D/meta.txt; $C >> /workspace/wt/$ID.alone.log 2>&1; echo "### exit $?" >> /workspace/wt/$ID.alone.log; done
[ -n "$NV" ] && { cp /workspace/wt/$ID.alone.log $D/alone.log; node $S $D/alone.log $(echo $NV | tr ' ' ',') > $D/alone_summary.txt; }
push "" "branch done"
# reds except CREWSKIN (after the alone re-runs) -> master
RED=$( { grep -E "^[A-Z0-9-]+ FAIL" $D/branch_summary.txt; [ -f $D/alone_summary.txt ] && grep -E "^[A-Z0-9-]+ FAIL" $D/alone_summary.txt; } | cut -d' ' -f1 | grep -v '^CREWSKIN$' | sort -u | tr '\n' ',' | sed 's/,$//')
cd $MAIN; rm -rf $MWT; git worktree prune; git worktree add -q --detach $MWT $MSHA
echo "master HEAD (checked out, detached): $(git -C $MWT rev-parse HEAD)" >> $D/meta.txt
if [ -n "$RED" ]; then cd $MWT/flyDiy; C="node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --verbose --only=$RED"; echo "  (master, committed build) $C" >> $D/meta.txt; echo "### [master $MSHA] $C" > /workspace/wt/$ID.master.log; $C >> /workspace/wt/$ID.master.log 2>&1; echo "### exit $?" >> /workspace/wt/$ID.master.log; cp /workspace/wt/$ID.master.log $D/master.log; node $S $D/master.log $RED > $D/master_summary.txt; fi
push "" "master reds done"
# CREWSKIN overlay on master
cd $MWT && git checkout $SHA -- flyDiy/tools/_crewskin_check.js flyDiy/tools/_crewskin_probe.js && cd flyDiy && { echo "### [master $MSHA + the branch's _crewskin_check.js/_crewskin_probe.js] node tools/_crewskin_check.js --selftest"; node tools/_crewskin_check.js --selftest; echo "### exit $?"; } > $D/crewskin_master.txt 2>&1
cd $MWT && git checkout -q HEAD -- . ; git reset -q; rm -f flyDiy/tools/_crewskin_check.js flyDiy/tools/_crewskin_probe.js 2>/dev/null; git checkout -q HEAD -- . 2>/dev/null
cd $WT/flyDiy && { echo "### [branch $SHA + build] node tools/_crewskin_check.js --selftest"; node tools/_crewskin_check.js --selftest; echo "### exit $?"; } > $D/crewskin_branch.txt 2>&1
echo "  (CREWSKIN both sides) node tools/_crewskin_check.js --selftest" >> $D/meta.txt; echo "end UTC: $(date -u +%FT%TZ)" >> $D/meta.txt
python3 /workspace/w10bin/bin/thr_sum.py $D "$LIST" "$RED" > $D/summary.txt
push "" done
echo DONE
