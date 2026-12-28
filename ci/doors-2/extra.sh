# the JOINPARITY selftest on the two doors together
node tools/_joinparity_check.js --selftest > "$OUT/selftest.log" 2>&1; echo "SELFTEST exit $?"; grep -E "^GATE|FAIL|selftest" "$OUT/selftest.log" | cut -c1-300 | tail -20
