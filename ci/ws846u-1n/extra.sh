#!/bin/bash
# ws846u-1n extra (from flyDiy/)
node --check src/viewer/pavement.js && echo "pavement.js OK"
node --check src/viewer/render_premises.js && echo "render_premises.js OK"
node --check tools/_pavement_check.js && echo "_pavement_check.js OK"
echo "== PAVEMENT border + depth copy lines"; grep -E "border laid|depth copy|12b\.|pav36" "$OUT/gates/PAVEMENT.log" | cut -c1-400
