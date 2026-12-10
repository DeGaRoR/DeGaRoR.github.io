#!/bin/bash
# DIAG (never to land), cwd = the repo root: re-take GATE STOL's record of the metal Cessna, check it, print the fixture.
F=flyDiy/tools/fixtures/stol_baseline.json.gz
echo "== record"; node --max-old-space-size=4096 flyDiy/tools/_diag/stol_build_rec_lap.js flyDiy metal || { echo "REC FAILED"; exit 1; }
echo "== joindiff"; node --max-old-space-size=4096 flyDiy/tools/_diag/stol_joindiff.js flyDiy
echo "== gate"; (cd flyDiy && node tools/run_gates.js --no-build --jobs=1 --only=STOL --verbose 2>&1)
echo "== fixture sha256 $(sha256sum $F | cut -d' ' -f1)"; echo FIXTURE-BEGIN; base64 -w 200 $F; echo FIXTURE-END; echo "S23-CLOUD-DONE"
