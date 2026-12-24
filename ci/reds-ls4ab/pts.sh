#!/bin/bash
# REDS probe (never to land): the LS4-alike alone at given commits (built here). OUT=ci/<id> PTS="<sha> ..." bash /tmp/pts.sh
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"
for s in $PTS; do git checkout -q --detach $s || { echo "$s CHECKOUT FAIL" >> "$O/run.txt"; continue; }
  (cd flyDiy && node tools/build.js > "$O/build_$s.log" 2>&1; b=$?; node tools/_arch_check.js --only=ls4 > "$O/ls4_$s.log" 2>&1; echo "$s build $b arch exit $? | $(git log -1 --format='%ad %s' --date=short | cut -c1-100)" >> "$O/run.txt")
  grep -hE "LS4-alike: the circuit|s  [a-z-]+  " "$O/ls4_$s.log" | sed "s/^/  $s /" >> "$O/run.txt"
  git checkout -q -- flyDiy; git clean -qfd flyDiy
done
echo "END 0" >> "$O/run.txt"
