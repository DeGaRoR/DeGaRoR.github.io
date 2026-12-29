#!/bin/bash
# pav36off-2n extra (from flyDiy/)
node --check src/viewer/pavement.js && echo "pavement.js OK"
node --check src/viewer/render_premises.js && echo "render_premises.js OK"
node --check tools/_pavement_check.js && echo "_pavement_check.js OK"
echo "== PAVEMENT points + border lines (the ?pav36=1 child prints only its FAILs)"; grep -E "bytes a point|12b\.|pav36|border laid" "$OUT/gates/PAVEMENT.log" | cut -c1-400
