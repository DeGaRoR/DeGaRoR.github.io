cd flyDiy && for f in src/viewer/water.js tools/_water_check.js; do node --check $f && echo "CHECK ok $f" || echo "CHECK FAIL $f"; done
