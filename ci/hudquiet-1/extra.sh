#!/bin/bash
# hudquiet-1 extra (from flyDiy/): syntax check of the changed files
node --check src/viewer/app.js && echo "src/viewer/app.js OK"
node --check tools/_hudquiet_check.js && echo "tools/_hudquiet_check.js OK"
