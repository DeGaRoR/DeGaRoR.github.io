#!/bin/bash
# ws834-2 extra (from flyDiy/): syntax
node --check tools/_newplane_check.js && echo "_newplane_check.js OK"
echo "== NEWPLANE --selftest"; node tools/_newplane_check.js --selftest; echo "selftest exit $?"
