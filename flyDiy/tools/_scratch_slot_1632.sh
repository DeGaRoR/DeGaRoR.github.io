#!/bin/bash
# slot_1632.sh - under cpu_token.sh run PLANES-FLEET --gpu. A0's window 16:32-16:50, after Perf Lead has released.
# 10 Dec 14:39 (A0 by * Planes): 102 only, one page: steered, then eased with no rudder, then quick. TWO STOPS, both in fly102.js / page_rig.js, each closing
# only their own browser by its process tree: no take-off rolling by 16:40 (--rollby), and the rig's hard cap at 16:49:30. Every row is on disk as it flies (*_live.jsonl).
K=D:/Dev/_tmp/planes/fleet/gpu; W=${W:-D:/Dev/_wt/planes-glass}; FLY=$K/fly102.js; B0=${B0:-16:32}; R0=${R0:-16:40}; E0=${E0:-16:49:30}; O=${O:-$K/run1632}; RAN=$O.ran
BEG=$(date -d $B0 +%s); ROLL=$(date -d $R0 +%s); END=$(date -d $E0 +%s); NOW=$(date +%s)
[ -e $RAN ] && { echo "already ran: $(cat $RAN)"; exit 0; }
[ $NOW -ge $BEG ] || { echo "before $B0: $(date +%T), nothing started"; exit 2; }
[ $((ROLL - NOW)) -gt ${MIN:-150} ] || { echo "too late for a take-off by $R0: $(date +%T), nothing started"; exit 2; }
mkdir -p $O; date > $RAN
echo "SLOT $(date +%T) tree $(git -C $W rev-parse --short HEAD), $(git -C $W status --short | wc -l) changed files"
node $FLY $W $O/p102 102 steer,ease,quick $((END - $(date +%s))) --rollby=$ROLL > $O/p102.log 2>&1; X=$?; echo "102 exit $X $(date +%T)"; grep -E "^RUN|^FAILED|^ENDED|ROLL" $O/p102.log | cut -c1-700
# THE PC-6 (A0 14:45): a second page, steered, only if 102 finished (exit 0) by 16:42 and no browser of the rig is left; the same 16:49:30 cap. After a roll stop the GPU is free: nothing more
P0=${P0:-16:42:00}; mine(){ powershell -NoProfile -ExecutionPolicy Bypass -File $K/rigcount.ps1 -Name ${RN:-chrome.exe} -Mark ${RM:-page_rig_}; }   # an empty answer is not 0: then nothing opens
if [ $X != 0 ]; then echo "PC-6 not flown: 102 ended with exit $X"
else for i in 1 2 3 4 5; do M=$(mine); [ "$M" = 0 ] && break; sleep 2; done
  if [ "$M" != 0 ]; then echo "PC-6 not flown: a rig browser is still open (count '$M')"
  elif [ $(date +%s) -gt $(date -d $P0 +%s) ]; then echo "PC-6 not flown: $(date +%T) is past $P0"
  else echo "102's browser is gone; PC-6 from $(date +%T)"; node $FLY $W $O/p57 57 steer $((END - $(date +%s))) > $O/p57.log 2>&1; echo "57 exit $? $(date +%T)"; grep -E "^RUN|^FAILED|^ENDED|ROLL|HARD CAP" $O/p57.log | cut -c1-700; fi; fi
echo "DONE $(date +%T)"
