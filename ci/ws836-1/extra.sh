#!/bin/bash
# ws836-1 extra (from flyDiy/): syntax, then the new gate through the battery's door
node --check src/viewer/app.js && echo "app.js OK"
node --check src/viewer/render_world.js && echo "render_world.js OK"
node --check tools/_treeroom_check.js && echo "_treeroom_check.js OK"
