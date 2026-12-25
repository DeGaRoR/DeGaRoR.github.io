#!/bin/bash
# pc6sheet.sh (* A0 REDS, 25 Dec eve): Deform's 4b-2b third condition - the PC-6's sheet (list:57) unchanged while HELD.
# _derived_check.js --planes 57 on trial-4b c7f0187a23, 4b-2b 9e64b7af19 and live 00457e2f31; whole outputs side by side.
# Usage: bash pc6sheet.sh <repo clone> <out dir>
set -u
REPO=$1; OUT=$2; mkdir -p "$OUT"; W=/tmp/pc6sheet; mkdir -p $W; : > "$OUT/summary.txt"
for r in c7f0187a2332d50d4abb3b749067c5e837ca3852 9e64b7af1940a2feee767913483556e6fb1428d2 00457e2f319d5690143eb84f28a4b85997a1b7a4; do
  git -C "$REPO" fetch -q origin "$r" 2>/dev/null; d=$W/$r; git -C "$REPO" worktree add -f --detach "$d" "$r" >/dev/null 2>&1
  ( cd "$d/flyDiy" && echo "== $r HEAD $(git rev-parse HEAD)" && node tools/build.js > "$OUT/build_$r.log" 2>&1; echo "build $?"
    timeout 1800 node tools/_derived_check.js --planes 57 > "$OUT/derived_$r.log" 2>&1; echo "derived rc $?"
    grep -E "^GATE|FAIL|PC-6|mass|empty|MTOW|Vs|cg|sm" "$OUT/derived_$r.log" | head -40 | cut -c1-240 | sed 's/^/   /' ) >> "$OUT/summary.txt" 2>&1
done
for a in c7f0187a2332d50d4abb3b749067c5e837ca3852 00457e2f319d5690143eb84f28a4b85997a1b7a4; do
  echo "== diff derived 9e64b7af19 vs $a (timing lines stripped):" >> "$OUT/summary.txt"
  diff <(grep -vE "[0-9]+ ?ms|[0-9.]+ s\b|wall" "$OUT/derived_$a.log") <(grep -vE "[0-9]+ ?ms|[0-9.]+ s\b|wall" "$OUT/derived_9e64b7af1940a2feee767913483556e6fb1428d2.log") | head -40 | cut -c1-240 >> "$OUT/summary.txt"
done
echo "REDS PC6SHEET DONE" >> "$OUT/summary.txt"
