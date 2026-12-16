O=D:/Dev/_tmp/world/box; export GS_PAV=D:/Dev/_wt/world-mapreds-roadside/flyDiy/src/viewer/pavement.js GS_DUMP='road side'
cd D:/Dev/_wt/world-mapreds-stills/flyDiy
for r in 1 2; do for v in "0 0.03" "1 0.03" "1 -1"; do set -- $v; echo "time side=$1 flat=$2: $(GS_TIME=1 GS_SIDE=$1 GS_FLAT=$2 node --max-old-space-size=4096 tools/ground_surface_side.js --sep 2>&1 | grep ROADS)"; done; done
for v in "stills 1" "m 0" "m 1"; do set -- $v; cd D:/Dev/_wt/world-mapreds-$1/flyDiy; GS_SIDE=$2 node --max-old-space-size=4096 tools/ground_surface_side.js --sep > $O/s2_$1_$2.txt 2>&1; echo "$v exit $? $(date +%T)"; grep -E "ROADS|^  road (side|edge)" $O/s2_$1_$2.txt | cut -c1-190; done
