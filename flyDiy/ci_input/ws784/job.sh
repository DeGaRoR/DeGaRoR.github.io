#!/bin/bash
# JOB ws784-3 (WS-784, * Planes · seaplanes): from flyDiy/ of a fresh worktree at THIS commit (claude/ws784-floatcg-1 + this
# folder). Node only (editor pages in node), one lane: every gate --jobs=1.
#   bash ci_input/ws784/job.sh <outdir> fix      the fix: a fresh build, the float gates, GATE DERIVED on the 11 floatplanes
#   bash ci_input/ws784/job.sh <outdir> master   the before column: master 4d5ce1961a (this branch's base) in its own
#                                                worktree, a fresh build, the fix's _floatbits_check.js copied in, run there
# Each step's exit lands in <outdir>/exit.txt as it ends; "ALL DONE" closes it.
O=${1:?outdir}; MODE=${2:?fix|master}; mkdir -p "$O"; O=$(cd "$O" && pwd)
FLOATPLANES=list:4,list:6,list:25,list:27,list:33,list:34,list:49,list:51,list:58,list:64,list:91
if [ "$MODE" = fix ]; then
  node tools/build.js > "$O/build.txt" 2>&1; echo "build $?" >> "$O/exit.txt"
  for g in FLOATBITS FLOATCG SKIS JOINPARITY FLOATKIT SAVE FLOATS FLOATDUP FLOATLETTERS HULL FLOATSCLASSIC PARKED DMGDETERMINISM TANKTAIL STARTER COMMITHYGIENE; do
    T=4000; [ $g = FLOATBITS ] && T=30000   # FLOATBITS: 4 shards one after the other, each capped at 7200 s by its row
    timeout $T node tools/run_gates.js --no-build --jobs=1 --only=$g > "$O/gate_$g.txt" 2>&1; echo "$g $? $(grep -hE "^GATE $g(:| \[)" "$O/gate_$g.txt" | tail -1)" >> "$O/exit.txt"
  done
  timeout 9000 node --max-old-space-size=6144 tools/_derived_check.js --planes $FLOATPLANES > "$O/derived.txt" 2>&1; echo "DERIVED(floatplanes) $? $(grep -hE '^GATE DERIVED' "$O/derived.txt" | tail -1)" >> "$O/exit.txt"
elif [ "$MODE" = master ]; then
  FIX=$(pwd); WT=$(cd .. && pwd)/../wt-ws784-master
  git worktree add -f --detach "$WT" 4d5ce1961a > "$O/worktree.txt" 2>&1; echo "worktree $? HEAD $(git -C "$WT" rev-parse HEAD)" >> "$O/exit.txt"
  cp "$FIX/tools/_floatbits_check.js" "$WT/flyDiy/tools/"
  ( cd "$WT/flyDiy" && node tools/build.js > "$O/build_master.txt" 2>&1; echo "build(master) $?" >> "$O/exit.txt"
    for i in 0 1 2 3; do   # the before column, as the row runs it: 4 shards one after the other, each its own cap
      timeout 7200 node --max-old-space-size=6144 tools/_floatbits_check.js --shard=$i/4 > "$O/floatbits_master_$i.txt" 2>&1; echo "FLOATBITS(master, the before column) shard $i/4 $? $(grep -hE "^GATE FLOATBITS" "$O/floatbits_master_$i.txt" | tail -1)" >> "$O/exit.txt"
    done )
  git worktree remove --force "$WT" > /dev/null 2>&1
else echo "mode? $MODE" >> "$O/exit.txt"; fi
echo "ALL DONE $(date -u +%FT%TZ)" >> "$O/exit.txt"
