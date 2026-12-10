#!/bin/bash
# the 25 m/s row, three rings, five a side, a process each, the order turned every round; from the repository root
D=flyDiy/tools/_pl; O=${1:-row25b.txt}; : > $O; L=(m152 grow grow3)
for r in 1 2 3 4 5; do for k in 0 1 2; do a=${L[$(( (k + r) % 3 ))]}
  echo "ROUND $r $a load $(cut -d' ' -f1 /proc/loadavg)" >> $O; node --max-old-space-size=6000 flyDiy/tools/_covergrow_check.js --pops --game --at 25 $D/ring_$a.js >> $O 2>&1; echo "rc $?" >> $O; done; done
node --max-old-space-size=6000 $D/births_same.js flyDiy/tools/_covergrow_check.js 8 $D/ring_grow.js $D/ring_grow3.js >> $O 2>&1
echo ROW25B_DONE >> $O
