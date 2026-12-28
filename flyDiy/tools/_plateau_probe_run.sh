#!/bin/bash
# _plateau_probe_run.sh <outdir> [--soft] - the Plateau C172 departure in the page twice, GAMER then RETRO (WS-811; tools/_plateau_probe.js).
# Run from the repo's flyDiy/ folder on a Chromium worker. No build: the commit adds tools only, the built game is the live one.
set -u
OUT=${1:?usage: _plateau_probe_run.sh <outdir> [--soft]}; shift; mkdir -p "$OUT"
cd "$(dirname "$0")/.."
for G in gamer retro; do
  echo "$(date +%T) plateau $G start"
  node tools/_plateau_probe.js --gfx=$G --out="$OUT/plateau_$G.json" --cap=900 --max=480 "$@" > "$OUT/plateau_$G.txt" 2>&1
  echo "$(date +%T) plateau $G exit $? | $(grep '^PROBE SUMMARY' "$OUT/plateau_$G.txt" | cut -c1-400)"
done
