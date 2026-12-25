#!/bin/bash
# [CLOUD] DEFORM deform-grpc (A0 25 Dec, group C): on sizing-3 f06b365286 - NO keel, the old maps - DMGWALL metal and
# DMGCLUSTERS as is and with every build UNSIZED; the box runs the same four on the keel head 62e82484c1
R=$(pwd); T=$R/ci_tools/deform-grpc; O=$R/ci/deform-grpc; mkdir -p $O; : > $O/table.txt
cd flyDiy && node tools/build.js > $O/build.txt 2>&1 || { echo "FAIL build" > $O/summary.txt; exit 1; }
( node tools/_dmg_wall_check.js --only=metal > $O/wall.txt 2>&1; echo "wall rc $?" >> $O/table.txt ) &
( NODE_OPTIONS="-r $T/unsized_preload.js" node tools/_dmg_wall_check.js --only=metal > $O/wall_unsized.txt 2>&1; echo "wall_unsized rc $?" >> $O/table.txt ) &
wait
( node tools/_dmg_clusters_check.js > $O/clusters.txt 2>&1; echo "clusters rc $?" >> $O/table.txt ) &
( NODE_OPTIONS="-r $T/unsized_preload.js" node tools/_dmg_clusters_check.js > $O/clusters_unsized.txt 2>&1; echo "clusters_unsized rc $?" >> $O/table.txt ) &
wait
{ echo "DONE deform-grpc"; cat $O/table.txt; } > $O/summary.txt
