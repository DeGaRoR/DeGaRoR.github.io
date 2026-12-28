cd flyDiy && for f in src/viewer/app.js tools/_gosay_check.js; do node --check $f && echo "CHECK ok $f" || echo "CHECK FAIL $f"; done
