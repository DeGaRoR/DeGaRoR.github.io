#!/bin/bash
# the strength package in the cloud (diagnostic, never to land): strength_run.sh gate | table <jobs> <all | keys | partKofN>   (cwd: the repo root)
set -e; D=flyDiy/tools/_diag; cd flyDiy
node tools/build.js > /dev/null; cp tools/flight_core.js tools/_diag/core_s.js
if [ "$1" = gate ]; then set +e; node --max-old-space-size=4096 tools/_dmg_strength_check.js; A=$?; node --max-old-space-size=4096 tools/_dmg_strength_check.js --selftest; B=$?; echo "gate exit $A, selftest exit $B (0 = red as it must be)"; exit $((A + B)); fi
(cd .. && git apply $D/twist.patch); node tools/build.js > /dev/null; cp tools/flight_core.js tools/_diag/core_twist.js; git checkout -- src/core/30_solver.js
cmp -s tools/_diag/core_s.js tools/_diag/core_twist.js && { echo "the two cores are the same: no twist fix in it"; exit 1; }
node tools/_diag/strength_table.js tools/_diag/core_s.js tools/_diag/core_twist.js "$2" "$3"
