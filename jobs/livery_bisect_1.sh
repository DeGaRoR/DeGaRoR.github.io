#!/bin/bash
# livery-bisect-1 (* Livery, for A0 Assist, 24 Dec): which brutus-1 merge turns two rows red.
#   PROCURE   red = a FAIL line naming  meridian|c172f|engine=io360
#   ENGCONFIG red = the cards row says   four: DIFFERS
# Steps = the first-parent merges of claude/a0-brutus-1 from master 9bc7a13a5 to c188bbbbe.
# Both gates run at each tested point (in parallel); the next point is the middle of the wider open range.
# Usage, from the repo root of a full clone:  bash livery_bisect_1.sh   (results in ci/livery-bisect-1/)
# Push ci/livery-bisect-1/ to claude/ci-results-livery-bisect-1 after each point (summary.txt is rewritten each time).
set -u
REPO=$(pwd)
M=9bc7a13a5ca5b3ca8282cd3131a76da4e91ead44
T=c188bbbbe9d4af2d05ff6ba86d2f4902970b37d8
OUT=$REPO/ci/livery-bisect-1
mkdir -p "$OUT"
git fetch -q origin claude/a0-brutus-1 master || true
git cat-file -e $T || { echo "missing $T"; exit 1; }
mapfile -t L < <(git rev-list --first-parent --reverse $M..$T)
N=${#L[@]}
WT=$REPO/../livery-bisect-wt
[ -d "$WT" ] || git worktree add -q --detach "$WT" $M
LOG=$OUT/steps.txt; : > "$LOG"

sha_at() { if [ "$1" -lt 0 ]; then echo $M; else echo "${L[$1]}"; fi; }
name_at() { if [ "$1" -lt 0 ]; then echo "master 9bc7a13a5"; else git log -1 --format='%h %s' "${L[$1]}" | cut -c1-150; fi; }

# test_at <index> -> sets P E (1 = red, 0 = green, x = could not run)
test_at() {
  local i=$1 s; s=$(sha_at "$i")
  cd "$WT" && git checkout -q --detach "$s" && git clean -fdq flyDiy
  if ! (cd flyDiy && node tools/build.js > "$OUT/build_$i.log" 2>&1); then P=x; E=x; cd "$REPO"; return; fi
  cd flyDiy
  ( timeout 1500 node --max-old-space-size=4096 tools/_procure_check.js > "$OUT/procure_$i.log" 2>&1 ) &
  ( timeout 1200 node --max-old-space-size=4096 tools/_engconfig_check.js > "$OUT/engconfig_$i.log" 2>&1 ) &
  wait
  cd "$REPO"
  if grep -q '^GATE PROCURE' "$OUT/procure_$i.log"; then P=0; grep -q 'FAIL.*meridian|c172f|engine=io360' "$OUT/procure_$i.log" && P=1; else P=x; fi
  if grep -q '^GATE ENGCONFIG' "$OUT/engconfig_$i.log"; then E=0; grep -q 'four: DIFFERS' "$OUT/engconfig_$i.log" && E=1; else E=x; fi
  echo "$i $s PROCURE=$P ENGCONFIG=$E | $(name_at "$i")" | tee -a "$LOG"
}

summary() {
  {
    echo "livery-bisect-1 $1"
    echo "range: master 9bc7a13a5 .. brutus-1 c188bbbbe, $N first-parent merges (index 0 = the first merge, -1 = master)"
    echo "PROCURE   open range ($pLo green, $pHi red)  -> first red: $( [ $((pHi - pLo)) -le 1 ] && name_at $pHi || echo 'not yet' )"
    echo "ENGCONFIG open range ($eLo green, $eHi red)  -> first red: $( [ $((eHi - eLo)) -le 1 ] && name_at $eHi || echo 'not yet' )"
    echo; echo "points tested:"; cat "$LOG"
  } > "$OUT/summary.txt"
}

pLo=-1; pHi=$((N - 1)); eLo=-1; eHi=$((N - 1))
summary "RUNNING (checking the two ends)"
test_at -1; [ "$P" = 1 ] && pLo=x; [ "$E" = 1 ] && eLo=x
test_at $((N - 1)); [ "$P" = 0 ] && pHi=x; [ "$E" = 0 ] && eHi=x
if [ "$pLo" = x ] || [ "$pHi" = x ] || [ "$eLo" = x ] || [ "$eHi" = x ]; then
  # an end did not behave as expected: keep only the gate(s) whose ends are green-master / red-tip
  [ "$pLo" = x ] || [ "$pHi" = x ] && { pLo=0; pHi=0; }
  [ "$eLo" = x ] || [ "$eHi" = x ] && { eLo=0; eHi=0; }
fi
summary "RUNNING"
skip=0
while [ $((pHi - pLo)) -gt 1 ] || [ $((eHi - eLo)) -gt 1 ]; do
  if [ $((pHi - pLo)) -ge $((eHi - eLo)) ]; then mid=$(( (pLo + pHi) / 2 + skip )); else mid=$(( (eLo + eHi) / 2 + skip )); fi
  test_at $mid
  if [ "$P" = x ] && [ "$E" = x ]; then skip=$((skip + 1)); [ $skip -gt 3 ] && break; continue; fi
  skip=0
  if [ "$P" != x ] && [ $mid -gt $pLo ] && [ $mid -lt $pHi ]; then if [ "$P" = 1 ]; then pHi=$mid; else pLo=$mid; fi; fi
  if [ "$E" != x ] && [ $mid -gt $eLo ] && [ $mid -lt $eHi ]; then if [ "$E" = 1 ]; then eHi=$mid; else eLo=$mid; fi; fi
  summary "RUNNING"
done
summary "DONE"
cat "$OUT/summary.txt"
