#!/bin/bash
# water-prem-1n extra (from flyDiy/): the syntax check of the three changed files
node --check src/viewer/water.js && echo "src/viewer/water.js OK"
node --check src/viewer/render_premises.js && echo "src/viewer/render_premises.js OK"
node --check tools/_water_check.js && echo "tools/_water_check.js OK"
