#!/bin/bash
# bootlift-hard-3 extra (from flyDiy/): the syntax check of the two changed files
node --check src/viewer/app.js && echo "app.js OK"; node --check tools/_bootlift_check.js && echo "_bootlift_check.js OK"
