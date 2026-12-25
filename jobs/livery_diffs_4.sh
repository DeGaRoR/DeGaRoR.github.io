#!/bin/bash
# livery-diffs-4 (* Livery, 25 Dec): livery-diffs-3 found the push-pull's cooling.headsOut/headsAll first move at
# c3c35c5d26 = "hp-test-3: merge the hp-test gate tree (73ecdd7c5)", first parent 8dec759d6 (clean). This bisects INSIDE
# that tree with git bisect (merges handled by git): good = 8dec759d6, bad = 73ecdd7c5. Predicate at each commit: built,
# caches OFF, the push-pull fixture PINNED to brutus-1 88761dc5a, savedvsload.js -> any cooling.heads row = bad.
# Then the direct A/B on the commit it names (its first parent vs it), and on width-1-2 a33c587282 (the suspect).
# Never commits; writes only ci/livery-diffs-4/. Usage from the repo root, on claude/livery-jobs: bash jobs/livery_diffs_4.sh
set -u
REPO=$(pwd); J=$REPO/jobs; OUT=$REPO/ci/livery-diffs-4; mkdir -p "$OUT"; LOG=$OUT/summary.txt
M=88761dc5ad6603124e130cdbaa07d5c7babbafe1
FX=tools/fixtures/test_copies; PP=$FX/build_v10_engcfg_pushpull_2026-10-22.json
export FLYDIY_PROCURE_NOCACHE=1 FLYDIY_JOIN_NOCACHE=1
git fetch -q origin claude/a0-brutus-1 master || true
[ "$(git rev-parse --is-shallow-repository)" = true ] && { git fetch -q --unshallow origin || echo "UNSHALLOW FAILED" >> "$LOG"; }
echo "livery-diffs-4: caches OFF; push-pull fixture PINNED to $M; bisect good 8dec759d6, bad 73ecdd7c5" > "$LOG"
git fetch -q origin "$M" 2>/dev/null || true
git show "$M:flyDiy/$PP" > "$OUT/pinned_pushpull.json" || echo "PIN FAILED" >> "$LOG"
WT=$REPO/../livery-diffs4-wt
G=$(git rev-parse 8dec759d6^{commit}); B=$(git rev-parse 73ecdd7c5^{commit})
[ -d "$WT" ] || git worktree add -q --detach "$WT" "$G"
# the predicate, run by git bisect inside the worktree: 0 clean, 1 heads moved, 125 cannot tell
cat > "$OUT/pred.sh" <<EOF
#!/bin/bash
cd "$WT" || exit 125
git clean -fdq flyDiy; rm -rf flyDiy/tools/.joincache
h=\$(git rev-parse HEAD)
(cd flyDiy && node tools/build.js > "$OUT/build_\${h:0:10}.log" 2>&1) || { echo "PRED \${h:0:10} BUILD FAILED (skip)" >> "$LOG"; git checkout -q -f -- .; exit 125; }
cp "$OUT/pinned_pushpull.json" "flyDiy/$PP"
(cd flyDiy && timeout 600 node --max-old-space-size=4096 "$J/savedvsload.js" "$WT/flyDiy" "$PP" > "$OUT/B_\${h:0:10}.txt" 2>&1)
git checkout -q -f -- .
n=\$(grep -c "cooling.heads" "$OUT/B_\${h:0:10}.txt")
grep -q "differences" "$OUT/B_\${h:0:10}.txt" || { echo "PRED \${h:0:10} NO VERDICT (skip)" >> "$LOG"; exit 125; }
echo "PRED \${h:0:10} heads-rows \$n  \$(git log -1 --format=%s HEAD | cut -c1-120)" >> "$LOG"
[ "\$n" = "0" ] && exit 0 || exit 1
EOF
chmod +x "$OUT/pred.sh"
cd "$WT"
git bisect reset -q 2>/dev/null; git bisect start -q "$B" "$G" && git bisect run "$OUT/pred.sh" > "$OUT/bisect_run.log" 2>&1
FIRST=$(git bisect view --format=%H 2>/dev/null | head -1)
grep -E "is the first bad commit" -A3 "$OUT/bisect_run.log" >> "$LOG"
FB=$(grep -oE "^[0-9a-f]{40} is the first bad commit" "$OUT/bisect_run.log" | cut -c1-40)
git bisect log > "$OUT/bisect_log.txt" 2>&1; git bisect reset -q 2>/dev/null
cd "$REPO"
echo "FIRST BAD: ${FB:-none found}" >> "$LOG"
# the direct A/B: the named commit's first parent vs it, and width-1-2 the same way
ab() {
  local c=$1 p
  p=$(git rev-parse "$c^1" 2>/dev/null) || { echo "AB $c: no parent" >> "$LOG"; return; }
  for s in "$p" "$c"; do
    cd "$WT" && git checkout -q -f --detach "$s" && cd "$REPO"
    bash "$OUT/pred.sh"; echo "AB $(git rev-parse --short=10 $c) side $(git rev-parse --short=10 $s) exit $?" >> "$LOG"
  done
}
[ -n "${FB:-}" ] && ab "$FB"
ab a33c587282
echo "livery-diffs-4 DONE" >> "$LOG"
cat "$LOG"
