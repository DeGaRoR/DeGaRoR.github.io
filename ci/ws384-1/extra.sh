#!/bin/bash
# ws384-1 extra (from flyDiy/): syntax
node --check src/viewer/render_world.js && echo "render_world.js OK"
node --check src/viewer/animals.js && echo "animals.js OK"
node --check tools/_shmove_check.js && echo "_shmove_check.js OK"
