#!/bin/bash
# REDS for * Pilot (never to land): WS-565's fix p (claude/ws565-slip-1) vs master m, each built (testing only, never
# committed): ARCHETYPES on both, _arch_check --only=caravan on p, then PILOT, APPROACH, WS109, NINESTRIPS on p and on m.
# Copy out first (it checks out other commits): cp ci/reds-ws565/run.sh /tmp/ws565.sh && OUT=ci/ws565-g1 bash /tmp/ws565.sh
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"
P=94de2e1c1ca2f98a916e80bb881d6e9527fed7e3; M=30bc6dbc9c454b9a806e1f44de43fb22984d394e
git fetch -q origin claude/ws565-slip-1 2>/dev/null || true
side() { # $1 = name, $2 = sha, $3 = gates
  cd "$R"; git checkout -q --detach "$2" && echo "$1 HEAD $(git rev-parse HEAD)" >> "$O/run.txt"; cd flyDiy
  node tools/build.js > "$O/build_$1.log" 2>&1; echo "$1 build exit $?" >> "$O/run.txt"
  node tools/run_gates.js --no-build --jobs=2 --verbose --only=$3 > "$O/gates_$1_${4:-a}.log" 2>&1; echo "$1 gates($3) exit $?" >> "$O/run.txt"
  grep -hE "^GATE [A-Z0-9-]+:" "$O/gates_$1_${4:-a}.log" | sed "s/^/$1 /" >> "$O/run.txt"
  cd "$R"; git checkout -q -- flyDiy; git clean -qfd flyDiy
}
side p $P ARCHETYPES a
cd "$R"; git checkout -q --detach $P; cd flyDiy; node tools/build.js > /dev/null 2>&1; timeout 2400 node tools/_arch_check.js --only=caravan > "$O/caravan_p.log" 2>&1; echo "p caravan exit $?" >> "$O/run.txt"; grep -E "FAIL|ok .*circuit|full stop" "$O/caravan_p.log" | sed 's/^/p caravan /' >> "$O/run.txt"; cd "$R"; git checkout -q -- flyDiy; git clean -qfd flyDiy
side m $M ARCHETYPES a
side p $P PILOT,APPROACH,WS109,NINESTRIPS b
side m $M PILOT,APPROACH,WS109,NINESTRIPS b
echo "END 0" >> "$O/run.txt"
