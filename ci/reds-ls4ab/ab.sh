#!/bin/bash
# REDS probe (never to land): ARCHETYPES' LS4-alike alone (_arch_check --only=ls4) on A = 3b 30bc6dbc9 (built) and
# B = Deform's WS-558 bf0d329b7 (built here, never committed). Run from the repo root: OUT=ci/<id> bash /tmp/ab.sh
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"
for side in A:30bc6dbc9 B:bf0d329b7b; do n=${side%%:*}; s=${side#*:}
  git checkout -q --detach $s && echo "$n HEAD $(git rev-parse HEAD)" >> "$O/run.txt"
  (cd flyDiy && node tools/build.js > "$O/build_$n.log" 2>&1; echo "$n build exit $?" >> "$O/run.txt"
   node tools/_arch_check.js --only=ls4 > "$O/ls4_$n.log" 2>&1; echo "$n arch exit $?" >> "$O/run.txt")
  grep -hE "LS4-alike|s  [a-z-]+  " "$O/ls4_$n.log" | sed "s/^/$n /" >> "$O/run.txt"
  git checkout -q -- flyDiy; git clean -qfd flyDiy
done
echo "END 0" >> "$O/run.txt"
