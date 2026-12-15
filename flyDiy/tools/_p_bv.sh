#!/bin/bash
# from flyDiy/, after the build. The official Beaver and the new-aeroplane one: limits as they are, then widened (tail post 8.00 m, cabin 2.00 m)
O=tools/_p_bv_out; mkdir -p $O; N="node --max-old-space-size=4096 tools/_p_bvcut.js tools"; B=builds/player/beaver_2026-12-04.json
$N $B official-cut > $O/official_cut.log 2>&1; $N $B official-cut-max max > $O/official_cut_max.log 2>&1; $N tile tile > $O/tile.log 2>&1
cp tools/flight_core.js tools/_p_core_keep.js
node -e "const fs=require('fs'),p='tools/flight_core.js';let s=fs.readFileSync(p,'utf8');for(const [a,b] of [[\"'cabin.h':       { def: null, clamp: [0.75, 1.45]\",\"'cabin.h':       { def: null, clamp: [0.75, 2.00]\"],[\"'fuselage.tailArm':     { def: null, clamp: [2.00, 6.50]\",\"'fuselage.tailArm':     { def: null, clamp: [2.00, 8.00]\"]]){if(s.split(a).length!==2)throw new Error('not once: '+a);s=s.replace(a,b);}fs.writeFileSync(p,s);"
$N $B official-full > $O/official_full.log 2>&1; $N $B official-full-max max > $O/official_full_max.log 2>&1
cp tools/_p_core_keep.js tools/flight_core.js; cat $O/*.log
