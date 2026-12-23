#!/bin/bash
# REDS (never to land): WS-576 probe 2 - is the 9-red count the GAME's or the PROBE's? The first probe flew gameSpecFull of
# a FRESH designBake, without the drawn tail's rows this gate writes in (TH.tailApply). Here: ARCHETYPES on
# (1) gameSpecFull of the tailed spec (ARCH_GAMETAIL), and the three specs per card dumped (design / game0 / gameT) and
# diffed field by field. Master 30bc6dbc9's built files. Run from the repo root: OUT=ci/<id> bash ci/reds-ws576/run2.sh
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O/dump"; cd flyDiy
echo "HEAD $(git rev-parse HEAD)" >> "$O/run.txt"
ARCH_ALLGAME=1 ARCH_GAMETAIL=1 ARCH_DUMP="$O/dump" node tools/run_gates.js --no-build --jobs=2 --verbose --only=ARCHETYPES > "$O/gameT.log" 2>&1; echo "gameT exit $?" >> "$O/run.txt"
echo "== gameT verdicts and FAIL rows" >> "$O/run.txt"
grep -hE "^GATE ARCHETYPES|^\s+FAIL " "$O/gameT.log" | sort >> "$O/run.txt"
for f in "$O"/dump/*_design.json; do k=$(basename "$f" _design.json)
  { echo "######## $k  design vs game0 (fresh designBake's birth)"; node "$R/ci/reds-ws576/diff.js" "$f" "$O/dump/${k}_game0.json"
    echo "######## $k  design vs gameT (the tailed spec's birth)";   node "$R/ci/reds-ws576/diff.js" "$f" "$O/dump/${k}_gameT.json"; } >> "$O/diffs.txt" 2>&1
done
echo "== diff line counts per card (game0 / gameT)" >> "$O/run.txt"
awk '/^######## /{k=$2; w=($5=="game0")?"g0":"gT"; next} {n[k" "w]++} END{for (x in n) print x, n[x]}' "$O/diffs.txt" | sort >> "$O/run.txt"
echo "END 0" >> "$O/run.txt"
