#!/bin/bash
W=/tmp/claude-0/s/934516885058/scratchpad; R=$W/r_boat; S=f6ae0aa62ad31602f9f6a5c7843327f743840d06
cd $W/BT/flyDiy
run(){ n=$1; shift; timeout 1800 node tools/_scratch_boat_run.js . "$@" > $R/$n.log 2>&1; echo "rc=$?" >> $R/$n.log; }
run 117 builds/boatlab/be103.json & run 117nocap builds/boatlab/be103.json --nocap & wait
run 122 builds/boatlab/pushAft.json & run 122nocap builds/boatlab/pushAft.json --nocap & wait
python3 $W/boatsum.py "PARTIAL ws527-boat-1: 4 boatlab runs done, 3 running"; $W/pushj.sh ws527-boat-1 $S $R boatlab
run 25 builds/pa18_floats_2026-10-23.json & run 25nocap builds/pa18_floats_2026-10-23.json --nocap & wait
run 6 builds/candidates/Twin_busher_floats_4b.json
touch $W/boat.done
