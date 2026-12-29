#!/bin/bash
# tabback-witness-3 extra (from flyDiy/): syntax
node --check src/viewer/app.js && echo "app.js OK"
node --check src/viewer/profile.js && echo "profile.js OK"
node --check tools/_tabback_check.js && echo "_tabback_check.js OK"
