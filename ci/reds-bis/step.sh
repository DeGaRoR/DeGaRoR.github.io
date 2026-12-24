#!/bin/bash
# one bisect step (bis.sh): build the checked-out tree, run $PROBE in flyDiy/, put the tree back.
# exit 0 good, 1 bad, 125 skip (a build that fails, a probe that cannot run, a probe past 25 min)
cd "$ROOT/flyDiy" || exit 125
s=$(git rev-parse --short=9 HEAD)
d=$(git log -1 --format='%ad %s' --date=short | cut -c1-120)
[ -n "${PRE:-}" ] && (cd "$ROOT" && bash -c "$PRE") >> "$OUTA/pre_$s.log" 2>&1   # (PRE: an optional edit before the build, put back by the reset below)
node tools/build.js > /tmp/reds-bis/build.log 2>&1; b=$?
if [ $b -ne 0 ]; then
  echo "$s BUILD FAIL $(tail -2 /tmp/reds-bis/build.log | tr '\n' ' ' | cut -c1-200) | $d" >> "$OUTA/steps.txt"
  git -C "$ROOT" reset -q --hard; exit 125
fi
timeout ${STEP_CUT:-1500} bash -c "$PROBE" > "$OUTA/probe_$s.log" 2>&1; r=$?
echo "$s exit $r | $d" >> "$OUTA/steps.txt"
git -C "$ROOT" reset -q --hard
case $r in 0) exit 0 ;; 124|125) exit 125 ;; *) exit 1 ;; esac
