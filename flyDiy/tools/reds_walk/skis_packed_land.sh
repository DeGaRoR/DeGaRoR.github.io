#!/bin/bash
# REDS walk printer: GATE SKISARDENT's packed-snow landing (the PC-6 on wheel-skis, mt_strip) - the end phase, OVER / BREAK,
# and the first yield's speed in a coarse band (15 Nov re-pin: the slide met the bank past the top end at 1.1 m/s;
# master 8 Dec: ~13.5 m/s). Between ONE-CESSNA a052552dd and hotfix 63 0a9df5173 the tool looked for the card in
# fixtures/skis while it lived in fixtures/test_copies: the card is copied there for the run and removed after.
F=tools/fixtures/skis/pc6_skis.json; made=0
if [ ! -f "$F" ] && [ -f tools/fixtures/test_copies/pc6_skis.json ]; then mkdir -p tools/fixtures/skis; cp tools/fixtures/test_copies/pc6_skis.json "$F"; made=1; fi
node tools/_skis_ardent.js --case skis_packed --legs land --persona expert 2>/dev/null | grep '^ARDENT ' | head -1 | sed 's/^ARDENT //' | node -e "
let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{const r=JSON.parse(s),y=r.firstYield,D=r.damage||{};
const b=y?(y.V<3?'yield<3':(y.V<8?'yield3-8':'yield>=8')):'noyield';
console.log([r.phase,D.over?'OVER':'',D.breaks?'BREAK':'',b].filter(Boolean).join(' '));}catch(e){console.log('ERR');}});"
if [ $made = 1 ]; then rm -f "$F"; rmdir tools/fixtures/skis 2>/dev/null; fi
exit 0
