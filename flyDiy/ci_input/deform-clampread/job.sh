#!/bin/bash
# JOB deform-clampread-1 (WS-786, A0 29 Dec via Planes): from flyDiy/ of a fresh worktree at THIS commit (master 4d5ce1961a + this folder).
# A fresh build, then probe.js: per card (mosquito_3, the Super Petrel), the live HULL-B50 carbon row vs the cure row (B50 mass,
# pre-B50 k and c): the substeps each flies, the members a per-member clamp would soften AT THE LIVE STEP (how many on the boom),
# the network's margin, DESIGNCHECK's boom post, a free run at the game's step. Reads only; deletes nothing.
# Usage: bash ci_input/deform-clampread/job.sh <outdir>
O=${1:?outdir}; mkdir -p "$O"
node --check ci_input/deform-clampread/probe.js > "$O/check.txt" 2>&1 || { echo "FAIL deform-clampread-1 (syntax)" > "$O/summary.txt"; exit 1; }
node tools/build.js > "$O/build.txt" 2>&1; B=$?; echo "build $B" > "$O/exit.txt"
[ $B -eq 0 ] || { { echo "FAIL deform-clampread-1 (build)"; cat "$O/exit.txt"; } > "$O/summary.txt"; exit 1; }
timeout 3000 node --max-old-space-size=6144 ci_input/deform-clampread/probe.js > "$O/probe.txt" 2>&1; P=$?; echo "probe $P" >> "$O/exit.txt"
if [ $P -eq 0 ] && tail -1 "$O/probe.txt" | grep -q '^DONE$' && ! grep -q 'ERROR' "$O/probe.txt"; then S="DONE deform-clampread-1"; R=0; else S="FAIL deform-clampread-1"; R=1; fi
{ echo "$S"; cat "$O/exit.txt"; echo "== probe"; cat "$O/probe.txt"; } > "$O/summary.txt"
exit $R
