#!/bin/bash
# skinshear2 runner (detached). Steps write markers in steps.txt.
S=/tmp/claude-0/s/234689479037/scratchpad; R2=$S/ss2; O=$R2/old
step() { echo "$1 | $2 | exit $3 | $4 | $(date -u +%FT%TZ)" >> $R2/steps.txt; }
# F gates (2 jobs) in the background of this script
( a=$(date -u +%FT%TZ); cd $S/sf/flyDiy && node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --only=REALBAND,REALREFS,DRAFTING,PLANEFICHE,LOADS,LOAD,BENCH,SAILPLANE,ULTRALIGHT,LIGHTWING,DMGCOMPOSITE,ARCHETYPES,STOL > $R2/f_run.log 2>&1 < /dev/null; e=$?; echo "EXIT=$e" >> $R2/f_run.log; step gatesF "run_gates --no-build --jobs=2 --only=<13 ids> > f_run.log" $e $a ) &
# F probe, all 74
( a=$(date -u +%FT%TZ); cd $S/sf/flyDiy && node $O/skinshear_probe.js F $O/keys74.txt 0 1 $R2/ss_F.jsonl $R2/ss_env_F auto > $R2/probe_F.log 2>&1 < /dev/null; step probeF "node skinshear_probe.js F keys74.txt 0 1 ss_F.jsonl ss_env_F auto" $? $a ) &
# LS4: c49238834 then the local merge
( a=$(date -u +%FT%TZ); cd $S/sl/flyDiy && node $O/skinshear_probe.js L $O/keys_ls4.txt 0 1 $R2/ss_L.jsonl $R2/ss_env_L full > $R2/probe_L.log 2>&1 < /dev/null; step probeL "node skinshear_probe.js L keys_ls4.txt 0 1 ss_L.jsonl ss_env_L full (c49238834)" $? $a
  a=$(date -u +%FT%TZ); cd $S/sm/flyDiy && node $O/skinshear_probe.js LM $O/keys_ls4.txt 0 1 $R2/ss_LM.jsonl $R2/ss_env_LM full > $R2/probe_LM.log 2>&1 < /dev/null; step probeLM "node skinshear_probe.js LM keys_ls4.txt 0 1 ss_LM.jsonl ss_env_LM full (LS4 + bee9695fa local merge)" $? $a ) &
wait
touch $R2/done
