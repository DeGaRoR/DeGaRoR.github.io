#!/bin/bash
# ceilgrid-c1 extra (from flyDiy/): syntax
node --check src/core/28_island.js && echo "28_island.js OK"
node --check src/core/30_solver.js && echo "30_solver.js OK"
node --check tools/_groundceil_check.js && echo "_groundceil_check.js OK"
