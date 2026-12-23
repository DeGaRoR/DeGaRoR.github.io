#!/bin/bash
# REDS WS-582 split (never to land), A0 23 Dec: ddmin over the fields the game birth rewrites - DA62 + Twin bush first, their sets
# tried on the other red cards + 2 controls, then the other four split on their own. Master 30bc6dbc9's built files.
# Run from the repo root: OUT=ci/<id> bash ci/reds-ws576/run4.sh
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"
echo "HEAD $(git rev-parse HEAD)" >> "$O/run.txt"
node ci/reds-ws576/split.js "$O/a" da62,twinBush --cross=pushPull,skymaster,mw5,pittsAlike,p38,fourEngine > "$O/a.log" 2>&1; echo "split a exit $?" >> "$O/run.txt"
cat "$O/a/split.txt" >> "$O/run.txt" 2>/dev/null
node ci/reds-ws576/split.js "$O/b" pushPull,skymaster,mw5,pittsAlike > "$O/b.log" 2>&1; echo "split b exit $?" >> "$O/run.txt"
cat "$O/b/split.txt" >> "$O/run.txt" 2>/dev/null
echo "END 0" >> "$O/run.txt"
