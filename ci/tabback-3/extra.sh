#!/bin/bash
# tabback-1 extra (from flyDiy/): syntax check of the changed files
node --check src/viewer/app.js && echo "src/viewer/app.js OK"
node --check src/viewer/flight_recorder.js && echo "src/viewer/flight_recorder.js OK"
node --check src/viewer/profile.js && echo "src/viewer/profile.js OK"
node --check src/viewer/welcome.js && echo "src/viewer/welcome.js OK"
node --check tools/_tabback_check.js && echo "tools/_tabback_check.js OK"
