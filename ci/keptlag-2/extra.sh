#!/bin/bash
# keptlag-2 extra (from flyDiy/)
node --check src/viewer/app.js && echo "app.js OK"
node --check tools/_posetol_check.js && echo "_posetol_check.js OK"
