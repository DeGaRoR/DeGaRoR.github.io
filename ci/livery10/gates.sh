#!/usr/bin/env bash
# LIVERY-10's node gates, from the repo root: bash ci/livery10/gates.sh <out dir>   (this tree built first)
OUT=$(mkdir -p "${1:?out dir}" && cd "$1" && pwd)
node flyDiy/tools/_livery10_check.js --verbose > "$OUT/livery10.log" 2>&1; echo "livery10 exit $?" > "$OUT/gates_parts.txt"
cd flyDiy && node tools/run_gates.js --no-build --jobs=1 --verbose --only=LIVERY10,LIVERY,LIVERYREACH,LIVERYFRAME,LIVERYSET,LIVERYTEXT,LIVERYSTICKERS,LIVERYSTROKE,FLOATLETTERS,SKINMAT,BENCH,PARTS,DESIGN,UISMOKE,EDBUGS,SAVE,HISTORY > "$OUT/gates.log" 2>&1; echo "gates exit $?" >> "$OUT/gates_parts.txt"
