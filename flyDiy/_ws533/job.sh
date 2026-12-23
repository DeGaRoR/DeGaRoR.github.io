#!/bin/bash
# JOB ws533-rs: the roadster's off-road on car-3 - ramp 10 (the tip) vs ramp 15
cd "$(dirname "$0")/.." || exit 1
node tools/build.js > /dev/null 2>&1 || { echo "BUILD FAILED"; exit 1; }
echo "=== ramp 10 (tip)"; node _ws533/trip_dbg.js 2>&1 | grep "DBG2\|^ok\|^FAIL" | cut -c1-900
sed -i 's/^const VD_LANE_RAMP = 10;/const VD_LANE_RAMP = 15;/' src/vehicle/vehicle_drive.js
node tools/build.js > /dev/null 2>&1
echo "=== ramp 15"; node _ws533/trip_dbg.js 2>&1 | grep "DBG2\|CARPLACES\|TRIP \|LANE " | cut -c1-900
git checkout -- src/vehicle/vehicle_drive.js
