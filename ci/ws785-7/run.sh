#!/bin/bash
# REDS job ws785-7 (28 Dec): airfields probe b96dcd03af (roll-out ro lines). (a) on the probe, (b) on scratch 53fa489759 = pilot-liftoff-8 63cd301661 + the probe (merged clean by REDS). No writes.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"; ROOT="$PWD"
echo "ws785-7 HEAD $(git rev-parse HEAD)" > "$S"
leg() { L=$1; D=$2; ( cd "$D/flyDiy" && node tools/build.js > "$OUT/build_$L.txt" 2>&1; echo "BUILD_$L | exit $?" >> "$S"; FLYDIY_DBG_TAXI=1 timeout 1800 node tools/_missionfeas_check.js --show > "$OUT/missionfeas_$L.txt" 2>&1; echo "MISSIONFEAS_$L | exit $?" >> "$S"; grep -E "^GATE" "$OUT/missionfeas_$L.txt" | tail -1 >> "$S"; git -C "$D" checkout -q -- flyDiy ); }
leg a "$ROOT"
git fetch -q origin claude/scratch/reds-ws785-7b || true; B="$ROOT/../ws7857b"; rm -rf "$B"; if git worktree add -q --detach "$B" 53fa48975951a9eb24d6cce92ac12d4cc5b3cfb1; then echo "TREE b $(git -C "$B" rev-parse HEAD)" >> "$S"; leg b "$B"; git worktree remove --force "$B"; else echo "TREE b MISSING" >> "$S"; fi
echo "DONE ws785-7" >> "$S"
