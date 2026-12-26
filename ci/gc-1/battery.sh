#!/bin/bash
# battery.sh <side br|ma> <batches.json> <outdir> [jobs]: run_gates.js --only=<batch> per batch, core batches with GATES_CORE=1
side=$1; BJ=$2; O=$3; J=${4:-3}; mkdir -p $O
cd /tmp/claude-0/s/644629377003/scratchpad/bis/wt-gc1-$side-1798313063/flyDiy
N=$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1])).batches.length)' $BJ)
for i in $(seq 0 $((N-1))); do
  [ -f $O/batch_$i.rc ] && continue
  ids=$(node -e 'const b=JSON.parse(require("fs").readFileSync(process.argv[1])).batches[+process.argv[2]];console.log(b.ids.join(","))' $BJ $i)
  core=$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1])).batches[+process.argv[2]].core)' $BJ $i)
  k0=$(dmesg 2>/dev/null | grep -c "Killed process"); t=$(date +%s)
  if [ "$core" = 1 ]; then GATES_CORE=1 node tools/run_gates.js --only=$ids --jobs=$J --no-build > $O/batch_$i.log 2>&1; rc=$?; else env -u GATES_CORE node tools/run_gates.js --only=$ids --jobs=$J --no-build > $O/batch_$i.log 2>&1; rc=$?; fi
  k1=$(dmesg 2>/dev/null | grep -c "Killed process"); echo "$rc $(( $(date +%s)-t )) kills $((k1-k0))" > $O/batch_$i.rc
  dmesg 2>/dev/null | grep "Killed process" | tail -n $((k1-k0)) > $O/batch_$i.kills
done
date -u +%FT%TZ > $O/END
