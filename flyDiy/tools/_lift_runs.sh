#!/bin/bash
# the loading-screen runs, one log each, for the three garages (a worker's job; not landing)
cd "$(dirname "$0")/.."; O=../ci/garage-lift-1; mkdir -p $O
r(){ n=$1; shift; node --max-old-space-size=8192 tools/_lift_probe.js "$@" > $O/$n.log 2>&1; echo "$n rc $?" | tee -a $O/summary.txt; grep '^   ' $O/$n.log | cut -c1-600 | tee -a $O/summary.txt; }
r new_172_cold --link=400
r ls_172_cold --link=400 --query=liftwait=0
r old_172_cold --link=400 "--query=linkguard=0&lightslots=0&liftwait=0"
r new_cub_cold --link=400 --plane=cub --lift-only
r ls_cub_cold --link=400 --plane=cub --lift-only --query=liftwait=0
r new_172_warm --link=5 --lift-only
r ls_172_warm --link=5 --lift-only --query=liftwait=0
echo FINISHED >> $O/summary.txt
