# run from flyDiy/ with OUT set (after the gates): Game's C4 check - the binding on the page vs in the worker, the Cub and the DC-3
node --check src/viewer/app.js && node --check src/viewer/skin_break.js && echo "CHECK ok"
for c in builds/cub_2026-09-20_corrected.json builds/candidates/dc3_2026-10.json; do n=$(basename $c .json)
  node --max-old-space-size=6144 tools/wreckbind_check.js --card=$c --bindw=0 --out="$OUT/${n}_page.json"; echo "WRECKBIND $n page exit $?"
  node --max-old-space-size=6144 tools/wreckbind_check.js --card=$c --bindw=1 --out="$OUT/${n}_worker.json"; echo "WRECKBIND $n worker exit $?"; done
for f in "$OUT"/*_page.json "$OUT"/*_worker.json; do echo "== $(basename $f)"; head -c 2500 "$f"; echo; done
