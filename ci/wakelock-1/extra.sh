#!/bin/bash
# wakelock-1 extra (from flyDiy/): the syntax check of the three changed files
node --check src/viewer/app.js && echo "app.js OK"; node --check tools/_wakelock_check.js && echo "_wakelock_check.js OK"; node --check tools/run_gates.js && echo "run_gates.js OK"
