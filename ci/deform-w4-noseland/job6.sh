#!/bin/bash
W=/tmp/claude-0/s/508612108181/scratchpad; L=$W/logs
G=DMGSCAR,DMGGEAR,DMGNOSE,DMGNOSEOVER,DMGTYRE,GEAR,GEARFALL,WILGAGEAR,STOL,PILOT,PILOTACT,PILOTCANFLY,TAXICLEAR,ONEWAYLAND,PILOTMATRIX
date -u +%FT%TZ > $L/n_card_start.txt
cd $W/n_card/flyDiy && { time node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --only=$G ; } > $L/card_run.log 2>&1; echo $? > $L/n_card_exit.txt
date -u +%FT%TZ > $L/n_card_end.txt
cd $W/n_master/flyDiy && { time node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --only=$G ; } > $L/master_run.log 2>&1; echo $? > $L/n_master_exit.txt
date -u +%FT%TZ > $L/n_master_end.txt
cd $W/n_card/flyDiy && { time node tools/_dmg_scar_check.js --selftest ; } > $L/card_scar_selftest.log 2>&1; echo $? > $L/n_self_exit.txt
date -u +%FT%TZ > $L/n_self_end.txt
echo done > $L/n_all_done.txt
