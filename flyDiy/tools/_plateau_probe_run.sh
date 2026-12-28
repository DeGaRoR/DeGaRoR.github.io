#!/bin/bash
# _plateau_probe_run.sh <outdir> [--soft] - the Plateau C172 departure in the page on RETRO's saved settings, then with ONE of Gamer's
# dials over it each time (forest density 160, ground cover full, scenery full, canopy on), then all four (WS-811; tools/_plateau_probe.js).
# Which dial turns the take-off way round is the source the runway model must not read. Run from flyDiy/ on a Chromium worker. No build.
set -u
OUT=${1:?usage: _plateau_probe_run.sh <outdir> [--soft]}; shift; mkdir -p "$OUT"
cd "$(dirname "$0")/.."
G=tools/fixtures/gfx_retro_base.json
run() { local N=$1 S=$2; echo "$(date +%T) plateau $N start ($S)"
  node tools/_plateau_probe.js --gfxfile=$G ${S:+--set=$S} --out="$OUT/plateau_$N.json" --cap=1500 --max=480 "$@" > "$OUT/plateau_$N.txt" 2>&1
  echo "$(date +%T) plateau $N exit $? | $(grep '^PROBE SUMMARY' "$OUT/plateau_$N.txt" | cut -c1-400)"; }
EXTRA=("$@")
for row in "retro:" "density160:density=160" "coverfull:cover=full" "sceneryfull:scenery=full" "canopyon:canopy=on" "all4:density=160,cover=full,scenery=full,canopy=on"; do
  N=${row%%:*}; S=${row#*:}; run "$N" "$S" "${EXTRA[@]}"
done
