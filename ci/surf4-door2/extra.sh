#!/bin/bash
# surf4-door2 extra (from flyDiy/): syntax
node --check tools/_reggrid_check.js && echo "_reggrid_check.js OK"
node --check src/core/20_world.js && echo "20_world.js OK"
node --check src/core/27_premises.js && echo "27_premises.js OK"
node --check tools/run_gates.js && echo "run_gates.js OK"
