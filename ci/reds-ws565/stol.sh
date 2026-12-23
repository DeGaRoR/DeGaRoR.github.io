#!/bin/bash
# REDS for * Pilot (never to land): WS-565's STOL line - GATE STOL on the fix p (claude/ws565-slip-1) and on master m,
# each built (testing only, never committed). Copy out first (it checks out other commits):
#   cp ci/reds-ws565/stol.sh /tmp/ws565s.sh && OUT=ci/ws565-stol bash /tmp/ws565s.sh
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"
P=94de2e1c1ca2f98a916e80bb881d6e9527fed7e3; M=30bc6dbc9c454b9a806e1f44de43fb22984d394e
git fetch -q origin claude/ws565-slip-1 2>/dev/null || true
side() { # $1 = name, $2 = sha
  cd "$R"; git checkout -q --detach "$2" && echo "$1 HEAD $(git rev-parse HEAD)" >> "$O/run.txt"; cd flyDiy
  node tools/build.js > "$O/build_$1.log" 2>&1; echo "$1 build exit $?" >> "$O/run.txt"
  node tools/run_gates.js --no-build --jobs=2 --verbose --only=STOL > "$O/stol_$1.log" 2>&1; echo "$1 STOL exit $?" >> "$O/run.txt"
  grep -hE "^GATE [A-Z0-9-]+:" "$O/stol_$1.log" | sed "s/^/$1 /" >> "$O/run.txt"
  cd "$R"; git checkout -q -- flyDiy; git clean -qfd flyDiy
}
side p $P
side m $M
echo "END 0" >> "$O/run.txt"
