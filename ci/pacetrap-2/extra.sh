#!/bin/bash
# pacetrap-2 extra (from flyDiy/): node --check, then the MUTANT (app.js from master 4d5ce1961a, no PACE-TRAP) must turn PACETRAP red
node --check src/viewer/app.js && echo "app.js OK"
node --check tools/_pacetrap_check.js && echo "_pacetrap_check.js OK"
cp src/viewer/app.js "$OUT/app.keep"
git show 4d5ce1961a:flyDiy/src/viewer/app.js > src/viewer/app.js
echo "== MUTANT: app.js from 4d5ce1961a"
node tools/_pacetrap_check.js > "$OUT/mutant.log" 2>&1; echo "mutant exit $?"
grep -E "FAIL|GATE PACETRAP" "$OUT/mutant.log" | cut -c1-240
cp "$OUT/app.keep" src/viewer/app.js; git diff --quiet -- src/viewer/app.js && echo "restored"
