#!/bin/bash
# the 25 m/s row, five a side, a process each, the order swapped every round; from the repository root
D=flyDiy/tools/_pl; O=${1:-row25.txt}; : > $O
for r in 1 2 3 4 5; do if [ $((r % 2)) = 1 ]; then L="m152 grow"; else L="grow m152"; fi
  for a in $L; do echo "ROUND $r $a load $(cut -d' ' -f1 /proc/loadavg)" >> $O; node --max-old-space-size=6000 flyDiy/tools/_covergrow_check.js --pops --game --at 25 $D/ring_$a.js >> $O 2>&1; echo "rc $?" >> $O; done; done
echo ROW25_DONE >> $O
