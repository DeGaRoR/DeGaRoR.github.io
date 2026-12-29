#!/bin/bash
# ws818-2 extra (from flyDiy/)
node --check src/viewer/app.js && echo "app.js OK"
node --check tools/_depositcost_check.js && echo "_depositcost_check.js OK"
