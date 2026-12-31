#!/usr/bin/env bash
# ci input samebits-3 (WS-752 + WS-751 + WS-849, not for merging; read only): THE FINAL SHA of the one ready - Brutus-5 master
# 6758e30af5 + claude/planes-floor-1 703bae474f (merge, WS-784 conflicts resolved) + the Cherokee card fd8c151849 + its
# pictures 6582853ce7 (trees). Every gate on tools/run_gates_long.js (the runner with the spawn cap 1800 s -> 10800 s):
#   SAMEBITS (core, 4 shards), SAMEBITSSELF (9 shards: drift + vanish red on BUILT, stalecore red on FLOORWORKER),
#   the explicit list:11 + list:95 run (BUILT ok "exactly the recorded one", WS-849's KNOWN lines; SAVED strict),
#   the tank gates (TANKTAIL - 3z now counts FOUR serialised functions -, TANKMOUNT, TANKBAYS, JOINPARITY, FLYTANK),
#   FLOATBITS --only 27,58 read LOADED with its naming diag (list:58's wheel wells are seaplanes' wellmat-2, not in here).
# ~3 h. From flyDiy/: bash ci_input/samebits3/job.sh <out>
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
st "HEAD $(git rev-parse HEAD)"
for f in tools/_samebits_check.js tools/run_gates.js tools/_cage_energy.js tools/_tanktail_check.js tools/_floatbits_check.js src/viewer/app.js src/viewer/garage.js src/core/30_solver.js src/core/90_node_exports.js; do
  node --check "$f" >> "$OUT/check.txt" 2>&1 || { st "node --check $f FAILED"; { echo "FAILED samebits-3: node --check $f"; cat "$OUT/check.txt"; } > "$OUT/summary.txt"; exit 1; }; done
for j in tools/samebits_known.json media/heroes/index.json media/thumbs/index.json media/fiches/index.json; do
  node -e "JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'))" "$j" >> "$OUT/check.txt" 2>&1 || st "$j does not parse"; done
node tools/build.js > "$OUT/build.txt" 2>&1; st "build exit $?"
sed 's/job\.gate\.timeout || 1800_000/job.gate.timeout || 10800_000/' tools/run_gates.js > tools/run_gates_long.js
grep -q 'job.gate.timeout || 10800_000' tools/run_gates_long.js && st "run_gates_long made (cap 10800 s)" || st "run_gates_long NOT made"
GATES_CORE=1 node tools/run_gates_long.js --jobs=1 --only=SAMEBITS > "$OUT/gate_samebits.txt" 2>&1; st "SAMEBITS exit $?"
GATES_CORE=1 node tools/run_gates_long.js --jobs=1 --only=SAMEBITSSELF > "$OUT/gate_self.txt" 2>&1; st "SAMEBITSSELF exit $?"
node --max-old-space-size=6144 tools/_samebits_check.js --planes list:11,list:95 > "$OUT/gate_known.txt" 2>&1; st "SAMEBITS --planes list:11,list:95 exit $?"
GATES_CORE=1 node tools/run_gates_long.js --jobs=1 --only=TANKTAIL,TANKMOUNT,TANKBAYS,JOINPARITY,FLYTANK > "$OUT/gate_tank.txt" 2>&1; st "tank gates exit $?"
timeout 3600 node --max-old-space-size=6144 tools/_floatbits_check.js --only 27,58 > "$OUT/gate_floatbits.txt" 2>&1; st "FLOATBITS 27,58 exit $?"
rm -f tools/run_gates_long.js
{ echo "DONE samebits-3"; cat "$OUT/steps.txt"
  for g in samebits self known tank floatbits; do echo; echo "#### $g"
    grep -E "GATE |  ok |  FAIL |^== |NO VERDICT|selftest|cards here|PASS|FAIL|BUILT|SAVED|KNOWN|CREW|LOADED|objects|THREW|ETIMEDOUT|shard" "$OUT/gate_$g.txt" | cut -c1-900 | head -160; done
  echo DONE-SUM; } > "$OUT/summary.txt"
