#!/bin/bash
# certattach part 2 (bits, clean env, card and master side by side) then 3a (FLYDIY_CERT=1, card)
W=/tmp/claude-0/s/508612108181/scratchpad; L=$W/ca
unset FLYDIY_CERT FLYDIY_CERT_STRICT FLYDIY_CERT_CACHE
env | grep FLYDIY > $L/env_bits.txt; echo "(end)" >> $L/env_bits.txt
date -u +%FT%TZ > $L/bits_start.txt
( cd $W/ca_card/flyDiy && { time node tools/tour_real_node.js --root $W/ca_card --build builds/cub_2026-09-20_corrected.json --order HOME,HOME --damage 1 --out $L/tour_card.json ; } > $L/tour_card.log 2>&1; echo $? > $L/tour_card_exit.txt ) &
( cd $W/ca_M/flyDiy && { time node tools/tour_real_node.js --root $W/ca_M --build builds/cub_2026-09-20_corrected.json --order HOME,HOME --damage 1 --out $L/tour_master.json ; } > $L/tour_master.log 2>&1; echo $? > $L/tour_master_exit.txt ) &
wait
date -u +%FT%TZ > $L/bits_end.txt
( cd $W/ca_card/flyDiy && { time env FLYDIY_CERT=1 node tools/tour_real_node.js --root $W/ca_card --build builds/cub_2026-09-20_corrected.json --order HOME,HOME --damage 1 --out $L/tour_card_cert.json ; } > $L/tour_card_cert.log 2>&1; echo $? > $L/tour_card_cert_exit.txt )
date -u +%FT%TZ > $L/cert_end.txt
echo done > $L/bits_done.txt
