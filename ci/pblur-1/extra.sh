#!/bin/bash
# pblur-1 extra (from flyDiy/): syntax check of the changed files
node --check src/viewer/gfx_settings.js && echo "src/viewer/gfx_settings.js OK"
node --check tools/_pblur_check.js && echo "tools/_pblur_check.js OK"
node --check tools/run_gates.js && echo "tools/run_gates.js OK"
