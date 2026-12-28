for f in src/viewer/app.js tools/_stillmerge_check.js; do node --check $f && echo "CHECK ok $f" || echo "CHECK FAIL $f"; done
cp "$OUT/gates/STILLMERGE.log" "$OUT/stillmerge_full.txt" 2>/dev/null; grep -E "^-- " "$OUT/gates/STILLMERGE.log" 2>/dev/null
