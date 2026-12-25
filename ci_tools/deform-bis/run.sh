#!/bin/bash
# [CLOUD] DEFORM deform-bis (A0 25 Dec): DMGWALL metal trunk-2.5 is OK on the live 88761dc5ad (0.006 %) and red on PHYSICS
# before the keel (f06b365286 unsized 0.184 %). Each point of the first-parent path, built in its own worktree, runs
# DMGWALL --only=metal (no point here carries a map: they all sit before 4117ae1b5b). POINTS="sha sha ..." picks them.
R=$(pwd); O=$R/ci/deform-bis${TAG:+-$TAG}; mkdir -p $O; : > $O/table.txt
timeout 300 git fetch -q origin claude/scratch-deform-grpc master 2>> $O/fetch.txt
one() { local s=$1 D=$R/../bis_$1; git worktree add -f --detach $D $s > $O/wt_$s.txt 2>&1 || { echo "$s worktree FAIL" >> $O/table.txt; return; }
  ( cd $D/flyDiy && node tools/build.js > $O/build_$s.txt 2>&1 && node tools/_dmg_wall_check.js --only=metal > $O/wall_$s.txt 2>&1; echo "$s rc $? $(grep -h 'metal trunk-2.5: past' $O/wall_$s.txt | sed 's/^ *//' | cut -c1-90 | tr '\n' ' ')" >> $O/table.txt ) ; }
set -- $POINTS
while [ $# -gt 0 ]; do one $1 & [ -n "$2" ] && one $2 & wait; shift; shift; done
{ echo "DONE deform-bis${TAG:+-$TAG}"; cat $O/table.txt; } > $O/summary.txt
