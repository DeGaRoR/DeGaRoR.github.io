#!/bin/bash
# grassvals-2c extra (from flyDiy/): syntax
node --check src/viewer/trees.js && echo "trees.js OK"
node --check src/viewer/plant_desk.js && echo "plant_desk.js OK"
node --check tools/_cover_check.js && echo "_cover_check.js OK"
