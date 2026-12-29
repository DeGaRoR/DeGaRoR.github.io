#!/bin/bash
# ws834-1 extra (from flyDiy/): syntax
node --check src/viewer/design_flow.js && echo "design_flow.js OK"
node --check tools/_newplane_check.js && echo "_newplane_check.js OK"
node --check tools/_story_check.js && echo "_story_check.js OK"
echo "== NEWPLANE --selftest"; node tools/_newplane_check.js --selftest; echo "selftest exit $?"
