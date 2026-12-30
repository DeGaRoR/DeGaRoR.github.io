#!/bin/bash
# tsl-4 extra (WS-857 ws857-2): GATE TOWNSLICE's THREE live controls on the sliced side
# (a) TOWNSLICE_CONTROL=1 (?townslice=0: today's steps) - must go red on "not halved", the meshes the same
TOWNSLICE_CONTROL=1 node tools/_townslice_check.js > "$OUT/control.txt" 2>&1; e=$?
grep -E "^(GATE TOWNSLICE|[0-9]\. |  FAIL)" "$OUT/control.txt" | cut -c1-400
if [ "$e" != 0 ] && grep -q "was not halved" "$OUT/control.txt" && ! grep -q "the meshes differ" "$OUT/control.txt"; then echo "CONTROL LIVE yes (steps)"; else echo "CONTROL LIVE NO (steps, exit $e)"; fi
# (b) TOWNSLICE_CONTROL=err (a page error that is no bake verdict) - must go red on row 1's page errors
TOWNSLICE_CONTROL=err node tools/_townslice_check.js > "$OUT/control_err.txt" 2>&1; e=$?
grep -E "^(GATE TOWNSLICE|[0-9]\. |  FAIL)" "$OUT/control_err.txt" | cut -c1-400
if [ "$e" != 0 ] && grep -q "page errors (not a bake verdict): TOWNSLICE control" "$OUT/control_err.txt"; then echo "CONTROL LIVE yes (errors)"; else echo "CONTROL LIVE NO (errors, exit $e)"; fi
# (c) TOWNSLICE_CONTROL=guard (?townguard=0: the WS-857 guard off) - must go red on row 5 ("the guard never cut at 75 m/s"), the meshes the same
TOWNSLICE_CONTROL=guard node tools/_townslice_check.js > "$OUT/control_guard.txt" 2>&1; e=$?
grep -E "^(GATE TOWNSLICE|[0-9]\. |  FAIL)" "$OUT/control_guard.txt" | cut -c1-400
if [ "$e" != 0 ] && grep -q "the guard never cut at 75 m/s" "$OUT/control_guard.txt" && ! grep -q "the meshes differ" "$OUT/control_guard.txt"; then echo "CONTROL LIVE yes (guard)"; else echo "CONTROL LIVE NO (guard, exit $e)"; fi
