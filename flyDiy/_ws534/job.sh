#!/usr/bin/env bash
# WS-534 cabin car park (WIP, never lands): run from the repo root on claude/garage-car-5. $1 = the job id.
# 1 draft a79 into the record -> commit (data); 2 the four cooks -> commit (baked); push claude/garage-car-5-cooked;
# 3 World's gates + DRIVE-TRIP + DRIVETRAFFIC on that tip, and the same World gates on origin/master for the table;
# 4 a drive HOME -> 'P the trapper cabin' (node), its log.
set -u; ID=${1:-ws534-cabin}; OUT=ci/$ID; mkdir -p $OUT
cd flyDiy
node _ws534/cabin_lot.js > ../$OUT/draft.txt 2>&1 || { echo "DRAFT FAILED"; cat ../$OUT/draft.txt; exit 1; }
node _ws534/drive_cabin.js > ../$OUT/drive.txt 2>&1; echo "drive exit $?" >> ../$OUT/drive.txt
git rm -rq _ws534
git add tools/fixtures/island_jolene.json
git commit -qm "WS-534 data: the trapper cabin's car park a79 (an area off r47's edge by s42, a23's form, named) - the van's destination 'P the trapper cabin'

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
( node tools/map_bake.js && node tools/premises_cook.js --island jolene && node tools/town_kit.js --table && node tools/city_cook.js --island jolene ) > ../$OUT/cook.txt 2>&1; echo "cook exit $?" >> ../$OUT/cook.txt
git add -A media src/core src/viewer/map_pack.js tools 2>/dev/null
git commit -qm "WS-534 (baked): the island re-cooked with the trapper cabin's car park a79

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git log --oneline -3 > ../$OUT/commits.txt
