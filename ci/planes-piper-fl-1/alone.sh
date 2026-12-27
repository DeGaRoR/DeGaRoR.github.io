#!/bin/bash
# after both lanes and the flights: every gate whose log holds no own GATE line is run once more ALONE (A0: OOM/kill -> split, retry once alone), one at a time; then the full DERIVED
S=/workspace/w8state; G=/workspace/pip-out/ci/planes-piper-fl-1/gates
while [ ! -f $S/pip/lane_after_done ] || [ ! -f $S/pip/lane_before_done ] || [ ! -f $S/pip/fl_done ]; do sleep 30; done
for t in after before; do
  for g in $(node -e "const fs=require('fs');const G='$G',t='$t';for(const f of fs.readdirSync(G)){const m=f.match(new RegExp('^'+t+'_([A-Z0-9-]+)\\\\.log$'));if(!m||m[1]==='DERIVED'||m[1]==='DERIVED109')continue;const g=m[1],L=fs.readFileSync(G+'/'+f,'utf8');if(!L.split('\\n').some(l=>new RegExp('^GATE '+g+'(\\\\s*\\\\[[^\\\\]]*\\\\])?:? (PASS|FAIL)\\\\b').test(l)))console.log(g)}"); do
    cd /workspace/wt-pip-$t/flyDiy
    echo "## W8 ALONE RETRY $(date -u +%FT%TZ): the runs above gave no GATE $g line (killed: exit code null; the kernel's OOM killer ran while both trees' lanes were up) - once more ALONE, nothing else running (A0's default), tools/run_gates_long.js --jobs=1" >> $G/${t}_$g.log
    echo "$g alone start $(date -u +%FT%TZ)" >> $G/${t}_times.txt
    node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=$g >> $G/${t}_$g.log 2>&1; echo "## exit $?" >> $G/${t}_$g.log
    echo "$g alone end $(date -u +%FT%TZ)" >> $G/${t}_times.txt; touch $S/pip/changed; done; done
touch $S/pip/alone_done $S/pip/changed
for t in after before; do cd /workspace/wt-pip-$t/flyDiy
  echo "DERIVED start $(date -u +%FT%TZ)" >> $G/${t}_times.txt
  node --max-old-space-size=4096 tools/run_gates_long.js --no-build --jobs=2 --verbose --only=DERIVED > $G/${t}_DERIVED.log 2>&1; echo "## exit $?" >> $G/${t}_DERIVED.log
  echo "DERIVED end $(date -u +%FT%TZ)" >> $G/${t}_times.txt; touch $S/pip/changed; done
touch $S/pip/dfull_done $S/pip/changed
