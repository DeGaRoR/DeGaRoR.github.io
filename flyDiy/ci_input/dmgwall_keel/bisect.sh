#!/usr/bin/env bash
# ci input dmgwall-bisect-1 (Planes, not for merging; A0 25 Dec): GATE DMGWALL's metal Cessna trunk-2.5 at 48 ensemble
# members per point, on each point's own tree, to count the DOOR-PAD-OUT share (members past 1 cm over the gate's 0.1 %).
# The tools are copied to /tmp first, then each point's SHA is checked out (-f) in this repo and run.sh runs there
# (FLYDIY_DIR), unsized unless the point says sized. After each point: bisect_sum.js over every point done so far.
# Run from the repo root:  bash flyDiy/ci_input/dmgwall_keel/bisect.sh <outroot> [<push-cmd>]
#   <push-cmd>: a command run after each point with the outroot (the worker's own copy-and-push), optional
set -u
OUTR=${1:?outroot}; PUSH=${2:-}; mkdir -p "$OUTR"
REPO=$(git rev-parse --show-toplevel) || exit 9
TOOL=/tmp/dwtool; rm -rf "$TOOL"; mkdir -p "$TOOL"; cp "$REPO/flyDiy/ci_input/dmgwall_keel/"*.{sh,js} "$TOOL/"
# name  sha  sized(0|1)   - Deform's seven points (A0 25 Dec), then trial-3 sized (the row's bound) and unsized
POINTS="live:00457e2f31:0 c992:c992e4ef79:0 4d01:4d0145d131:0 9b2a:9b2a3586f1:0 3686:3686555af0:0 ba97:ba97f058c6:0 4e52:4e52e8036a:0 trial3s:51b0cbf4a9:1 trial3u:51b0cbf4a9:0"
for P in $POINTS; do
  IFS=: read -r NAME SHA SZ <<< "$P"
  O="$OUTR/$NAME"; [ -f "$O/.done" ] && continue; mkdir -p "$O"
  echo "$NAME $SHA sized=$SZ start $(date -u +%H:%M:%S)" >> "$OUTR/points.txt"
  ( cd "$REPO" && git checkout -q -f "$SHA" && git clean -q -fd flyDiy/builds flyDiy/tools flyDiy/src ) || { echo "$NAME CHECKOUT FAILED" >> "$OUTR/points.txt"; continue; }
  echo "$NAME HEAD $(cd "$REPO" && git rev-parse HEAD)" >> "$OUTR/points.txt"
  FLYDIY_DIR="$REPO/flyDiy" ARMS="$NAME" KEEP_SIZING="$SZ" bash "$TOOL/run.sh" "$O" 48
  ( cd "$REPO" && git checkout -q -f "$SHA" )   # (put back the card the strip rewrote and the built files)
  touch "$O/.done"; echo "$NAME end $(date -u +%H:%M:%S)" >> "$OUTR/points.txt"
  FLYDIY_DIR="$REPO/flyDiy" node "$TOOL/bisect_sum.js" "$OUTR" > "$OUTR/bisect.txt" 2>&1
  [ -n "$PUSH" ] && eval "$PUSH \"$OUTR\""
done
echo "BISECT DONE $(date -u +%H:%M:%S)" >> "$OUTR/points.txt"
FLYDIY_DIR="$REPO/flyDiy" node "$TOOL/bisect_sum.js" "$OUTR" > "$OUTR/bisect.txt" 2>&1
