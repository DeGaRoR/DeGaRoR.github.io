#!/bin/bash
# planes-chinookknown-1 extra (from flyDiy/): syntax + the baseline parses + its new line
node --check tools/_wingflex_check.js && echo "_wingflex_check.js OK"
node -e "const b=require(\"./tools/fixtures/wingflex_baseline.json\"); console.log(\"baseline lines\", Object.keys(b).length, \"chinook\", b[\"arch chinook|band\"])"
