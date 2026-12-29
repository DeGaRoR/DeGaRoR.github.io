#!/bin/bash
# tv2b2-a extra (from flyDiy/): syntax
node --check src/core/27_premises.js && echo "27_premises.js OK"
node --check src/core/28_island.js && echo "28_island.js OK"
node --check src/core/30_solver.js && echo "30_solver.js OK"
node --check src/viewer/pavement.js && echo "pavement.js OK"
node --check src/viewer/render_premises.js && echo "render_premises.js OK"
node --check src/viewer/garage.js && echo "garage.js OK"
node --check tools/_groundceil_check.js && echo "_groundceil_check.js OK"
node --check tools/_pavement_check.js && echo "_pavement_check.js OK"
node --check tools/_workshop_check.js && echo "_workshop_check.js OK"
node --check tools/_floatbits_check.js && echo "_floatbits_check.js OK"
node --check tools/run_gates.js && echo "run_gates.js OK"
