#!/usr/bin/env bash
# edbugs_coldload_window.sh - EDITOR-BUGS G2787's cold-load proof (A0: Wed 14 Oct 05:55-06:12, GPU): train 52b's boot
# freeze (G2782) gone on origin/claude/t52-full's tip. HWCOV's split method (bisect52b), read-only rig D:/pl/tools:
#   1. this worktree detached at the fetched tip; node tools/build.js; node tools/parked_cook.js (a FRESH cook - the
#      reference bbaee1da5 778 ms / 1345 ms is a fresh-cook reading) then --check;
#   2. served by the rig's _serve.js beside the main checkout's media;
#   3. one cold Cub chase: rollout_perf.js --cold --cam chase --secs 3, then compile step / worst task / compile sum;
# the tracked files the build rewrote are restored at the end (this worktree, nothing else touched); the lock dropped on
# EXIT, every step bounded by the window's end.
# Usage: bash edbugs_coldload_window.sh <outDir> <startEpoch> <endEpoch>
OUT="$1"; T0="$2"; T1="$3"
HERE="$(cd "$(dirname "$0")" && pwd)"
FLY="$(cd "$HERE/../.." && pwd)"; WT="$(cd "$FLY/.." && pwd)"
RIG=D:/pl/tools/flyDiy
LOCK=D:/Dev/DeGaRoR.github.io/flyDiy/tools/perf/boxlock.sh
SPORT=8734
mkdir -p "$OUT"
exec >> "$OUT/coldload_window.log" 2>&1
echo "armed $(date '+%F %T'), opens at epoch $T0, closes at $T1"
while [ "$(date +%s)" -lt "$T0" ]; do sleep 20; done
if bash "$LOCK" show | grep -qE 'GPU_BENCH|RESERVED|CPU_BATTERY'; then echo "BOX BUSY at $(date +%T) - not run"; bash "$LOCK" show; exit 3; fi
for p in $SPORT 8733; do if netstat -ano | grep -q ":$p .*LISTEN"; then echo "port $p taken - not run"; exit 4; fi; done
bash "$LOCK" take gpu G2780 "EDITOR-BUGS G2787 cold-load proof on t52-full (05:55-06:12)" || exit 1
SRV=
cleanup() {
  [ -n "$SRV" ] && taskkill //PID "$SRV" //T //F >/dev/null 2>&1
  git -C "$WT" checkout -q -- flyDiy 2>/dev/null; echo "tracked files restored: $(git -C "$WT" status --porcelain --untracked-files=no | wc -l) left"
  bash "$LOCK" drop gpu G2780; echo "window closed $(date +%T)"
}
trap cleanup EXIT
left() { echo $(( T1 - $(date +%s) - 25 )); }
echo "window open $(date +%T)"
git -C "$WT" fetch -q origin && git -C "$WT" checkout -q --detach origin/claude/t52-full || { echo "fetch/detach failed"; exit 6; }
TIP=$(git -C "$WT" rev-parse --short=9 HEAD); echo "tree: t52-full tip $TIP ($(git -C "$WT" log --oneline -1 | cut -c11-90))"
git -C "$WT" merge-base --is-ancestor 4499b6a82 HEAD && echo "carries G2787 4499b6a82" || echo "WARNING: the tip does not carry G2787"
cd "$FLY"
L=$(left); echo "--- build (left ${L}s) $(date +%T)"; timeout $(( L > 240 ? 240 : L )) node tools/build.js > "$OUT/build.log" 2>&1; echo "build exit $? $(date +%T)"
# GATE SKINMAT on the built tip (the 21:50 run refused the tip's stale flight_core.js under --no-build)
timeout 60 node tools/run_gates.js --only=SKINMAT --no-build 2>&1 | sed -n '/summary/,$p'
L=$(left); [ "$L" -gt 200 ] || { echo "no time left for the cook"; exit 5; }
echo "--- cook (left ${L}s) $(date +%T)"; timeout $(( L - 150 )) node tools/parked_cook.js --port 8733 --fallback D:/Dev/DeGaRoR.github.io > "$OUT/cook.log" 2>&1; echo "cook exit $? $(date +%T)"
node tools/parked_cook.js --check; echo "cook --check exit $?"
node "$RIG/tools/_serve.js" $SPORT "$WT" --fallback D:/Dev/DeGaRoR.github.io > "$OUT/serve.log" 2>&1 &
SRV=$!; sleep 2
L=$(left); [ "$L" -gt 90 ] || { echo "no time left for the run"; exit 5; }
echo "--- cold Cub chase (left ${L}s) $(date +%T)"
( cd "$RIG" && timeout "$L" node tools/rollout_perf.js --url "http://localhost:$SPORT/flyDiy/index.html" --cold \
    --build builds/cub_2026-09-20_corrected.json --cam chase --secs 3 --label "bs_$TIP" --out "$OUT/$TIP.json" > "$OUT/rollout_$TIP.log" 2>&1 )
echo "rollout exit $? $(date +%T)"
node -e "const RT=require('$RIG/tools/rollout_ratchet.js'),j=require('$OUT/$TIP.json'),m=RT.metrics(j),c=(j.bootLog||[]).find(b=>b.k==='step'&&b.id==='compile');console.log('RESULT $TIP compile step '+(c&&c.ms)+' ms, worst task '+m.taskWorst+' ms, compile sum '+m.compile+' ms (bbaee1da5 fresh cook: 778 / 1345 / 9615; b97bf8bee: ~11800 / ~11300 / ~19000)')" 2>&1
