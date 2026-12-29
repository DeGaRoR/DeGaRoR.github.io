#!/bin/bash
# REDS wrapper (Garage via REDS 30 Dec night, A0 approved --by ap + a LIVE leg; lowest priority, a MEASURE not a gate).
# Two legs on ONE worker, each its own tree, its own fresh build, the SAME probe file and the SAME card:
#   NEW  = this tree (claude/garage-poseroll-8 01535831dc, TV2b line);
#   LIVE = the live release, master 4d5ce1961a (t28-8), in a fresh detached worktree, with ONLY
#          flyDiy/tools/perf/pose_roll_probe.js copied in from NEW; builds/candidates/dc3_2026-10.json copied in only if it
#          differs or is missing (said in meta; list:12 = that card on both trees).
# Order (Garage's): (1) new n12 w7 ap, (2) live n12 w7 ap, (3) new n12 w7 hand, live n12 w7 hand, (4) new: n12 home, n50/n128 home+w7.
# Each step: syntax check of the probe first in its tree (stop that leg if it fails). Each leg's build id (version.json, after its
# own build) against its own HEAD goes in meta_<leg>.txt.
# Usage (repo root): bash ci/poseroll-8/run.sh OUT   -> push OUT to claude/ci-results-poseroll-8 (new/ and live/ inside)
LIVE_SHA=4d5ce1961ac5bdebe7b897116c4d3ba3b261cf7d
CARD=builds/candidates/dc3_2026-10.json
OUT=${1:-out}; mkdir -p "$OUT/new" "$OUT/live"; OUT=$(cd "$OUT" && pwd); S="$OUT/summary.txt"
NEW=$(pwd); LIVE="$NEW/../poseroll8-live-$$"
echo "JOB poseroll-8 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc) start $(date -u +%FT%TZ)" > "$S"
leg_ok_new=1; leg_ok_live=1
# --- NEW tree: check + build
node --check flyDiy/tools/perf/pose_roll_probe.js > "$OUT/new/check.txt" 2>&1; e=$?; echo "NEW CHECK | exit $e" >> "$S"
if [ $e -ne 0 ]; then cat "$OUT/new/check.txt" >> "$S"; echo "STOPPED: syntax check failed, no run (either leg: same file)" >> "$S"; exit $e; fi
( cd flyDiy && rm -rf tools/.joincache && node tools/build.js ) > "$OUT/new/build.txt" 2>&1; e=$?; echo "NEW BUILD | exit $e" >> "$S"
[ $e -eq 0 ] || leg_ok_new=0
{ echo "leg NEW tree HEAD $(git rev-parse HEAD)"; echo "version.json after its own build: $(cat flyDiy/version.json)"; echo "card $CARD sha1 $(git hash-object flyDiy/$CARD)"; echo "probe sha1 $(git hash-object flyDiy/tools/perf/pose_roll_probe.js)"; } > "$OUT/meta_new.txt"
# --- LIVE tree: worktree, overlay, check + build
{ git fetch -q origin "$LIVE_SHA" 2>/dev/null || git fetch -q origin master; } ; git worktree add --detach "$LIVE" "$LIVE_SHA" > "$OUT/live/worktree.txt" 2>&1; e=$?
echo "LIVE WORKTREE | exit $e" >> "$S"; [ $e -eq 0 ] || leg_ok_live=0
if [ $leg_ok_live = 1 ]; then
  cp flyDiy/tools/perf/pose_roll_probe.js "$LIVE/flyDiy/tools/perf/pose_roll_probe.js"
  for m in flyDiy/node_modules node_modules; do [ -d "$m" ] && [ ! -e "$LIVE/$m" ] && ln -s "$NEW/$m" "$LIVE/$m" && echo "linked $m from NEW (installed packages, not source)" >> "$OUT/live/worktree.txt"; done
  if [ -f "$LIVE/flyDiy/$CARD" ] && cmp -s "flyDiy/$CARD" "$LIVE/flyDiy/$CARD"; then cardnote="card identical on live (not copied)"; else cp "flyDiy/$CARD" "$LIVE/flyDiy/$CARD"; cardnote="card DIFFERED or missing on live: copied from NEW"; fi
  ( cd "$LIVE" && node --check flyDiy/tools/perf/pose_roll_probe.js ) > "$OUT/live/check.txt" 2>&1; e=$?; echo "LIVE CHECK | exit $e" >> "$S"; [ $e -eq 0 ] || leg_ok_live=0
  ( cd "$LIVE/flyDiy" && rm -rf tools/.joincache && node tools/build.js ) > "$OUT/live/build.txt" 2>&1; e=$?; echo "LIVE BUILD | exit $e" >> "$S"; [ $e -eq 0 ] || leg_ok_live=0
  { echo "leg LIVE tree HEAD $(git -C "$LIVE" rev-parse HEAD) (want $LIVE_SHA)"; echo "version.json after its own build: $(cat "$LIVE/flyDiy/version.json")"; echo "$cardnote"; echo "card sha1 $(git hash-object "$LIVE/flyDiy/$CARD")"; echo "probe sha1 $(git hash-object "$LIVE/flyDiy/tools/perf/pose_roll_probe.js")"; echo "files changed vs its HEAD (overlay + build):"; git -C "$LIVE" status --porcelain | head -40; } > "$OUT/meta_live.txt"
fi
cat "$OUT/meta_new.txt" "$OUT/meta_live.txt" 2>/dev/null >> "$S"
run() { # leg dir name args...
  local leg=$1 dir=$2 name=$3; shift 3
  if [ "$leg" = new ] && [ $leg_ok_new = 0 ]; then echo "STEP $leg $name | SKIPPED: leg build failed" >> "$S"; return; fi
  if [ "$leg" = live ] && [ $leg_ok_live = 0 ]; then echo "STEP $leg $name | SKIPPED: leg setup failed" >> "$S"; return; fi
  ( cd "$dir/flyDiy" && node tools/perf/pose_roll_probe.js "$@" --out "$OUT/$leg/$name" ) > "$OUT/$leg/$name.log" 2>&1; local e=$?
  echo "STEP $leg $name | exit $e $(date -u +%T)" >> "$S"
  { echo "---- $leg $name"; grep -E "^n[0-9]|TRACK|airborne|apcap|apTaxi|apRoll|apAir|exit" "$OUT/$leg/$name.log" | tail -40; } >> "$S"
}
run new  "$NEW"  n12-w7-ap   --n 12 --at w7 --by ap
run live "$LIVE" n12-w7-ap   --n 12 --at w7 --by ap
run new  "$NEW"  n12-w7-hand --n 12 --at w7 --by hand
run live "$LIVE" n12-w7-hand --n 12 --at w7 --by hand
run new  "$NEW"  n12-home    --n 12 --at home --by hand,ap
run new  "$NEW"  n50-n128    --n 50,128 --at home,w7 --by hand,ap
git worktree remove --force "$LIVE" > /dev/null 2>&1
echo "DONE poseroll-8 $(date -u +%FT%TZ)" >> "$S"
