#!/bin/bash
# deform-quietcut2 by PASSES (WORKER-2): ci_tools/deform-quietcut2/run.sh (3cc3a6b7c) line for line, but its one quietcut.js call (timeout 9000,
# past the 2-hour cap of one task here) is run once per flight with the run list quietcut.js takes as its 4th argument (its own default list, in
# its order), appended to quietcut.jsonl; a run already in it is skipped; the builds run only in the first pass; no new run after 3800 s; each run
# capped at 3000 s. The job's closing lines (ST, the restore, summary.txt) run once all 18 are in.
#!/bin/bash
# [CLOUD] DEFORM deform-quietcut2 (WS-745 step 2, A0 28 Dec eve: the limit condition, DC-3 gusts near a limit, the readout shortfall): when can a bent but quiet plane go back to the cheap step? This ref's parent =
# claude/deform-ws681h-rc-2 1733560589. Two cores: diag (ci_tools/deform-quietcut2/solver_qc.js = rc-2's 30_solver.js + the quiet-frame
# counters and the candidate rule behind globalThis.__QC, never a ready) built FIRST, then the clean sources built LAST (plain - and
# tools/flight_core.js fresh for _load_build). quietcut.js flies 18 runs plain / diag / rule@0.5a0.25 / rule@0.25a0.25 / rule@0.5. Node only, ~1.5 h.
# Deletes nothing; restores flyDiy/ at the end.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-quietcut2; G=$R/ci_tools/deform-quietcut2; CO=$G/work; mkdir -p $O $CO
T0=$(date +%s)
if [ ! -f $O/w2_built ]; then  # WORKER-2: the builds, first pass only
: > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1)" >> $O/steps.txt
cd flyDiy
cp $G/solver_qc.js src/core/30_solver.js
rm -rf tools/.joincache; node tools/build.js > $O/build_diag.txt 2>&1; RB2=$?; echo "build diag rc $RB2 solver $(git hash-object src/core/30_solver.js)" >> $O/steps.txt; cp tools/flight_core.js $CO/diag.js
git -C $R checkout -q -- flyDiy
rm -rf tools/.joincache; node tools/build.js > $O/build_plain.txt 2>&1; RB1=$?; echo "build plain rc $RB1 solver $(git hash-object src/core/30_solver.js)" >> $O/steps.txt; cp tools/flight_core.js $CO/plain.js
echo "RB1=$RB1; RB2=$RB2" > $O/w2_built; cd $R
fi
. $O/w2_built; cd flyDiy
ALL='dc3:land,truex:land,cub:land,jodel:land,dc3:crash@6,truex:crash@6,cub:crash@12,dc3:dive@60,cub:fly,truex:fly,dc3:fly,jodel:fly,dc3:gfly@12,dc3:gfly@16,dc3:gfly@20,dc3:gstand@20,dc3:gstand@30,truex:gstand@30'  # quietcut.js's own default list
for run in ${ALL//,/ }; do
  grep -q "\"run\":\"$run\"" $O/quietcut.jsonl 2>/dev/null && continue
  [ $(( $(date +%s) - T0 )) -gt 3800 ] && { echo "PAUSED before $run $(date +%T)" >> $O/steps.txt; exit 75; }
  timeout 3000 node --max-old-space-size=6144 $G/quietcut.js $CO/plain.js $CO/diag.js $run >> $O/quietcut.jsonl 2>> $O/quietcut.err; rq=$?; echo "  quietcut $run rc $rq $(date +%T)" >> $O/steps.txt
  grep -q "\"run\":\"$run\"" $O/quietcut.jsonl || { echo "  quietcut $run: NO LINE (rc $rq) - NO VERDICT for this run, not retried" >> $O/steps.txt; echo "{\"run\":\"$run\",\"err\":\"WORKER-2: no line, rc $rq\"}" >> $O/quietcut.jsonl; }
done
RQ=0; grep -qE "^  quietcut .* rc [1-9]" $O/steps.txt && RQ=1; echo "quietcut rc $RQ $(date +%T) (WORKER-2: 0 = every run rc 0)" >> $O/steps.txt
ST=DONE; [ $RB1 = 0 ] && [ $RB2 = 0 ] && [ $RQ = 0 ] && [ -s $O/quietcut.jsonl ] && ! grep -q '"err"' $O/quietcut.jsonl || ST=FAIL
cd $R; git checkout -q -- flyDiy
{ echo "$ST deform-quietcut2"; cat $O/steps.txt; echo "== quietcut.jsonl"; cut -c1-3000 $O/quietcut.jsonl; [ -s $O/quietcut.err ] && { echo "== err"; head -8 $O/quietcut.err; }; } > $O/summary.txt; cat $O/summary.txt; [ $ST = DONE ]
