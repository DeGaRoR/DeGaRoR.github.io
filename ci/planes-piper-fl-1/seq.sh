#!/bin/bash
# lanes serialized after the OOM kills: BEFORE's rest after the AFTER lane; then every gate with no own GATE line or an OOM-killed child is run ONCE MORE ALONE; then the full DERIVED
S=/workspace/w8state; G=/workspace/pip-out/ci/planes-piper-fl-1/gates
cd /workspace/wt-pip-before/flyDiy
# STANDYIELD is light (~400 MB a shard): beside the AFTER lane's STANDYIELD; the heavy rest waits for the AFTER lane
for g in STANDYIELD; do echo "$g start $(date -u +%FT%TZ) (beside the AFTER lane's STANDYIELD: light, ~400 MB)" >> $G/before_times.txt
  node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=$g > $G/before_$g.log 2>&1; echo "## exit $?" >> $G/before_$g.log
  echo "$g end $(date -u +%FT%TZ)" >> $G/before_times.txt; touch $S/pip/changed; done
while [ ! -f $S/pip/lane_after_done ] || [ ! -f $S/pip/fl_done ]; do sleep 30; done
for g in ENGUNITS NOSELEG; do echo "$g start $(date -u +%FT%TZ) (serialized)" >> $G/before_times.txt
  node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=$g > $G/before_$g.log 2>&1; echo "## exit $?" >> $G/before_$g.log
  echo "$g end $(date -u +%FT%TZ)" >> $G/before_times.txt; touch $S/pip/changed; done
echo "## DERIVED list:109 (the card alone)" > $G/before_DERIVED109.log; node --max-old-space-size=6144 tools/_derived_check.js --planes list:109 >> $G/before_DERIVED109.log 2>&1; echo "## exit $?" >> $G/before_DERIVED109.log
echo "DERIVED109 end $(date -u +%FT%TZ)" >> $G/before_times.txt; touch $S/pip/changed $S/pip/lane_before_done
for t in after before; do
  for g in $(node -e "const fs=require('fs');const G='$G',t='$t';for(const f of fs.readdirSync(G)){const m=f.match(new RegExp('^'+t+'_([A-Z0-9-]+)\\\\.log$'));if(!m||/^DERIVED/.test(m[1]))continue;const g=m[1],L=fs.readFileSync(G+'/'+f,'utf8');if(/W8 ALONE RETRY/.test(L))continue;const own=L.split('\\n').some(l=>new RegExp('^GATE '+g+'(\\\\s*\\\\[[^\\\\]]*\\\\])?:? (PASS|FAIL)\\\\b').test(l));if(!own||/exit null|exit code null/.test(L))console.log(g)}"); do
    cd /workspace/wt-pip-$t/flyDiy
    echo "## W8 ALONE RETRY $(date -u +%FT%TZ): the run(s) above gave no GATE $g line or lost a child process (exit null: the kernel's OOM killer ran while both trees' lanes were up) - once more ALONE, nothing else running (A0's default), tools/run_gates_long.js --jobs=1; the verdict is this run's GATE line" >> $G/${t}_$g.log
    echo "$g alone start $(date -u +%FT%TZ)" >> $G/${t}_times.txt
    node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=$g >> $G/${t}_$g.log 2>&1; echo "## exit $?" >> $G/${t}_$g.log
    echo "$g alone end $(date -u +%FT%TZ)" >> $G/${t}_times.txt; touch $S/pip/changed; done; done
touch $S/pip/alone_done $S/pip/changed
for t in after before; do cd /workspace/wt-pip-$t/flyDiy
  echo "DERIVED start $(date -u +%FT%TZ)" >> $G/${t}_times.txt
  node --max-old-space-size=4096 tools/run_gates_long.js --no-build --jobs=2 --verbose --only=DERIVED > $G/${t}_DERIVED.log 2>&1; echo "## exit $?" >> $G/${t}_DERIVED.log
  echo "DERIVED end $(date -u +%FT%TZ)" >> $G/${t}_times.txt; touch $S/pip/changed; done
touch $S/pip/dfull_done $S/pip/changed
