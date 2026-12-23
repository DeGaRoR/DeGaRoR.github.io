#!/bin/bash
# cut.sh <name> <args...>: from the worktree root, as sent
S=/tmp/claude-0/s/234689479037/scratchpad; n=$1; shift; cd $S/gc; a=$(date -u +%FT%TZ)
node flyDiy/tools/size_cards.js "$@" > $S/gco/cut_$n.log 2>&1; e=$?
printf 'EXIT=%s START=%s END=%s CWD=%s\n' $e $a $(date -u +%FT%TZ) $(pwd) >> $S/gco/cut_$n.log
echo "$n | (repo root) node flyDiy/tools/size_cards.js $* | exit $e | $a | $(date -u +%FT%TZ)" >> $S/gco/steps.txt
