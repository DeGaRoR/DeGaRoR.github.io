#!/bin/bash
# menutop-1 extra (from flyDiy/): syntax check of the changed files, and is WebKit on this worker (Garage·phone asks)
node --check src/viewer/welcome.js && echo "src/viewer/welcome.js OK"
node --check src/viewer/flight_recorder.js && echo "src/viewer/flight_recorder.js OK"
node --check tools/_pagepin_check.js && echo "tools/_pagepin_check.js OK"
echo "== WebKit?"; ls -d ~/.cache/ms-playwright/webkit-* 2>/dev/null || echo "no playwright webkit"; command -v epiphany-browser MiniBrowser 2>/dev/null || echo "no epiphany / MiniBrowser"; true
