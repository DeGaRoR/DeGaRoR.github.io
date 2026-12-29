#!/bin/bash
# water-ws828-x extra (from flyDiy/): syntax check of the changed files, and is WebKit on this worker (Garage·phone asks)
node --check src/viewer/render_field.js && echo "src/viewer/render_field.js OK"
echo "== WebKit?"; ls -d ~/.cache/ms-playwright/webkit-* 2>/dev/null || echo "no playwright webkit"; command -v epiphany-browser MiniBrowser 2>/dev/null || echo "no epiphany / MiniBrowser"; true
