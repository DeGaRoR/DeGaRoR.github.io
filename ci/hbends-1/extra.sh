cd flyDiy && for f in src/viewer/handbook/handbook.js tools/_hbends_check.js; do node --check $f && echo "CHECK ok $f" || echo "CHECK FAIL $f"; done
