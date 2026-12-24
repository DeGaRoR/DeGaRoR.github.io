#!/bin/bash
# livery-pod-2 (* Livery, 24 Dec): POD's floats def moves at heads-1 97d4274d0 (eb71960f:180770 -> 17b497c3:180994, livery-pod-2).
# The five defs as JSON at heads-1's parent and at heads-1, and the key-path diff. Forced checkouts, built. Never commits;
# + GATE POD --show on the tip (is anything FLOWN on the floats moved?). Writes only ci/livery-pod-2/. Usage from the repo root of a full clone: bash livery_pod_2.sh (pod_dump.js beside it)
set -u
REPO=$(pwd); OUT=$REPO/ci/livery-pod-2; mkdir -p "$OUT"; LOG=$OUT/summary.txt
M=9bc7a13a5ca5b3ca8282cd3131a76da4e91ead44
TIP=c3e5270997a0f2db2ca2e19e244820a2739cc13d
DUMP=${DUMP:-$(cd "$(dirname "$0")" && pwd)/pod_dump.js}
cp "$DUMP" "$OUT/pod_dump.js"; DUMP=$OUT/pod_dump.js
export FLYDIY_PROCURE_NOCACHE=1 FLYDIY_JOIN_NOCACHE=1
git fetch -q origin claude/a0-brutus-1 master || true
WT=$REPO/../livery-pod2-wt
[ -d "$WT" ] || git worktree add -q --detach "$WT" $M
echo "livery-pod-2: master $M, brutus tip $TIP" > "$LOG"
V=""
at() {   # at <sha> [--json <dir>] -> V = the cub's digest; the five lines in the log
  local s=$1; shift
  cd "$WT" && git checkout -q -f --detach "$s" && git clean -fdq flyDiy
  if [ "$(git rev-parse HEAD)" != "$s" ]; then echo "CHECKOUT FAILED $s" >> "$LOG"; V=ERR; cd "$REPO"; return; fi
  (cd flyDiy && node tools/build.js > "$OUT/build_last.log" 2>&1) || echo "build FAILED at $s" >> "$LOG"
  local o; o=$(timeout 900 node --max-old-space-size=4096 "$DUMP" "$WT/flyDiy" "${2:-$OUT/tmp}" ${1:-} 2>&1)
  echo "-- ${s:0:10}: $(echo "$o" | grep '^DIG' | tr '\n' ' ')" >> "$LOG"
  echo "$o" | grep -v '^DIG' | tail -3 >> "$LOG"
  V=$(echo "$o" | grep '^DIG cub ' | cut -d' ' -f3)
  git checkout -q -f -- . ; cd "$REPO"
}
BAD=97d4274d07; BAD=$(git rev-parse $BAD); PAR=$(git rev-parse "$BAD^1")
echo "heads-1 $BAD, parent $PAR" >> "$LOG"
  at "$PAR" --json "$OUT/par"; at "$BAD" --json "$OUT/bad"
  node -e '
const fs = require("fs"), [a, b] = process.argv.slice(1), out = [];
function walk(x, y, p) {
  if (out.length >= 200) return;
  if (JSON.stringify(x) === JSON.stringify(y)) return;
  if (x && y && typeof x === "object" && typeof y === "object") {
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], p + (Array.isArray(x) ? "[" + k + "]" : "." + k));
  } else out.push(p + ": " + JSON.stringify(x === undefined ? "(absent)" : x).slice(0, 120) + " -> " + JSON.stringify(y === undefined ? "(absent)" : y).slice(0, 120));
}
for (const k of ["cub", "jodel", "c172", "floats", "twinf"]) {
  const fa = a + "/" + k + ".json", fb = b + "/" + k + ".json";
  if (!fs.existsSync(fa) || !fs.existsSync(fb)) { console.log("== " + k + ": missing"); continue; }
  out.length = 0; walk(JSON.parse(fs.readFileSync(fa, "utf8")), JSON.parse(fs.readFileSync(fb, "utf8")), k);
  console.log("== " + k + ": " + out.length + " differing leaves" + (out.length >= 200 ? " (first 200)" : "")); console.log(out.join("\n"));
}' "$OUT/par" "$OUT/bad" > "$OUT/keydiff.txt" 2>&1
cat "$OUT/keydiff.txt" >> "$LOG"
# GATE POD itself on the brutus tip, every row (--show): the floats's def, sheet, certificate and 300 flown steps
cd "$WT" && git checkout -q -f --detach $TIP && git clean -fdq flyDiy && (cd flyDiy && node tools/build.js > "$OUT/build_tip.log" 2>&1 && timeout 1800 node --max-old-space-size=4096 tools/_pod_check.js --show > "$OUT/pod_tip.log" 2>&1); echo "POD tip exit $?" >> "$LOG"
grep -E "FAIL|floats|GATE POD" "$OUT/pod_tip.log" | head -60 >> "$LOG"; git checkout -q -f -- . ; cd "$REPO"
rm -rf "${OUT:?}/tmp" "${OUT:?}/par" "${OUT:?}/bad"
echo "livery-pod-2 DONE" >> "$LOG"
cat "$LOG"
