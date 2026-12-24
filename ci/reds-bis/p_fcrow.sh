#!/bin/bash
# bisect probe (run in flyDiy/): FRAMECOST's per-plane counters against thresholds.
#   THRS="cessna:boot/garage:landing/bytes.bufferData:0 cub:boot/garage:landing/draws.total:12865"
# bad (exit 1) if ANY listed counter's NOW value is above its threshold; 125 if the gate printed no table.
# Every step prints the garage boot rows of both planes (baseline / now) so the table shows how each moved.
node tools/run_gates.js --no-build --jobs=1 --verbose --only=FRAMECOST > /tmp/reds-bis/fc.log 2>&1
grep -q "GATE FRAMECOST" /tmp/reds-bis/fc.log || { echo "no GATE line"; tail -5 /tmp/reds-bis/fc.log; exit 125; }
grep -E "GATE FRAMECOST" /tmp/reds-bis/fc.log | tail -1
awk '
/^  (cub|cessna) · / { split($0, h, " "); plane = h[1] }
{ line = $0; sub(/^ +/, "", line); n = split(line, f, /  +/) }
f[1] ~ /^boot\/garage:(firstFrame|compile|landing|restore)\/(draws\.total|three\.frustumTests|gl\.calls|bytes\.bufferData|bytes\.uniforms|three\.updateMatrixWorld)$/ ||
f[1] == "stand/world.terrainH" { printf "ROW %s %s %s %s %s\n", plane, f[1], f[2], f[3], f[4] }
' /tmp/reds-bis/fc.log | sort -u > /tmp/reds-bis/rows.txt
cat /tmp/reds-bis/rows.txt
bad=0
for t in $THRS; do
  pl=${t%%:*}; rest=${t#*:}; thr=${rest##*:}; ctr=${rest%:*}
  v=$(awk -v p="$pl" -v c="$ctr" '$2==p && $3==c { print $5 }' /tmp/reds-bis/rows.txt | head -1)
  if [ -z "$v" ]; then echo "THR $pl $ctr: no row"; continue; fi
  if awk -v a="$v" -v b="$thr" 'BEGIN{exit !(a+0 > b+0)}'; then echo "THR $pl $ctr = $v > $thr BAD"; bad=1; else echo "THR $pl $ctr = $v <= $thr good"; fi
done
exit $bad
