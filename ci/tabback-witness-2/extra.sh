#!/bin/bash
# tabback-witness-2 extra (from flyDiy/): syntax
node --check src/viewer/app.js && echo "app.js OK"
node --check src/viewer/flight_recorder.js && echo "flight_recorder.js OK"
node --check src/viewer/studio.js && echo "studio.js OK"
node --check src/viewer/welcome.js && echo "welcome.js OK"
node --check tools/_tabback_check.js && echo "_tabback_check.js OK"
