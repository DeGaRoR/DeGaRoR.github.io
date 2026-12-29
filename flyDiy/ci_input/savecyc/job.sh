#!/usr/bin/env bash
# ci input savecyc-1 (not for merging; A0 27 Dec): does a save give back its own input, every listed card, both anchors.
# Tree = master d33acdc92a + this folder. From flyDiy/: bash ci_input/savecyc/job.sh <out> <k> <n> [card]   (shard k of n, 1-based)
# savecyc-2: a 4th argument names ONE card (C-IYUK: builds/player/beaver_c-iyuk_2026-12-10.json, the card only, never the log): job.sh <out> 1 1 <card>
OUT=${1:?out}; K=${2:?k}; N=${3:?n}; export SAVECYC_ONLY=${4:-}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
st "HEAD $(git rev-parse HEAD), shard $K of $N${SAVECYC_ONLY:+, one card $SAVECYC_ONLY}"
node tools/build.js > "$OUT/build.txt" 2>&1; st "build exit $?"
node --max-old-space-size=6144 ci_input/savecyc/census.js "$K" "$N" "$OUT/census_$K.jsonl" > "$OUT/census_$K.txt" 2>&1; st "census exit $?"
{ echo "DONE savecyc-1 shard $K of $N"; cat "$OUT/steps.txt"; echo
  echo "== classes (fus / cowl)"; grep -oE "fus [A-Z0-9]+|cowl [A-Z0-9]+" "$OUT/census_$K.txt" | sort | uniq -c
  echo "== every card not STABLE, or with an error"; grep " | " "$OUT/census_$K.txt" | grep -vE "fus STABLE \([0-9]+/-\) \| cowl (STABLE \([0-9]+/-\)|-) \| [0-9]+ s$" | cut -c1-400
  echo "== the save lists of those"; node -e 'for (const l of require("fs").readFileSync(process.argv[1],"utf8").split("\n").filter(Boolean)) { const r = JSON.parse(l); for (const a of ["fus","cowl"]) if (r[a] && r[a].cls !== "STABLE") console.log(r.file, a, r[a].cls, JSON.stringify(r[a].save1).slice(0,600), "| gear1", r[a].gear1, "gear2", r[a].gear2); }' "$OUT/census_$K.jsonl"
  echo DONE-SUM; } > "$OUT/summary.txt"
