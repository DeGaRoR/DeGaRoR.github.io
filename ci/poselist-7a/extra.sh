#!/bin/bash
# poselist-1a extra (from flyDiy/): the syntax checks, then the big twin through the gate file direct (Garage: an 8 GB heap child, ~40 min)
echo "== node --check"; node --check src/viewer/app.js && echo "app.js OK"; node --check tools/_posetol_check.js && echo "_posetol_check.js OK"
echo "== _posetol_check.js --build dc3 start $(date -u +%T)"; node tools/_posetol_check.js --build dc3 > "$OUT/gates/POSETOL-dc3.log" 2>&1; e=$?; echo "POSETOL-dc3 exit $e $(date -u +%T)"; grep -E "^GATE|^\s+FAIL" "$OUT/gates/POSETOL-dc3.log"; exit $e
