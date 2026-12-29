#!/usr/bin/env bash
# w8probe (* Engines · heat, 29 Dec 2026; A0: the w8 count). Node only; the ms are a cloud worker's, read them against each other.
# B = HEAD^ = deform-obstarm-1 (2f093ef844) + CEIL-GRID 7c (121bf8eb1b) merged (probe only). Its switches give A0's four:
#   base  = FLYDIY_CEILGRID=0 + params.obstArmOld     +obstarm = FLYDIY_CEILGRID=0     +ceilgrid = obstArmOld     both = none
# and master 4d5ce1961a, built in a worktree of its own, as the control. C172 at w8, w1, w20: 300 frames standing, 600 slow taxi.
# Two rounds, interleaved; then a CPU profile at w8 for master and both (the self time by function).
#   bash ci/w8probe/run.sh <outdir>   -> <outdir>/summary.txt ends in DONE
OUT=${1:-$PWD/ci/w8probe-out}; mkdir -p "$OUT/prof"; S="$OUT/summary.txt"; : > "$S"
echo "B $(git rev-parse HEAD^) (probe merge; HEAD $(git rev-parse --short HEAD) = + ci)" >> "$S"
( cd flyDiy && node tools/build.js > "$OUT/build.log" 2>&1 ); echo "build exit $?" >> "$S"
MW="$PWD/../w8probe-master"; rm -rf "$MW"
timeout 120 git fetch -q origin 4d5ce1961ac5bdebe7b897116c4d3ba3b261cf7d:refs/w8probe/master 2>>"$OUT/master.log" || timeout 120 git fetch -q origin master:refs/w8probe/master 2>>"$OUT/master.log"
git worktree add -f "$MW" refs/w8probe/master >> "$OUT/master.log" 2>&1; echo "master $(git -C "$MW" rev-parse --short HEAD)" >> "$S"
( cd "$MW/flyDiy" && node tools/build.js >> "$OUT/master.log" 2>&1 ); echo "master build exit $?" >> "$S"
SP=w8,w1,w20; P=ci/w8probe/probe.js
for r in 1 2; do
  echo "== round $r" >> "$S"
  timeout 900 node $P "$MW/flyDiy" master $SP 2>&1 | tee -a "$OUT/raw.log" | grep -v '^#' >> "$S"
  FLYDIY_CEILGRID=0 timeout 900 node $P flyDiy base $SP old 2>&1 | tee -a "$OUT/raw.log" | grep -v '^#' >> "$S"
  FLYDIY_CEILGRID=0 timeout 900 node $P flyDiy +obstarm $SP 2>&1 | tee -a "$OUT/raw.log" | grep -v '^#' >> "$S"
  timeout 900 node $P flyDiy +ceilgrid $SP old 2>&1 | tee -a "$OUT/raw.log" | grep -v '^#' >> "$S"
  timeout 900 node $P flyDiy both $SP 2>&1 | tee -a "$OUT/raw.log" | grep -v '^#' >> "$S"
done
echo "== CPU profile at w8 (stand + taxi, self time)" >> "$S"
( cd "$OUT/prof" && timeout 900 node --cpu-prof --cpu-prof-name=master.cpuprofile "$OLDPWD/$P" "$MW/flyDiy" master w8 > master.txt 2>&1 )
( cd "$OUT/prof" && timeout 900 node --cpu-prof --cpu-prof-name=both.cpuprofile "$OLDPWD/$P" "$OLDPWD/flyDiy" both w8 > both.txt 2>&1 )
for v in master both; do echo "-- $v" >> "$S"; node ci/w8probe/prof.js "$OUT/prof/$v.cpuprofile" 25 >> "$S" 2>&1; done
gzip -f "$OUT"/prof/*.cpuprofile 2>/dev/null
git worktree remove --force "$MW" >/dev/null 2>&1
echo DONE >> "$S"
