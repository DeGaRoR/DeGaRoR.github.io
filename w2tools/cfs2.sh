#!/bin/bash
# cockpitfix-stills2 (A0, cockpit fork): build, then plane_shot.js interior + 3/4 stills of 7 cards on f1ce0c76f (claude/a0-cockpit-fix); PNGs + summary pushed, the build never
S=${W2S:?}; ID=cockpitfix-stills2; O=$S/out-$ID; W=/workspace/wt; OUT=claude/ci-results-$ID; REF=f1ce0c76f89461245168a7d047709f5fa479069e
BL=builds/candidates/ls4_2026-11.json,builds/player/risen_2026-12-04.json,builds/candidates/dc3_2026-10.json,builds/boatlab/aftBlade.json,builds/candidates/electric_trainer.json,builds/cub_2026-09-20_corrected.json,bugReports/cessnaFloatsWOrks.json
C="node tools/plane_shot.js --build $BL --views i,q --out ci/cockpitfix-stills2"
exec 9>$S/wt.lock; flock 9; mkdir -p $O; echo "START $ID $(date -u +%T)"
cd /workspace/DeGaRoR.github.io && git fetch -q origin $REF || { echo "REF MISSING $ID"; exit 2; }
cd $W && git config core.autocrlf false && git reset -q --hard && git clean -qfdx -e node_modules && git checkout -q --detach $REF || { echo "checkout failed $ID"; exit 3; }
{ echo "job: $ID (A0, via its cockpit fork)"; echo "ref: $REF (claude/a0-cockpit-fix) in $W; Chromium: Playwright's, pre-installed (software rendering, no GPU)"; echo "cmd (from flyDiy, capped at 2 h outside): node tools/build.js && $C"; echo "start: $(date -u +%FT%TZ)"; } > $O/meta.txt
. $S/hchk.sh; hc $W $REF
( cd $W/flyDiy && echo "===== BUILD $(date -u +%FT%TZ)" && node tools/build.js; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $O/build.log 2>&1
( cd $W/flyDiy && echo "===== SHOTS $(date -u +%FT%TZ): $C" && $S/cap.sh 7200 "$C"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $O/shots.log 2>&1
echo "end: $(date -u +%FT%TZ); build $(tail -1 $O/build.log); shots $(tail -1 $O/shots.log)" >> $O/meta.txt
cp -r $W/flyDiy/ci/cockpitfix-stills2/. $O/ 2>/dev/null; N=$(find $O -name '*.png' | wc -l); E=$(tail -1 $O/shots.log | awk '{print $3}')
{ [ "$N" -eq 14 ] && [ "$E" = 0 ] && echo "DONE $ID: $N PNGs (7 cards x views i,q), plane_shot exit $E" || echo "FAIL $ID: $N of 14 PNGs, plane_shot exit $E"
  echo "$ID (A0 cockpit fork): node tools/build.js && $C, from flyDiy/ on $REF; build: $(tail -1 $O/build.log)"; echo; echo "files:"; (cd $O && find . -name '*.png' | sort | while read f; do echo "  $f $(stat -c %s "$f") bytes"; done)
  echo; echo "per card (does a still of each view exist):"; for b in $(echo $BL | tr , ' '); do k=$(basename $b .json); echo "  $k: $(cd $O && find . -name '*.png' | grep -F "$k" | tr '\n' ' ' | sed 's/ $//')" ; done
  echo; echo "lines of shots.log with error / fail / warn:"; grep -iE 'error|fail|warn|exception|timeout' $O/shots.log | head -60 || true; } > $O/summary.txt
$S/push3.sh $ID $OUT $REF $O " $N PNGs" >/dev/null 2>&1; echo "$ID pushed ($N PNGs) $(date -u +%T)"; echo "DONE $ID"; echo "END $ID $(date -u +%T)"
