#!/usr/bin/env bash
# edbugs_cpu_window.sh - EDITOR-BUGS G2787's CPU window (A0: Tue 13 Oct 21:50-21:54, hard stop): waits for the epoch,
# refuses a busy box, takes the CPU lock, runs GATE LIGHT / EDBUGS / SKINMAT / WEATHER (--no-build) on this worktree's
# HEAD (the train tip G2787 was rebased onto), the lock dropped on EXIT, killed at the window's end.
# Usage: bash edbugs_cpu_window.sh <outDir> <startEpoch> <endEpoch>
OUT="$1"; T0="$2"; T1="$3"
HERE="$(cd "$(dirname "$0")" && pwd)"
FLY="$(cd "$HERE/../.." && pwd)"
LOCK=D:/Dev/DeGaRoR.github.io/flyDiy/tools/perf/boxlock.sh
mkdir -p "$OUT"
exec >> "$OUT/cpu_window.log" 2>&1
echo "armed $(date '+%F %T'), opens at epoch $T0, closes at $T1"
while [ "$(date +%s)" -lt "$T0" ]; do sleep 10; done
if bash "$LOCK" show | grep -qE 'GPU_BENCH|RESERVED|CPU_BATTERY'; then echo "BOX BUSY at $(date +%T) - not run"; bash "$LOCK" show; exit 3; fi
bash "$LOCK" take cpu G2780 "EDITOR-BUGS G2787 gates LIGHT EDBUGS SKINMAT WEATHER (21:50-21:54)" || exit 1
trap 'bash "$LOCK" drop cpu G2780; echo "window closed $(date +%T)"' EXIT
echo "window open $(date +%T) at $(git -C "$FLY" log --oneline -1 | cut -c1-80)"
cd "$FLY"
L=$(( T1 - $(date +%s) - 5 ))
[ "$L" -gt 20 ] || { echo "no time left"; exit 5; }
timeout "$L" node tools/run_gates.js --only=LIGHT,EDBUGS,SKINMAT,WEATHER --no-build
echo "gates exit $?"
