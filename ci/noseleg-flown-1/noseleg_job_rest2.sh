#!/usr/bin/env bash
# ci input noseleg-flown-1 (not for merging): A0's asks on b01 / noseanchor (26 Dec eve).
#  (2) the Cessna STOL and the Cherokee, flown: the card as the GAME's load door makes it (the page's join, pj.js) on the
#      tree before COWL-FRAME's page (PRE = d4c6a89cf^ = 30bc6dbc9c, 23 Dec 05:50), on noseleg-1 (FIX 09b4b1471) and on the
#      cowl (noseanchor a864e8594 with s2Anchor 1 = COWL-FRAME's gear, today's master), each flown on noseleg-1's physics
#      (sf.js: stance, prop clearance, tail strike, TOUR's two game flights); PRE also on its own physics
#  (3) the T-RUEX of 26 Dec, Twin Otter v2, the Pipistrel Starter: both choices' stance (fuselage = FIX, cowl = noseanchor 1)
# From flyDiy/ of THIS branch: bash ci_input/flown/job.sh <out>   (~2-3 h on 4 cores)
OUT=${1:?out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
PRE=30bc6dbc9c454b9a806e1f44de43fb22984d394e; FIX=09b4b1471b759abdfcc24f743ca9dc5b7d2fe502; NA=a864e8594670e899203e6b4b540c3af4a6f8588f
IN=/tmp/fl_in; rm -rf "$IN"; cp -r ci_input/flown "$IN"; J=$OUT/joined; mkdir -p "$J"
st() { echo "$(date -u +%T) $*" >> "$OUT/steps.txt"; }
mk() { local n=$1 sha=$2 d=/tmp/fl_wt_$1; git worktree remove -f "$d" 2>/dev/null; git worktree add -f --detach "$d" "$sha" >/dev/null 2>&1
       local h; h=$(git -C "$d" rev-parse HEAD); [ "$h" = "$sha" ] || { st "TREE $n HEAD $h != $sha - STOP"; exit 1; }
       ( cd "$d/flyDiy" && node tools/build.js > "$OUT/build_$n.txt" 2>&1 ); st "tree $n $sha build exit $?"; }
pj() { local n=$1 tag=$2 an=$3; ( cd /tmp/fl_wt_$n/flyDiy && node --max-old-space-size=6144 "$IN/pj.js" "$J" "$tag" $an > "$OUT/pj_$tag.txt" 2>&1 ); st "pj $tag exit $?"; }
sf() { local n=$1 lab=$2; shift 2; ( cd /tmp/fl_wt_$n/flyDiy && FLYDIY_RAW_BUILDS=1 node --max-old-space-size=4096 "$IN/sf.js" "$@" > "$OUT/sf_$lab.txt" 2>&1 ); st "sf $lab exit $?"; }
st "WORKER-4: the container restarted at 02:56Z, during sf fly_pre and sf fly_fix (their cut outputs kept as *_cut_by_restart.txt); the three joins were done, so this resumes at the flights (two at a time), stand_3 and the summary"
sf fix fly_pre $J/stol__pre.json $J/cherokee__pre.json &
sf fix fly_fix $J/stol__fix.json $J/cherokee__fix.json &
wait
sf fix fly_cowl $J/stol__cowl.json $J/cherokee__cowl.json &
sf pre fly_pre_own $J/stol__pre.json $J/cherokee__pre.json &
wait
sf fix stand_3 --nofly $J/truex26__fix.json $J/truex26__cowl.json $J/twinotter2__fix.json $J/twinotter2__cowl.json $J/pipistrel__fix.json $J/pipistrel__cowl.json $J/truex26__pre.json $J/pipistrel__pre.json
{ echo "DONE noseleg-flown-1: PRE $PRE (before COWL-FRAME's page) | FIX $FIX (noseleg-1) | NA $NA (noseanchor; cowl = s2Anchor 1)"; echo; cat "$OUT/steps.txt"; echo
  echo "== the drawn stance per tree (the page's join; CAGE_GEAR.pitch in RADIANS, deck at rest = -pitch):"; grep -h '^\(STANCE\|ERROR\)' "$OUT"/pj_pre.txt "$OUT"/pj_fix.txt "$OUT"/pj_cowl.txt | cut -c1-400
  echo; echo "== (2) STOL + Cherokee on noseleg-1's physics (pre / fix / cowl):"; grep -h '^\(GEOM\|STAND\|FLY\|ERROR\)' "$OUT"/sf_fly_pre.txt "$OUT"/sf_fly_fix.txt "$OUT"/sf_fly_cowl.txt | cut -c1-600
  echo; echo "== (2) PRE on its own physics:"; grep -h '^\(GEOM\|STAND\|FLY\|ERROR\)' "$OUT"/sf_fly_pre_own.txt | cut -c1-600
  echo; echo "== (3) both choices' stance (fix = on the fuselage, cowl = on the cowl; pre = before 23 Dec where the file existed):"; grep -h '^\(GEOM\|STAND\|ERROR\)' "$OUT"/sf_stand_3.txt | cut -c1-500
  echo DONE-SUM; } > "$OUT/summary.txt"
for n in pre fix na; do git worktree remove -f /tmp/fl_wt_$n; done; git worktree prune
