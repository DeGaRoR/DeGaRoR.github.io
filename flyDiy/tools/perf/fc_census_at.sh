#!/bin/bash
# PERF-LEAD 8 Dec: the FRAMECOST bisect off the box (a cloud worker). For each SHA: checkout, build, the cub census,
# the stand's world.terrainH (good = 137.5 hotfix 30, bad = 140.5 master) and the stand's uniform3f.
# usage (from the repo root, the script copied out first): bash /tmp/fc_census_at.sh <out dir> <sha> [<sha> ...]
OUT=$(cd "$1" 2>/dev/null && pwd || { mkdir -p "$1"; cd "$1"; pwd; }); shift
ROOT=$(git rev-parse --show-toplevel); START=$(git rev-parse HEAD)
pick='const fs=require("fs");const L=fs.readFileSync(process.argv[1],"utf8").trim().split(String.fromCharCode(10));let j;try{j=JSON.parse(L.pop())}catch(e){console.log("ERR ERR");process.exit(0)}const s=j.views&&j.views.stand;const f=(o,k)=>{if(!o||typeof o!=="object")return null;if(o[k]!=null)return o[k];for(const x in o){const r=f(o[x],k);if(r!=null)return r}return null};console.log(f(s,"world.terrainH")+" "+f(s,"uniform3f"))'
for S in "$@"; do
  cd "$ROOT" && git checkout -q -f "$S" && git clean -fdq flyDiy
  cd flyDiy
  if node tools/build.js > "$OUT/build_$S.out" 2>&1; then
    node --max-old-space-size=4096 tools/_framecost_check.js --census cub > "$OUT/census_$S.json" 2> "$OUT/census_$S.err"
    v=$(node -e "$pick" "$OUT/census_$S.json")
  else v="BUILD-FAILED -"; fi
  t=${v%% *}; case "$t" in 137.5) w=GOOD;; 140.5) w=BAD;; *) w=SKIP;; esac
  echo "$S terrainH $t uniform3f ${v#* } $w $(git log --oneline -1 | cut -c11-90)" | tee -a "$OUT/summary.txt"
done
cd "$ROOT" && git checkout -q -f "$START" && git clean -fdq flyDiy
