#!/bin/bash
# REDS (never to land): gates on p vs m, each built (testing only, never committed); every FAIL / REGRESSED row by name,
# split p-only / m-only / both. Copy out first (it checks out other commits):
#   cp ci/reds-pvm/pvm.sh /tmp/pvm.sh && P=<sha> M=<sha> GATES=A,B OUT=ci/<id> bash /tmp/pvm.sh
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"
git fetch -q origin "$P" "$M" 2>/dev/null || git fetch -q origin 2>/dev/null || true
side() { # $1 = name, $2 = sha
  cd "$R"; git checkout -q --detach "$2" && echo "$1 HEAD $(git rev-parse HEAD)" >> "$O/run.txt"; cd flyDiy
  node tools/build.js > "$O/build_$1.log" 2>&1; echo "$1 build exit $?" >> "$O/run.txt"
  node tools/run_gates.js --no-build --jobs=2 --verbose --only="$GATES" > "$O/gates_$1.log" 2>&1; echo "$1 gates exit $?" >> "$O/run.txt"
  grep -hE "^GATE [A-Z0-9-]+:" "$O/gates_$1.log" | sed "s/^/$1 /" >> "$O/run.txt"
  grep -hE "^\s*(FAIL|REGRESSED)\b" "$O/gates_$1.log" | sed -E 's/^\s+//; s/[0-9]+(\.[0-9]+)? ?(ms|s)\b//g' | sort -u > "$O/rows_$1.txt"
  cd "$R"; git checkout -q -- flyDiy; git clean -qfd flyDiy
}
side p "$P"
side m "$M"
{ echo "== p-only"; comm -23 "$O/rows_p.txt" "$O/rows_m.txt"
  echo "== m-only"; comm -13 "$O/rows_p.txt" "$O/rows_m.txt"
  echo "== both";   comm -12 "$O/rows_p.txt" "$O/rows_m.txt"; } >> "$O/run.txt"
echo "END 0" >> "$O/run.txt"
