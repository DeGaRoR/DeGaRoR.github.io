#!/bin/bash
# livery-bisect-2 (* Livery, 24 Dec): WHICH brutus-1 merge after cut 3 brought the two reds the caches-off run found on the
# tip (livery-diag-2: c4a7fe190 green, 7facf5224 red). livery-bisect-1 was invalid: after its first build the next
# 'git checkout' aborted on the modified built files, so every later point ran on the first point's tree. Here every
# checkout is FORCED and its HEAD is checked; every cache is off.
#   bash livery_bisect_2.sh procure    the first merge where PROCURE fails 'meridian|c172f|engine=io360'
#   bash livery_bisect_2.sh four       the first merge where the four's rebake differs from its saved file; then, inside
#                                      that diff, the first merge for each of its two parts: eng_coverStyle, the nose tank
# Points are brutus-1's first-parent merges c4a7fe190 (index 0, green) .. 7facf5224 (last index, red). Never commits;
# writes only ci/livery-bisect-2-<mode>/. Run from the repo root of a full clone.
set -u
MODE=${1:?procure or four}
REPO=$(pwd); OUT=$REPO/ci/livery-bisect-2-$MODE; mkdir -p "$OUT"; LOG=$OUT/summary.txt
G=c4a7fe190e72895db5b8b677213d94569e679e9a
R=7facf5224aa320f205dcedd0ef153294cf488045
export FLYDIY_PROCURE_NOCACHE=1 FLYDIY_JOIN_NOCACHE=1
git fetch -q origin claude/a0-brutus-1 || true
git cat-file -e $R^{commit} || { echo "ABORT: $R not in this clone" | tee -a "$LOG"; exit 1; }
mapfile -t PTS < <(echo $G; git rev-list --first-parent --reverse $G..$R)
N=$(( ${#PTS[@]} - 1 ))
WT=$REPO/../livery-bisect2-$MODE-wt
[ -d "$WT" ] || git worktree add -q --detach "$WT" $G
echo "livery-bisect-2 $MODE: caches OFF; $((N + 1)) points, 0 = $G (green), $N = $R (red)" > "$LOG"
for i in "${!PTS[@]}"; do echo "$i ${PTS[$i]} $(git log -1 --format=%s ${PTS[$i]} | cut -c1-110)"; done > "$OUT/points.txt"
declare -A RES
run_point() {   # $1 index; fills RES[$1] (procure: 0/1/x) or the diff file (four)
  local i=$1 s=${PTS[$1]}
  cd "$WT" || exit 1
  git checkout -q -f --detach "$s" && git clean -fdq flyDiy && rm -rf "$WT/flyDiy/tools/.joincache"
  if [ "$(git rev-parse HEAD)" != "$s" ]; then echo "$i $s CHECKOUT FAILED" | tee -a "$LOG"; RES[$i]=x; cd "$REPO"; return; fi
  if ! (cd flyDiy && node tools/build.js > "$OUT/build_$i.log" 2>&1); then echo "$i $s BUILD FAILED" | tee -a "$LOG"; RES[$i]=x; cd "$REPO"; return; fi
  cd flyDiy
  if [ "$MODE" = procure ]; then
    timeout 2400 node --max-old-space-size=4096 tools/_procure_check.js --emit > "$OUT/procure_$i.log" 2>&1
    if ! grep -q '^GATE PROCURE' "$OUT/procure_$i.log"; then RES[$i]=x
    elif grep -q 'FAIL.*meridian|c172f|engine=io360' "$OUT/procure_$i.log"; then RES[$i]=1; else RES[$i]=0; fi
    echo "$i $s PROCURE=${RES[$i]} $(grep -o 'EFF meridian|c172f|engine=io360 .*' "$OUT/procure_$i.log") | $(git log -1 --format=%s | cut -c1-90)" | tee -a "$LOG"
  else
    timeout 1500 node --max-old-space-size=4096 tools/engconfig_fixtures.js --write > "$OUT/write_$i.log" 2>&1
    git diff -U1 -- tools/fixtures/test_copies/build_v10_engcfg_four_2026-10-22.json > "$OUT/four_$i.diff"
    git checkout -q -f -- tools/fixtures/test_copies
    if ! grep -q '^four:' "$OUT/write_$i.log"; then RES[$i]=x; else RES[$i]=done; fi
    echo "$i $s four diff lines $(wc -l < "$OUT/four_$i.diff"): cover=$(has_cover $i) tank=$(has_tank $i) | $(git log -1 --format=%s | cut -c1-90)" | tee -a "$LOG"
  fi
  cd "$REPO"
}
has_cover() { grep -q '^+.*"eng_coverStyle"' "$OUT/four_$1.diff" 2>/dev/null && echo 1 || echo 0; }
has_tank()  { grep -q '^[-+].*"capacity"' "$OUT/four_$1.diff" 2>/dev/null && echo 1 || echo 0; }
any_diff()  { [ -s "$OUT/four_$1.diff" ] && echo 1 || echo 0; }
red() {   # $1 test name, $2 index -> V = 1 red / 0 green / x (no subshell: RES must persist)
  local i=$2
  [ -n "${RES[$i]:-}" ] || run_point "$i"
  if [ "${RES[$i]}" = x ]; then V=x; return; fi
  case $1 in procure) V=${RES[$i]};; four) V=$(any_diff "$i");; cover) V=$(has_cover "$i");; tank) V=$(has_tank "$i");; esac
}
search() {   # $1 test: binary search for the first red index between 0 (green) and N (red)
  local lo=0 hi=$N m v
  while [ $((hi - lo)) -gt 1 ]; do
    m=$(( (lo + hi) / 2 )); red "$1" $m; v=$V
    if [ "$v" = x ]; then echo "  $1: point $m gave no verdict; stopping this search" | tee -a "$LOG"; break; fi
    if [ "$v" = 1 ]; then hi=$m; else lo=$m; fi
  done
  echo "FIRST RED [$1]: $( [ $((hi - lo)) -le 1 ] && echo "index $hi ${PTS[$hi]} $(git log -1 --format=%s ${PTS[$hi]} | cut -c1-160)" || echo "open range $lo..$hi")" | tee -a "$LOG"
  FIRST=$hi
}
if [ "$MODE" = procure ]; then
  search procure
else
  # the ends first, so each part's search knows its own ends
  red four 0; red four $N
  search four
  [ "$(has_cover $N)" = 1 ] && search cover
  [ "$(has_tank $N)" = 1 ] && search tank
  echo "== the four's diff at the tip (four_$N.diff):" >> "$LOG"; head -80 "$OUT/four_$N.diff" >> "$LOG"
fi
echo "livery-bisect-2 $MODE DONE" | tee -a "$LOG"
