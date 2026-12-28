#!/bin/bash
# glfly-1 extra (from flyDiy/): the syntax check of the three changed files
node --check src/viewer/profile.js && echo "src/viewer/profile.js OK"
node --check src/viewer/welcome.js && echo "src/viewer/welcome.js OK"
node --check tools/_glloss_check.js && echo "tools/_glloss_check.js OK"
