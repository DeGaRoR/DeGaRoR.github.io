#!/usr/bin/env bash
# REDS job game-wreckq-1 (Game, WS-734): bash ci/game-wreckq-1/run.sh  (from the repo root; no build: d33's own built core)
O=ci/game-wreckq-1-out; mkdir -p "$O"; S="$O/summary.txt"; echo "game-wreckq-1 HEAD $(git rev-parse HEAD) start $(date -u +%FT%TZ)" > "$S"
step() { echo "== $1 start $(date -u +%T)" >> "$S"; shift; "$@" > "$O/$STEP.log" 2>&1; rc=$?; echo "   exit $rc $(date -u +%T)" >> "$S"; grep -hE "^GATE |^\s+FAIL|Error|errors" "$O/$STEP.log" | cut -c1-400 >> "$S"; }
STEP=commithygiene step COMMITHYGIENE node flyDiy/tools/run_gates.js --no-build --jobs=1 --only=COMMITHYGIENE
STEP=on  step "wreckq on"  node --max-old-space-size=4096 flyDiy/tools/wreckq_check.js --out=$O/on.json
STEP=off step "wreckq off" node --max-old-space-size=4096 flyDiy/tools/wreckq_check.js --off --out=$O/off.json
STEP=dmgpagew step DMGPAGEW node --max-old-space-size=4096 flyDiy/tools/run_gates.js --no-build --jobs=1 --verbose --only=DMGPAGEW
echo "REDS GAME-WRECKQ-1 DONE $(date -u +%T)" >> "$S"
