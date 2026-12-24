#!/bin/bash
# livery-pod-3 (* Livery, 24 Dec): POD's FLOATS def + sheet moved between brutus-1 merges b1bf1f6a8 (old eb71960f:180770) and
# 6f3555491 (new 17b497c3:180994) - livery-pod-1/2. Bisect on the floats digest in that range, key diff at the first mover.
# Forced checkouts, built. Never commits; writes only ci/livery-pod-3/. Usage: bash livery_pod_3.sh (pod_dump.js beside it)
set -u
REPO=$(pwd); OUT=$REPO/ci/livery-pod-3; mkdir -p "$OUT"; LOG=$OUT/summary.txt
M=b1bf1f6a8d05f3cac25a79a4e9e0e1033bebaf26
TIP=6f35554915a9ba88fa7156eb83de3ab207616972
DUMP=${DUMP:-$(cd "$(dirname "$0")" && pwd)/pod_dump.js}
cp "$DUMP" "$OUT/pod_dump.js"; DUMP=$OUT/pod_dump.js
export FLYDIY_PROCURE_NOCACHE=1 FLYDIY_JOIN_NOCACHE=1
git fetch -q origin claude/a0-brutus-1 master || true
WT=$REPO/../livery-pod3-wt
[ -d "$WT" ] || git worktree add -q --detach "$WT" $M
echo "livery-pod-3: master $M, brutus tip $TIP" > "$LOG"
V=""
at() {   # at <sha> [--json <dir>] -> V = the cub's digest; the five lines in the log
  local s=$1; shift
  cd "$WT" && git checkout -q -f --detach "$s" && git clean -fdq flyDiy
  if [ "$(git rev-parse HEAD)" != "$s" ]; then echo "CHECKOUT FAILED $s" >> "$LOG"; V=ERR; cd "$REPO"; return; fi
  (cd flyDiy && node tools/build.js > "$OUT/build_last.log" 2>&1) || echo "build FAILED at $s" >> "$LOG"
  local o; o=$(timeout 900 node --max-old-space-size=4096 "$DUMP" "$WT/flyDiy" "${2:-$OUT/tmp}" ${1:-} 2>&1)
  echo "-- ${s:0:10}: $(echo "$o" | grep '^DIG' | tr '\n' ' ')" >> "$LOG"
  echo "$o" | grep -v '^DIG' | tail -3 >> "$LOG"
  V=$(echo "$o" | grep '^DIG floats ' | cut -d' ' -f3)
  git checkout -q -f -- . ; cd "$REPO"
}
at $M; VM=$V
at $TIP; VT=$V
echo "floats: old $VM, new $VT" >> "$LOG"
if [ "$VM" = "$VT" ]; then echo "the cub's def does not move between master and the tip: nothing to bisect" >> "$LOG"
else
  mapfile -t L < <(git log --first-parent --reverse --format=%H "$M..$TIP")
  lo=-1; hi=$((${#L[@]} - 1))          # L[lo] (or master) = old digest, L[hi] = new
  while [ $((hi - lo)) -gt 1 ]; do
    mid=$(((lo + hi) / 2)); at "${L[$mid]}"
    if [ "$V" = "$VM" ]; then lo=$mid; else hi=$mid; fi
  done
  BAD=${L[$hi]}; PAR=$(git rev-parse "$BAD^1")
  echo "FIRST MOVING MERGE: $BAD ($(git log -1 --format=%s "$BAD" | cut -c1-160))" >> "$LOG"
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
  head -120 "$OUT/keydiff.txt" >> "$LOG"
fi
rm -rf "${OUT:?}/tmp" "${OUT:?}/par" "${OUT:?}/bad"
echo "livery-pod-3 DONE" >> "$LOG"
cat "$LOG"
