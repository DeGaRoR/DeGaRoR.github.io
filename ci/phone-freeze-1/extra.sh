#!/bin/bash
# phone-freeze-1 extra (from flyDiy/): syntax check of every changed .js
node --check src/viewer/app.js && echo "src/viewer/app.js OK"
node --check src/viewer/flight_recorder.js && echo "src/viewer/flight_recorder.js OK"
node --check src/viewer/profile.js && echo "src/viewer/profile.js OK"
node --check src/viewer/storage.js && echo "src/viewer/storage.js OK"
node --check src/viewer/welcome.js && echo "src/viewer/welcome.js OK"
node --check tools/_backguard_check.js && echo "tools/_backguard_check.js OK"
node --check tools/_bootlift_check.js && echo "tools/_bootlift_check.js OK"
node --check tools/_glloss_check.js && echo "tools/_glloss_check.js OK"
node --check tools/_pagepin_check.js && echo "tools/_pagepin_check.js OK"
node --check tools/_wakelock_check.js && echo "tools/_wakelock_check.js OK"
node --check tools/run_gates.js && echo "tools/run_gates.js OK"
