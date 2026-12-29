#!/bin/bash
# weakphone-1 extra (from flyDiy/): syntax check of the changed .js
node --check src/viewer/app.js && echo "src/viewer/app.js OK"
node --check src/viewer/card_drag.js && echo "src/viewer/card_drag.js OK"
node --check src/viewer/editor.js && echo "src/viewer/editor.js OK"
node --check src/viewer/gfx_settings.js && echo "src/viewer/gfx_settings.js OK"
node --check tools/_hudquiet_check.js && echo "tools/_hudquiet_check.js OK"
node --check tools/_idlelayout_check.js && echo "tools/_idlelayout_check.js OK"
node --check tools/_pblur_check.js && echo "tools/_pblur_check.js OK"
