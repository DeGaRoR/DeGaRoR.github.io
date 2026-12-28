# from flyDiy/ with OUT set: the isolating half - GATE POD alone on mount-1's PARENT 2447f1459d (spawngrace-3, d33 + no MOUNT-2), built in its own worktree
R=$(git rev-parse --show-toplevel); P=$(dirname "$R")/pod-parent-2447
[ -d "$P" ] || git -C "$R" worktree add -q --detach "$P" 2447f1459d || { echo "NO PARENT WORKTREE"; exit 3; }
echo "parent HEAD $(git -C "$P" rev-parse --short=10 HEAD)"
( cd "$P/flyDiy" && rm -rf tools/.joincache && node tools/build.js > "$OUT/build_parent.txt" 2>&1; echo "parent build exit $?"; node tools/run_gates.js --no-build --jobs=1 --verbose --only=POD > "$OUT/POD_parent.log" 2>&1; echo "parent POD exit $?" )
grep -E "^\s*FAIL|^GATE POD" "$OUT/POD_parent.log" | cut -c1-260
echo "== this tree (MOUNT-2) POD rows"; grep -E "^\s*FAIL|^GATE POD|twinf" "$OUT/gates/POD.log" | cut -c1-260
