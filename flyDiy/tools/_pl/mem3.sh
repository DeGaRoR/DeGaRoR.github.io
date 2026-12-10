#!/bin/bash
# the plants' memory over a whole flight, master and the rebuild fix as it would land, on the full cover (gamer, ultra) and the lean one (current); from the repository root
O=${1:-mem3.txt}; : > $O
for d in full lean; do echo "DENS $d" >> $O; DENS=$d node --max-old-space-size=6000 flyDiy/tools/_blocks_run_tmp.js --circuit flyDiy/tools/_pl/ring_m152.js flyDiy/tools/_pl/ring_v2b3.js >> $O 2>&1; echo "rc $?" >> $O; done
echo MEM3_DONE >> $O
