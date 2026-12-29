#!/bin/bash
# tv2wp extra (from flyDiy/): syntax
node --check src/viewer/app.js && echo "app.js OK"
node --check src/viewer/card_drag.js && echo "card_drag.js OK"
node --check src/viewer/gfx_settings.js && echo "gfx_settings.js OK"
node --check src/viewer/editor.js && echo "editor.js OK"
node --check tools/run_gates.js && echo "run_gates.js OK"
