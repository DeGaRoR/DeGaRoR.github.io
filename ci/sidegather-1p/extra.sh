#!/bin/bash
# sidegather-1p extra (from flyDiy/)
node --check src/viewer/render_premises.js && echo "render_premises.js OK"
node --check tools/_pavement_check.js && echo "_pavement_check.js OK"
echo "== PAVEMENT row 19 lines"; grep -E "^19\.|\((a|b|b2|c)\)|CONTROL: the ask|the slicer stops|SIDE GATHER block" "$OUT/gates/PAVEMENT.log" | cut -c1-400
