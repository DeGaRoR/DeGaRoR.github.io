#!/bin/bash
# c1reds-c1 extra (from flyDiy/): syntax
node --check tools/_cards_check.js && echo "_cards_check.js OK"
node --check tools/_hbphone_check.js && echo "_hbphone_check.js OK"
node --check src/viewer/app.js && echo "app.js OK"
