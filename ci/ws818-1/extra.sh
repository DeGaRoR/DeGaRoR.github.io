#!/bin/bash
# ws818-1 extra (from flyDiy/): syntax check of the changed files
node --check src/viewer/app.js && echo "src/viewer/app.js OK"
node --check src/viewer/ground_deposit.js && echo "src/viewer/ground_deposit.js OK"
node --check tools/_depositcost_check.js && echo "tools/_depositcost_check.js OK"
