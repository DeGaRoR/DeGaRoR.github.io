#!/usr/bin/env bash
# ci input dmgwall-keel-1 (Planes, not for merging): GATE DMGWALL's metal Cessna trunk-2.5, keel vs no keel, on ONE tree
# (Deform's claude/deform-sizing-4 62e82484c1 + a FLYDIY_NOKEEL=1 switch in clampSpec), both arms UNSIZED (the card's
# spec.sizing stripped here, so neither arm takes a map), 24 ensemble members per arm (member 0 + 23 nudged, the gate's
# own perturbation), the study's inheritance scheme only, each member's leak shares and its leak by wall group kept.
# Run from flyDiy/:   bash ci_input/dmgwall_keel/run.sh <outdir> [chunk]     chunk 1 = members 0-11, chunk 2 = 12-23,
# no chunk = both in turn. ARMS="live" (dmgwall-live-1): one arm, no switch (a tree without FIN-KEEL).
# After each chunk: node "$SUM" <outdir> > <outdir>/summary.txt
set -u
OUT=${1:?outdir}; CH=${2:-all}; mkdir -p "$OUT"
cd "${FLYDIY_DIR:-$(dirname "$0")/../..}" || exit 9   # (FLYDIY_DIR: the bisect driver runs these copies from /tmp on each point's tree)
SUM="$(cd "$(dirname "$0")" && pwd)/sum.js"
if [ ! -f "$OUT/.prepared" ]; then
  node tools/build.js > "$OUT/build.txt" 2>&1; echo "build exit $?" >> "$OUT/steps.txt"
  [ "${KEEP_SIZING:-0}" = 1 ] && echo 'sizing KEPT (KEEP_SIZING=1)' >> "$OUT/steps.txt" || node -e "const fs=require('fs'),f='builds/cessna172r_2026-11-08.json',j=JSON.parse(fs.readFileSync(f,'utf8'));const had=!!j.spec.sizing;delete j.spec.sizing;fs.writeFileSync(f,JSON.stringify(j));console.log('sizing stripped (had one: '+had+')')" >> "$OUT/steps.txt" 2>&1
  for E in 0 1; do
    FLYDIY_NOKEEL=$E node -e "const L=require('./tools/_treecrash_lib.js');const d=L.defOf('metal');console.log('probe NOKEEL=$E keel '+JSON.stringify(d.spec.tail.keel||null)+' sizing '+(d.spec.sizing?'SIZED':'unsized')+' beams '+d.beams.length+' nodes '+(d.nodes?d.nodes.length:'?'))" >> "$OUT/steps.txt" 2>&1
  done
  touch "$OUT/.prepared"
fi
mem() { local a=$1 b=$2 s; for s in $(seq $a $b); do if [ $s = 0 ]; then printf 'trunk-2.5 '; else printf 'trunk-2.5#%s ' $s; fi; done; }
chunk() {   # $1 first member, $2 last: per arm, 3 processes of 4 members each
  local a=$1 b=$2 arm E i lo hi pids=()
  for arm in ${ARMS:-keel nokeel}; do
    E=0; [ $arm = nokeel ] && E=1
    for i in 0 1 2; do
      lo=$((a + 4 * i)); hi=$((lo + 3)); [ $hi -gt $b ] && hi=$b; [ $lo -gt $b ] && continue
      local cs; cs=$(mem $lo $hi | tr ' ' ',' | sed 's/,$//')
      ( FLYDIY_NOKEEL=$E FLYDIY_CERT=1 node --max-old-space-size=6144 tools/_dmg_wall_study.js --build metal --cases "$cs" --schemes inh \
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
  3) chunk 24 35 ;;
  4) chunk 36 47 ;;
  48) chunk 0 11; chunk 12 23; chunk 24 35; chunk 36 47 ;;
  all) chunk 0 11; node "$SUM" "$OUT" > "$OUT/summary.txt" 2>&1; chunk 12 23 ;;
esac
echo "chunk $CH end $(date -u +%H:%M:%S)" >> "$OUT/steps.txt"
node "$SUM" "$OUT" > "$OUT/summary.txt" 2>&1
