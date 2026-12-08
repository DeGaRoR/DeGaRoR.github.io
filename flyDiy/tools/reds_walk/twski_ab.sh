#!/bin/bash
# REDS A/B (run from the repo root): GATE UNIFY's STRIP rows on the record as it is, then with the area
# tw_m_platform~w's surface 6 (gravel, inside tw_ski's 6 m width) set to 0 (grass) - does the gravel make the Cub's
# off-strip at tw_ski? Prints both; restores the record.
cd flyDiy
F=tools/fixtures/island_jolene.json; cp $F ../twski_master.json
echo "== A the record as it is"; ONLY=STRIP timeout 2400 node tools/_unify_check.js 2>&1 | grep -E "STRIP|GATE" | cut -c1-400
node -e "const fs=require('fs');const f=process.argv[1];const s=fs.readFileSync(f,'utf8');const i=s.indexOf('\"id\": \"tw_m_platform~w\"');const j=s.indexOf('\"surface\": 6',i);if(i<0||j<0||j-i>80)throw 'miss';fs.writeFileSync(f,s.slice(0,j)+'\"surface\": 0'+s.slice(j+12));console.log('patched tw_m_platform~w surface 6 -> 0')" $F
echo "== B tw_m_platform~w as grass"; ONLY=STRIP timeout 2400 node tools/_unify_check.js 2>&1 | grep -E "STRIP|GATE" | cut -c1-400
cp ../twski_master.json $F
