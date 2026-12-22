#!/bin/bash
# nine64-b (* Pilot, claude/nine-strips with its built files committed: no build; replaces nine63-b and labend-4): 19 gates from flyDiy/ on d39611a20; killed or GATE-less gates once more alone
S=${W2S:?}; ID=nine64-b; O=$S/out-$ID; W=/workspace/wt; OUT=claude/ci-results-$ID
REF=d39611a2072aa77f9f3200e63b07512f40832be7; GL=GEN,PILOT,PILOTCANFLY,TAKEOFF,PILOTACT,TAXICLEAR,LINEUP,SLOPE,TAILWHEEL,MONOWHEEL,FLIGHTQ,PROFILE,DESTTO,ROUTE,STOL,APSMOOTH,SPITFIX,GEAR,HEADING
exec 9>$S/wt.lock; flock 9; mkdir -p $O; echo "START $ID $(date -u +%T)"
cd /workspace/DeGaRoR.github.io && git fetch -q origin $REF || { echo "REF MISSING $ID"; exit 2; }
cd $W && git config core.autocrlf false && git reset -q --hard && git clean -qfdx -e node_modules && git checkout -q --detach $REF || { echo "checkout failed $ID"; exit 3; }
L="node --max-old-space-size=3500 tools/run_gates.js --no-build --verbose --jobs=2 --only=$GL"; echo "$L" > $O/lines.txt
{ echo "job: $ID (* Pilot)"; echo "ref: $REF (claude/nine-strips, its built files committed: no build; replaces nine63-b and labend-4, both dropped unrun) in $W"
  echo "cmd (from flyDiy, capped at 4 h outside): $L"; echo "a gate whose section shows a killed child or has no GATE line runs once more alone (--jobs=1): L01_rerun_<GATE>.log"; echo "start: $(date -u +%FT%TZ)"; } > $O/meta.txt
. $S/hchk.sh; hc $W $REF
TT="$ID (* Pilot): ref $REF (claude/nine-strips, built as committed); one line from flyDiy/ (lines.txt)"
F=$O/L01.log; ( cd $W/flyDiy && echo "===== LINE 1/1 $(date -u +%FT%TZ): $L" && $S/cap.sh 14400 "$L"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $F 2>&1
for g in $(echo $GL | tr , ' '); do s=$(awk -v h="=== $g ===" '$0==h{f=1;next} /^=== [^ ]+ ===$/{f=0} f' $F)
  if ! grep -qE "^GATE $g: " $F || echo "$s" | grep -qiE 'exit null|SIGKILL|signal|out of memory|heap limit'; then
  ( cd $W/flyDiy && echo "===== ALONE AGAIN $(date -u +%FT%TZ): node --max-old-space-size=3500 tools/run_gates.js --no-build --jobs=1 --verbose --only=$g" && $S/cap.sh 14400 "node --max-old-space-size=3500 tools/run_gates.js --no-build --jobs=1 --verbose --only=$g"; echo "===== EXIT $? $(date -u +%FT%TZ)" ) > $O/L01_rerun_$g.log 2>&1; fi; done
echo "end: $(date -u +%FT%TZ)" >> $O/meta.txt; V=$(python3 $S/gsum.py $O $O/lines.txt "$TT" final)
python3 $S/frows_all.py $F >> $O/summary.txt; for r in $O/L01_rerun_*.log; do [ -f $r ] && python3 $S/frows_all.py $r | sed "1s/.*/\nFAIL rows of the run alone ($(basename $r .log | sed 's\/L01_rerun_\/\/')):/" >> $O/summary.txt; done
$S/push3.sh $ID $OUT $REF $O " $V" >/dev/null 2>&1; echo "$ID pushed ($V) $(date -u +%T)"; echo "DONE $ID"; echo "END $ID $(date -u +%T)"
