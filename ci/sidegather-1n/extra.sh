#!/bin/bash
# sidegather-1n extra (from flyDiy/)
node --check src/viewer/render_premises.js && echo "render_premises.js OK"
node --check tools/_pavement_check.js && echo "_pavement_check.js OK"
echo "== PAVEMENT row 19 lines"; grep -E "^(PASS|FAIL) \(?[abc]?\)? ?|^19\.|CONTROL|slicer" "$OUT/gates/PAVEMENT.log" | grep -E "^19\.|\(a\)|\(b\)|\(c\)|CONTROL|slicer|SIDE GATHER" | cut -c1-400
