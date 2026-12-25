#!/usr/bin/env bash
# ci input wallride-1: the whole proof job on one worker. From the repo root of a checkout of this branch:
#   bash flyDiy/ci_input/dmgwall_ride/job.sh <resultsdir> <sized|unsized|gates>
# sized / unsized: run.sh's 24 + 24 members into <resultsdir>/<S|U>/ (summary.txt there); gates: GATE DMGWALL, DMGSKINGPU,
# DMGSKIN on this tree (the card as committed), each log whole into <resultsdir>/gates/
set -u
RES=${1:?resultsdir}; WHAT=${2:?sized|unsized|gates}; mkdir -p "$RES"; RES=$(cd "$RES" && pwd)
cd "$(dirname "$0")/../.." || exit 9
case $WHAT in
  sized) bash ci_input/dmgwall_ride/run.sh "$RES/S" sized all ;;
  unsized) bash ci_input/dmgwall_ride/run.sh "$RES/U" unsized all ;;
  gates) git checkout -- builds/cessna172r_2026-11-08.json; node tools/build.js > "$RES/gates_build.txt" 2>&1; mkdir -p "$RES/gates"
    for G in DMGWALL DMGSKINGPU DMGSKIN; do node tools/run_gates.js --only=$G --jobs=1 > "$RES/gates/$G.txt" 2>&1; echo "$G exit $?" >> "$RES/gates/verdicts.txt"; grep -E "^GATE |PASS|FAIL" "$RES/gates/$G.txt" | tail -3 >> "$RES/gates/verdicts.txt"; done ;;
esac
git checkout -- builds/cessna172r_2026-11-08.json
