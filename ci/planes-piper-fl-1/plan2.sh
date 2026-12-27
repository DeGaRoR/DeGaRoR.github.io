#!/bin/bash
# Planes' order (20:0xZ, the ready is cut by 07:00Z): AFTER NOSELEG to its end -> BEFORE PARKED alone -> AFTER DERIVED (--jobs=2) -> STANDYIELD/ROUNDTRIP lone retries -> BEFORE NOSELEG, then BEFORE DERIVED, each only if it can end by 06:30Z (+ BEFORE ENGUNITS, not in the order, last if time)
S=/workspace/w8state; G=/workspace/pip-out/ci/planes-piper-fl-1/gates
while pgrep -f "only=NOSELEG" > /dev/null; do sleep 20; done
ns=$(( $(date +%s) - $(date -u -d 2026-12-27T19:48:00Z +%s) ))   # AFTER NOSELEG's 3 h run, from its start (~19:48Z, after the 1800 s cut)
grep -q "^## exit" <(tail -n 2 $G/after_NOSELEG.log) || echo "## exit (W8: the lane's shell was stopped for Planes' new order; the gate ran to its end, its own GATE line is the verdict)" >> $G/after_NOSELEG.log
echo "NOSELEG end $(date -u +%FT%TZ)" >> $G/after_times.txt; $S/pip/push.sh "AFTER NOSELEG ended"
alone() { t=$1; g=$2; cd /workspace/wt-pip-$t/flyDiy
  echo "## W8 ALONE RETRY $(date -u +%FT%TZ): once more ALONE, nothing else running (A0's default; Planes' order), tools/run_gates_long.js --jobs=1; the verdict is this run's GATE line" >> $G/${t}_$g.log
  echo "$g alone start $(date -u +%FT%TZ)" >> $G/${t}_times.txt
  node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=$g >> $G/${t}_$g.log 2>&1; echo "## exit $?" >> $G/${t}_$g.log
  echo "$g alone end $(date -u +%FT%TZ)" >> $G/${t}_times.txt; $S/pip/push.sh "$t $g alone retry: $(grep -E "^GATE $g:? (PASS|FAIL)" $G/${t}_$g.log | tail -1 | cut -c1-60)"; }
fresh() { t=$1; g=$2; cd /workspace/wt-pip-$t/flyDiy; echo "$g start $(date -u +%FT%TZ) (alone)" >> $G/${t}_times.txt
  node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=$g > $G/${t}_$g.log 2>&1; echo "## exit $?" >> $G/${t}_$g.log
  echo "$g end $(date -u +%FT%TZ)" >> $G/${t}_times.txt; $S/pip/push.sh "$t $g: $(grep -E "^GATE $g:? (PASS|FAIL)" $G/${t}_$g.log | tail -1 | cut -c1-60)"; }
alone before PARKED
cd /workspace/wt-pip-after/flyDiy; d0=$(date +%s); echo "DERIVED start $(date -u +%FT%TZ)" >> $G/after_times.txt
node --max-old-space-size=4096 tools/run_gates_long.js --no-build --jobs=2 --verbose --only=DERIVED > $G/after_DERIVED.log 2>&1; echo "## exit $?" >> $G/after_DERIVED.log
echo "DERIVED end $(date -u +%FT%TZ)" >> $G/after_times.txt; dur=$(( $(date +%s) - d0 )); $S/pip/push.sh "after DERIVED: $(grep -cE '^GATE DERIVED:? PASS' $G/after_DERIVED.log) PASS / $(grep -cE '^GATE DERIVED:? FAIL' $G/after_DERIVED.log) FAIL lines"
for g in STANDYIELD ROUNDTRIP; do for t in after before; do alone $t $g; done; done
lim=$(date -u -d "2026-12-28T06:30:00Z" +%s)
if [ $(( $(date +%s) + ns )) -le $lim ]; then fresh before NOSELEG
else echo "BEFORE skipped (time): AFTER's NOSELEG took $((ns/60)) min (its 3 h run), so BEFORE's could not end by 06:30Z (Planes' rule); master's NOSELEG is known from the release battery ($(date -u +%FT%TZ))" > $G/before_NOSELEG.log; $S/pip/push.sh "before NOSELEG skipped (time)"; fi
if [ $(( $(date +%s) + dur )) -le $lim ]; then cd /workspace/wt-pip-before/flyDiy; echo "DERIVED start $(date -u +%FT%TZ)" >> $G/before_times.txt
  node --max-old-space-size=4096 tools/run_gates_long.js --no-build --jobs=2 --verbose --only=DERIVED > $G/before_DERIVED.log 2>&1; echo "## exit $?" >> $G/before_DERIVED.log
  echo "DERIVED end $(date -u +%FT%TZ)" >> $G/before_times.txt; $S/pip/push.sh "before DERIVED"
else echo "BEFORE skipped (time): AFTER's DERIVED took $((dur/60)) min, so BEFORE's could not end by 06:30Z (Planes' rule); master's DERIVED is known from the release battery ($(date -u +%FT%TZ))" > $G/before_DERIVED.log; $S/pip/push.sh "before DERIVED skipped (time)"; fi
[ $(( $(date +%s) + 900 )) -le $lim ] && fresh before ENGUNITS || { echo "BEFORE skipped (time): not in Planes' order, no time left by 06:30Z" > $G/before_ENGUNITS.log; $S/pip/push.sh "before ENGUNITS skipped (time)"; }
touch $S/pip/dfull_done
