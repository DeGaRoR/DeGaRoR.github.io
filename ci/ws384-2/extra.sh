#!/bin/bash
# ws384-2 extra (from flyDiy/): syntax
node --check src/viewer/render_world.js && echo "render_world.js OK"
node --check src/viewer/animals.js && echo "animals.js OK"
node --check src/viewer/crowd.js && echo "crowd.js OK"
node --check src/viewer/drive_mode.js && echo "drive_mode.js OK"
node --check src/viewer/render_premises.js && echo "render_premises.js OK"
node --check tools/_shmove_check.js && echo "_shmove_check.js OK"
