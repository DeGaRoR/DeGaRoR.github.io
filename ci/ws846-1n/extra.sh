#!/bin/bash
# ws846-1n extra (from flyDiy/)
node --check src/viewer/pavement.js && echo "pavement.js OK"
node --check src/viewer/render_premises.js && echo "render_premises.js OK"
node --check tools/_pavement_check.js && echo "_pavement_check.js OK"
echo "== PAVEMENT border lines"; grep -E "border laid|12b\.|pav36" "$OUT/gates/PAVEMENT.log" | cut -c1-400
