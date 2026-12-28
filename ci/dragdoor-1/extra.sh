# (run from flyDiy/ by run.sh; OUT is set) 1: the selftest; 2: the ISOLATING census - JOINPARITY on the RC's own built tree f408d481e1 (live without this commit)
node tools/_joinparity_check.js --selftest > "$OUT/selftest.log" 2>&1; echo "SELFTEST exit $?"; grep -E "^GATE|FAIL|ok|selftest" "$OUT/selftest.log" | cut -c1-300 | tail -20
RC="$OUT/rc-tree"; git worktree add -q --detach "$RC" f408d481e1c6ab3785d65ce3eecd32ec49349f59 && ( cd "$RC/flyDiy" && node tools/run_gates.js --no-build --jobs=1 --verbose --only=JOINPARITY > "$OUT/rc_JOINPARITY.log" 2>&1; echo "RC JOINPARITY exit $?" )
grep -E "^GATE JOINPARITY|^\s+FAIL|rogue|_dragpause" "$OUT/rc_JOINPARITY.log" | cut -c1-300 | head -30
git worktree remove --force "$RC"
