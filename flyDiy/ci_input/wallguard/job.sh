#!/usr/bin/env bash
# ci input wallguard-1: the sliver guard's proof. From flyDiy/ of a checkout of this branch: bash ci_input/wallguard/job.sh <out>
#  (1) the unsized metal trunk-2.5, ride vs noride, the mirror on EVERY member (DMGWALL_MIRROR=all) - run.sh as wallride-u1
#  (2) the mirror's worst places on members 0-1 (wallmirror's dump, now with the guard)
#  (3) GATE DMGWALL, DMGSKINGPU, DMGSKIN
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
DMGWALL_MIRROR=all bash ci_input/dmgwall_ride/job.sh "$OUT/res" unsized; echo "unsized exit $?" >> "$OUT/steps.txt"
bash ci_input/wallmirror/job.sh "$OUT/wm"; echo "wallmirror exit $?" >> "$OUT/steps.txt"
bash ci_input/dmgwall_ride/job.sh "$OUT/res" gates; echo "gates exit $?" >> "$OUT/steps.txt"
