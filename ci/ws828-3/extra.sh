#!/bin/bash
# ws828-3 extra (from flyDiy/): node --check, then the mutant (render_field.js from before WS-828 must turn WORKSHOP row 5 red)
node --check tools/_workshop_check.js && echo "workshop OK"
node --check src/viewer/render_field.js && echo "render_field OK"
cp src/viewer/render_field.js "$OUT/render_field.keep"
git show 75b7a5b0e9~1:flyDiy/src/viewer/render_field.js > src/viewer/render_field.js
echo "== MUTANT: render_field.js from 75b7a5b0e9~1"
node tools/_workshop_check.js > "$OUT/mutant.log" 2>&1; echo "mutant exit $?"
grep -E "^\s*(FAIL|ok) +5|GATE WORKSHOP" "$OUT/mutant.log" | cut -c1-200
cp "$OUT/render_field.keep" src/viewer/render_field.js; git diff --quiet -- src/viewer/render_field.js && echo "restored"
