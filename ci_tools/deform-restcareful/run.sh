#!/bin/bash
# [CLOUD] DEFORM deform-restcareful (WS-733's guard, WS-681; A0 28 Dec): the new GATE RESTCAREFUL through run_gates --jobs=1 --only=
# (a new gate's first run: its door, its plain GATE line), COMMITHYGIENE, and tools/_dmg_eqv.js --modes=dive on this build (the
# three hard crashes' rows, a first reading). Node only, ~15 min. Deletes nothing.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-restcareful; mkdir -p $O; : > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1)" >> $O/steps.txt
cd flyDiy
timeout 2400 node tools/run_gates.js --jobs=1 --only=RESTCAREFUL > $O/rg_restcareful.txt 2>&1; R1=$?; echo "run_gates RESTCAREFUL rc $R1 $(date +%T)" >> $O/steps.txt
timeout 900 node tools/run_gates.js --jobs=1 --only=COMMITHYGIENE > $O/rg_hygiene.txt 2>&1; R2=$?; echo "run_gates COMMITHYGIENE rc $R2 $(date +%T)" >> $O/steps.txt
timeout 1800 node tools/_dmg_eqv.js --modes=dive > $O/eqv_dive.jsonl 2> $O/eqv_dive.err; R3=$?; echo "eqv dive rc $R3 $(wc -l < $O/eqv_dive.jsonl) lines $(date +%T)" >> $O/steps.txt
timeout 60 node tools/_dmg_eqv.js --compare $O/eqv_dive.jsonl $O/eqv_dive.jsonl --rows=3 > $O/eqv_self.txt 2>&1; R4=$?; echo "eqv self-compare rc $R4" >> $O/steps.txt
cd $R; git checkout -q -- flyDiy
ST=DONE; [ $R1 = 0 ] && [ $R2 = 0 ] && [ $R3 = 0 ] && [ $R4 = 0 ] || ST=FAIL
{ echo "$ST deform-restcareful"; cat $O/steps.txt; echo "== RESTCAREFUL"; grep -E "GATE|ok |FAIL|C172R:|DC-3:|Twin Otter v2:|\(" $O/rg_restcareful.txt | tail -40 | cut -c1-400; echo "== COMMITHYGIENE"; grep -E "GATE" $O/rg_hygiene.txt | tail -3;
  echo "== eqv dive"; cut -c1-400 $O/eqv_dive.jsonl; cat $O/eqv_self.txt; [ -s $O/eqv_dive.err ] && { echo "== err"; head -5 $O/eqv_dive.err; }; } > $O/summary.txt; cat $O/summary.txt; [ $ST = DONE ]
