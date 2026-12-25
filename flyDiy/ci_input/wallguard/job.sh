#!/usr/bin/env bash
# ci input wallguard-2: the h_min/|offset| sliver guard's proof on 4b-2b (the physics release's Cessna card, sized as committed).
# From flyDiy/ of a checkout of this branch: bash ci_input/wallguard/job.sh <out>
#  (1) sized (the card as committed): ride vs noride, 24 + 24, the mirror on EVERY member, guard counts + q histogram
#  (2) unsized: the same
#  (3) the mirror's worst places (fresh CPU vs W vs mirror, q, weight): trunk-2.5 members 0-1 and trunk-0, sized
#  (4) GATE DMGWALL, DMGSKINGPU, DMGSKIN
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
DMGWALL_MIRROR=all bash ci_input/dmgwall_ride/job.sh "$OUT/res" sized; echo "sized exit $?" >> "$OUT/steps.txt"
DMGWALL_MIRROR=all bash ci_input/dmgwall_ride/job.sh "$OUT/res" unsized; echo "unsized exit $?" >> "$OUT/steps.txt"
WM_SIZED=1 bash ci_input/wallmirror/job.sh "$OUT/wm25"; echo "wallmirror trunk-2.5 exit $?" >> "$OUT/steps.txt"
WM_SIZED=1 WM_CASES=trunk-0 bash ci_input/wallmirror/job.sh "$OUT/wm0"; echo "wallmirror trunk-0 exit $?" >> "$OUT/steps.txt"
bash ci_input/dmgwall_ride/job.sh "$OUT/res" gates; echo "gates exit $?" >> "$OUT/steps.txt"
