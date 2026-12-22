#!/bin/bash
# ws519-shots (* Garage, short stills): build, then plane_shot.js close:300/-14/3.0 + s of 3 WS-519 cards, one card per call, on 2baf8b2e4 (claude/garage-ws519-wip); PNGs + log pushed, the build never
S=${W2S:-/tmp/claude-0/s/227682572163/scratchpad}; ID=ws519-shots; O=$S/out-$ID; W=/workspace/wt; OUT=claude/ci-results-$ID; REF=2baf8b2e45fe4fb0afe599c6775659084f9b520e
CARDS="c172_depth_today c172_depth_1p0 c172_depth_0p0"
exec 9>$S/wt.lock; flock 9; mkdir -p $O; echo "START $ID $(date -u +%T)"
cd /workspace/DeGaRoR.github.io && git fetch -q origin $REF || { echo "REF MISSING $ID"; exit 2; }
cd $W && git config core.autocrlf false && git reset -q --hard && git clean -qfdx -e node_modules && git checkout -q --detach $REF || { echo "checkout failed $ID"; exit 3; }
{ echo "job: $ID (* Garage, short stills)"; echo "ref: $REF (claude/garage-ws519-wip) in $W; Chromium: Playwright's, pre-installed (software rendering, no GPU)"; echo "cmd: cd flyDiy && node tools/build.js && for c in $CARDS; do node tools/plane_shot.js --build _ws519_cards/\$c.json --views close:300/-14/3.0,s --out ../ci/ws519-shots; done (one card per call; each call capped at 30 min)"; echo "the build stays in the worktree: never committed or pushed"; echo "start: $(date -u +%FT%TZ)"; } > $O/meta.txt
. $S/hchk.sh; hc $W $REF
{ cd $W/flyDiy && echo "===== BUILD $(date -u +%FT%TZ)" && node tools/build.js; echo "===== EXIT $? $(date -u +%FT%TZ)"
  for c in $CARDS; do C="node tools/plane_shot.js --build _ws519_cards/$c.json --views close:300/-14/3.0,s --out ../ci/ws519-shots"; echo "===== SHOT $c $(date -u +%FT%TZ): $C"; $S/cap.sh 1800 "$C"; echo "===== EXIT $? $c $(date -u +%FT%TZ)"; done; } > $O/log.txt 2>&1
cp -r $W/ci/ws519-shots/. $O/ 2>/dev/null; N=$(find $O -name '*.png' | wc -l)
echo "end: $(date -u +%FT%TZ)" >> $O/meta.txt
{ echo "$ID: $N PNGs (3 cards x views close:300/-14/3.0, s); exits: $(grep -E '^===== EXIT' $O/log.txt | awk '{print ($4 ~ /^[0-9]/ ? "build" : $4)"="$3}' | tr '\n' ' ')"
  echo "$ID (* Garage): from flyDiy/ on $REF; the whole output: log.txt"; echo; echo "files:"; (cd $O && find . -name '*.png' | sort | while read f; do echo "  $f $(stat -c %s "$f") bytes"; done)
  echo; echo "lines of log.txt with error / fail / warn:"; grep -iE 'error|fail|warn|exception|timeout' $O/log.txt | head -40 || true; } > $O/summary.txt
$S/push3.sh $ID $OUT $REF $O " $N PNGs" >/dev/null 2>&1; echo "$ID pushed ($N PNGs) $(date -u +%T)"; touch $S/done/$ID; echo "DONE $ID"; echo "END $ID $(date -u +%T)"
