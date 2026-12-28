#!/usr/bin/env bash
# crash-2e (* Engines · heat, 28 Dec 2026; WS-733, * Deform + * A0 REDS): the proof column E for crash-2's DC-3 hash.
#   E = 933949d592 (the release candidate rc-2 was cut onto: MOUNT-2 c64c26664b in, the lean cure H out) at ../crash1_E, built
#   fresh. The DC-3 dive alone (ci/crash1/crash.js, the same as crash-2: 60 m/s, 25 m/s down, beside HOME, 1800 steps), 2 runs.
#   Expected (Deform): the end's hash 04b21de9 = crash-2's C (rc-2), careful at rest = live's (1237 of 1237). If E's hash is
#   not C's, H moved something on this dive.
#   bash ci/crash1/run_e.sh <abs out dir>
set -u
unset FLYDIY_GROUND_RASTER
OUT="${1:?out dir}"; mkdir -p "$OUT/r"; S="$OUT/summary.txt"; : > "$S"
ROOT="$(git rev-parse --show-toplevel)"; CI="$ROOT/ci/crash1"; EW="$ROOT/../crash1_E"; E="$EW/flyDiy"
rm -rf "$EW"; git -C "$ROOT" worktree prune
git -C "$ROOT" worktree add -f --detach "$EW" 933949d592 > /dev/null 2>&1; echo "E $(git -C "$EW" rev-parse HEAD) (933949d592: MOUNT-2 in, H out)" | tee -a "$S"
(cd "$E" && node tools/build.js > "$OUT/build_E.log" 2>&1); echo "build E exit $?" | tee -a "$S"
for r in 1 2; do
  (cd "$E" && FLYDIY_GROUND_RASTER=1 timeout 1800 node --max-old-space-size=4000 "$CI/crash.js" . builds/candidates/dc3_2026-10.json "$OUT/r/dc3_E$r.json") > "$OUT/r/dc3_E$r.log" 2>&1
  echo "dc3 E$r (exit $?): $(tail -1 "$OUT/r/dc3_E$r.log" | cut -c1-1000)" | tee -a "$S"
  H=$(grep -o '| hash [0-9a-f]*' "$OUT/r/dc3_E$r.log" | tail -1 | cut -d' ' -f3)
  echo "dc3 E$r hash $H: $([ "$H" = 04b21de9 ] && echo 'SAME as C (rc-2 04b21de9)' || echo "NOT C's 04b21de9 (live 1aee76aa)")" | tee -a "$S"
done
git -C "$ROOT" worktree remove --force "$EW" > /dev/null 2>&1
echo DONE | tee -a "$S"
