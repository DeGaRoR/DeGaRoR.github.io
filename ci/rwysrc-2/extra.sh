timeout 1800 node tools/_rwysrc_check.js --show > "$OUT/rwysrc_show.txt" 2>&1; echo "SHOW exit $?"; tail -3 "$OUT/rwysrc_show.txt"
timeout 1800 node tools/_rwysrc_check.js --selftest > "$OUT/rwysrc_selftest.txt" 2>&1; echo "SELFTEST exit $?"; tail -3 "$OUT/rwysrc_selftest.txt"
timeout 900 node tools/_rwycone_census.js > "$OUT/rwycone.txt" 2>&1; echo "RWYCONE exit $?"; grep -c MATTERS "$OUT/rwycone.txt"
