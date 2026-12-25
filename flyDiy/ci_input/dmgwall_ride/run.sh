#!/usr/bin/env bash
# ci input wallride-1 (Planes, not for merging): DMGWALL-RIDE's proof - GATE DMGWALL's metal Cessna trunk-2.5, the wall
# riding its covering triangle (ride) against the old riding (noride: DMGWALL_WALLRIDE=0), on ONE tree (the cure, off
# claude/a0-physics-1), 24 ensemble members per arm (member 0 + 23 nudged, the gate's own perturbation), the study's
# inheritance scheme only. Member 0 of the ride arm also holds the GPU's mirror against the CPU (m.mirrorMax).
# Run from flyDiy/:   bash ci_input/dmgwall_ride/run.sh <outdir> <sized|unsized> [chunk]   chunk 1 = members 0-11,
# 2 = 12-23, no chunk = both. sized: the card as committed (trial-3's map); unsized: its spec.sizing stripped (live's case).
set -u
OUT=${1:?outdir}; SZ=${2:?sized or unsized}; CH=${3:-all}; mkdir -p "$OUT"
cd "$(dirname "$0")/../.." || exit 9
SUM="$(cd "$(dirname "$0")" && pwd)/sum.js"
if [ ! -f "$OUT/.prepared" ]; then
  node tools/build.js > "$OUT/build.txt" 2>&1; echo "build exit $?" >> "$OUT/steps.txt"
  if [ "$SZ" = unsized ]; then node -e "const fs=require('fs'),f='builds/cessna172r_2026-11-08.json',j=JSON.parse(fs.readFileSync(f,'utf8'));const had=!!j.spec.sizing;delete j.spec.sizing;fs.writeFileSync(f,JSON.stringify(j));console.log('sizing stripped (had one: '+had+')')" >> "$OUT/steps.txt" 2>&1
  else git checkout -- builds/cessna172r_2026-11-08.json; echo 'sizing as committed' >> "$OUT/steps.txt"; fi
  node -e "const L=require('./tools/_treecrash_lib.js');const d=L.defOf('metal');console.log('probe sizing '+(d.spec.sizing?'SIZED':'unsized')+' beams '+d.beams.length)" >> "$OUT/steps.txt" 2>&1
  touch "$OUT/.prepared"
fi
mem() { local a=$1 b=$2 s; for s in $(seq $a $b); do if [ $s = 0 ]; then printf 'trunk-2.5 '; else printf 'trunk-2.5#%s ' $s; fi; done; }
chunk() {   # $1 first member, $2 last: per arm, 3 processes of 4 members each
  local a=$1 b=$2 arm W i lo hi pids=()
  for arm in ride noride; do
    W=1; [ $arm = noride ] && W=0
    for i in 0 1 2; do
      lo=$((a + 4 * i)); hi=$((lo + 3)); [ $hi -gt $b ] && hi=$b; [ $lo -gt $b ] && continue
      local cs; cs=$(mem $lo $hi | tr ' ' ',' | sed 's/,$//')
      ( DMGWALL_WALLRIDE=$W FLYDIY_CERT=1 node --max-old-space-size=6144 tools/_dmg_wall_study.js --build metal --cases "$cs" --schemes inh \
          --out "$OUT/${arm}_${lo}-${hi}.json" > "$OUT/${arm}_${lo}-${hi}.log" 2>&1; echo "$arm $lo-$hi exit $?" >> "$OUT/steps.txt" ) &
      pids+=($!)
    done
    wait "${pids[@]}"; pids=()
  done
}
echo "chunk $CH start $(date -u +%H:%M:%S)" >> "$OUT/steps.txt"
case $CH in
  1) chunk 0 11 ;;
  2) chunk 12 23 ;;
  all) chunk 0 11; node "$SUM" "$OUT" > "$OUT/summary.txt" 2>&1; chunk 12 23 ;;
esac
echo "chunk $CH end $(date -u +%H:%M:%S)" >> "$OUT/steps.txt"
node "$SUM" "$OUT" > "$OUT/summary.txt" 2>&1
