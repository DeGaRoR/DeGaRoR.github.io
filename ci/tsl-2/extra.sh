#!/bin/bash
# tsl-1 extra (WS-857): GATE TOWNSLICE's live control - the sliced side with ?townslice=0 (TOWNSLICE_CONTROL=1) must go
# red on the longest step (and only there); "CONTROL LIVE yes" when it does
TOWNSLICE_CONTROL=1 node tools/_townslice_check.js > "$OUT/control.txt" 2>&1; e=$?
grep -E "^(GATE TOWNSLICE|[0-9]\. |  FAIL)" "$OUT/control.txt" | cut -c1-400
if [ "$e" != 0 ] && grep -q "was not halved" "$OUT/control.txt" && ! grep -q "the meshes differ" "$OUT/control.txt"; then echo "CONTROL LIVE yes"; else echo "CONTROL LIVE NO (exit $e)"; fi
