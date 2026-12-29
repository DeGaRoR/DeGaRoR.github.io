#!/bin/bash
# idletimers-1 extra (from flyDiy/): syntax check of the changed files
node --check src/viewer/app.js && echo "src/viewer/app.js OK"
node --check src/viewer/card_drag.js && echo "src/viewer/card_drag.js OK"
node --check src/viewer/editor.js && echo "src/viewer/editor.js OK"
node --check tools/_idlelayout_check.js && echo "tools/_idlelayout_check.js OK"
