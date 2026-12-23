#!/bin/bash
# bis.sh PRE hook (run in the repo root before each step's build): undo hotfix 92's R5 tail split under AEROSKIN, as
# Garage's probe A (claude/garage-fc-probe-a 2752c1fd1) does, so only the OTHER firstFrame rise shows. A tree without R5
# is left as it is (nothing to undo). Prints which.
F=flyDiy/tools/_cage_fin.js
if grep -qF " || !!(\$('mat') && \$('mat').value === 'material')" "$F"; then
  node -e "
const fs=require('fs'),f=process.argv[1];let s=fs.readFileSync(f,'latin1');
const a=\" || !!(\$('mat') && \$('mat').value === 'material')\";s=s.replace(a,'');fs.writeFileSync(f,s,'latin1');" "$F"
  echo "PRE: R5 undone in $F"
else
  echo "PRE: no R5 line in $F (nothing to undo)"
fi
