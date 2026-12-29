#!/bin/bash
# tv2pre3 extra (from flyDiy/): syntax
node --check src/viewer/render_world.js && echo "render_world.js OK"
node --check src/viewer/app.js && echo "app.js OK"
node --check tools/_matonce_check.js && echo "_matonce_check.js OK"
