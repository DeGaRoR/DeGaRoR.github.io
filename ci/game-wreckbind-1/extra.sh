# run from flyDiy/ with OUT set (after the gates): Game's WRECKBIND tool (not a gate) - sameBits + the A-B-B-A host ms, the Cub and the DC-3
node --check src/viewer/skin_break.js && node --check tools/wreckbind_check.js && echo "CHECK ok"
node --max-old-space-size=4096 tools/wreckbind_check.js --out="$OUT/cub.json"; echo "WRECKBIND cub exit $?"
node --max-old-space-size=6144 tools/wreckbind_check.js --card=builds/candidates/dc3_2026-10.json --out="$OUT/dc3.json"; echo "WRECKBIND dc3 exit $?"
for f in cub dc3; do echo "== $f.json"; head -c 3000 "$OUT/$f.json"; echo; done
