#!/bin/bash
# REDS (never to land): WS-576's count - GATE ARCHETYPES as committed (designBake) vs every card through gameSpecFull
# (ARCH_ALLGAME=1), on master 30bc6dbc9's built files + the LS4 winch row. Run from the repo root: OUT=ci/<id> bash ci/reds-ws576/run.sh
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"; cd flyDiy
echo "HEAD $(git rev-parse HEAD)" >> "$O/run.txt"
node tools/run_gates.js --no-build --jobs=2 --verbose --only=ARCHETYPES > "$O/design.log" 2>&1; echo "design exit $?" >> "$O/run.txt"
ARCH_ALLGAME=1 node tools/run_gates.js --no-build --jobs=2 --verbose --only=ARCHETYPES > "$O/game.log" 2>&1; echo "game exit $?" >> "$O/run.txt"
for s in design game; do echo "== $s" >> "$O/run.txt"; grep -hE "^\s+(ok|FAIL)\s+.*(circuit completes|full stop|clears it)|^GATE ARCHETYPES" "$O/$s.log" | sort >> "$O/run.txt"; done
echo "END 0" >> "$O/run.txt"
