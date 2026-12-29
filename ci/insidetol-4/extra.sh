#!/bin/bash
# insidetol-2 extra (from flyDiy/): the syntax check FIRST (never run on the box), then Garage's four POSETOL runs
node --check src/viewer/app.js && echo "app.js OK" || { echo "app.js SYNTAX FAIL"; exit 1; }
node --check tools/_posetol_check.js && echo "_posetol_check.js OK" || { echo "_posetol_check.js SYNTAX FAIL"; exit 1; }
for b in dc3 otter c172; do echo "== POSETOL-$b --frames 300 start $(date -u +%T)"; node tools/_posetol_check.js --build $b --frames 300 > "$OUT/gates/POSETOL-$b.log" 2>&1; echo "POSETOL-$b exit $? $(date -u +%T)"; grep -E "^\s+FAIL|^GATE" "$OUT/gates/POSETOL-$b.log" | cut -c1-400; done
echo "== POSETOL (Cub) start $(date -u +%T)"; node tools/_posetol_check.js > "$OUT/gates/POSETOL-cub.log" 2>&1; echo "POSETOL-cub exit $? $(date -u +%T)"; grep -E "^\s+FAIL|^GATE" "$OUT/gates/POSETOL-cub.log" | cut -c1-400
