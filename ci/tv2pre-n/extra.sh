#!/bin/bash
# tv2pre-n extra (from flyDiy/): syntax
node --check src/viewer/app.js && echo "app.js OK"
node --check src/viewer/profile.js && echo "profile.js OK"
node --check src/viewer/welcome.js && echo "welcome.js OK"
node --check src/viewer/render_world.js && echo "render_world.js OK"
node --check src/viewer/flight_recorder.js && echo "flight_recorder.js OK"
node --check tools/run_gates.js && echo "run_gates.js OK"
node --check tools/_wakelock_check.js && echo "_wakelock_check.js OK"
node --check tools/_matonce_check.js && echo "_matonce_check.js OK"
node --check tools/_tabback_check.js && echo "_tabback_check.js OK"
node --check tools/_shmove_check.js && echo "_shmove_check.js OK"
node --check tools/_treeroom_check.js && echo "_treeroom_check.js OK"
