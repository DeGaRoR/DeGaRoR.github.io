#!/bin/bash
# wakelock-4 extra (from flyDiy/)
node --check src/viewer/app.js && echo "app.js OK"
node --check tools/_wakelock_check.js && echo "_wakelock_check.js OK"
