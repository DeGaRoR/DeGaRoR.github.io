#!/bin/bash
# poselist-7b extra (from flyDiy/): syntax check of app.js (Garage could not run it on the box)
node --check src/viewer/app.js && echo "app.js OK"
