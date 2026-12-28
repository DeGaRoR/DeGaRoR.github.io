#!/bin/bash
# openorder-ab PART B (WORKER-2): ci/openorder-ab/run.sh (6b6a03dab) line for line, cut after "one A" because A and B together may outlast the 2-hour cap of one task here.
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"; R="$PWD"
one() { # $1 label, $2 tree root
  ( cd "$2/flyDiy" || exit 2
    sed 's/job\.gate\.timeout || 1800_000/10800_000/' tools/run_gates.js > tools/run_gates_long.js
    if cmp -s tools/run_gates.js tools/run_gates_long.js; then echo "$1 LONG-CAP SED MISSED" >> "$S"; exit 9; fi
    T0=$(date +%s); node tools/build.js > "$OUT/build_$1.txt" 2>&1; echo "$1 BUILD | exit $? | $(( $(date +%s)-T0 )) s" >> "$S"
    T0=$(date +%s); node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=OPENORDER > "$OUT/OPENORDER_$1.log" 2>&1; E=$?
    echo "$1 OPENORDER | exit $E | $(( $(date +%s)-T0 )) s | $(grep -E '^GATE OPENORDER' "$OUT/OPENORDER_$1.log" | tr '\n' ';')" >> "$S"
    grep -E "^--- shard|^OPENORDER +(PASS|FAIL)" "$OUT/OPENORDER_$1.log" | sed "s/^/$1 /" >> "$S"
    rm -f tools/run_gates_long.js; git checkout -q -- . 2>/dev/null )
}
B="$R/../wt-openorder-rc"; git worktree remove --force "$B" 2>/dev/null
git cat-file -e 933949d59208e159e22d00184c81f5546a013b74^{commit} 2>/dev/null || git fetch -q origin 933949d59208e159e22d00184c81f5546a013b74 || git fetch -q origin master
if git worktree add -q --detach "$B" 933949d59208e159e22d00184c81f5546a013b74; then one B "$B"; git worktree remove --force "$B"; else echo "B WORKTREE FAIL" >> "$S"; fi
sed -i 's/^RUNNING openorder-ab/RAN openorder-ab/' "$S"; echo "DONE openorder-ab" >> "$S"

