#!/usr/bin/env bash
# physics_table.sh (GLIDERS WS-524, A0 for the user 25 Dec: "the user's before/after table ... a script that reads both
# trees, so that on the 26th it only needs running"): THE USER'S RELEASE TABLE - one row per plane whose card or numbers
# move between two commits: mass, stability margin, stall, best climb, top speed, best glide, the certificate (limit /
# ultimate g), what the sizing added, and what changed in plain words.
#
#   bash tools/physics_table.sh <baseRef> <newRef> <outDir> [notes.json]
#
#   baseRef / newRef  commits (the release's base, e.g. claude/a0-physics-1 before the train, and its head)
#   outDir            a NEW folder outside the repo; the two trees are checked out under it (git worktree), built
#                     (node tools/build.js, never committed) and scanned (tools/fleet_scan.js --full, ~10-60 s a build
#                     for the certificate: about an hour a tree on a cloud worker)
#   notes.json        optional, { "builds/<card>.json": "what changed, in plain words" } - the lanes' own lines (the
#                     sizing's, the Archaeopteryx's design changes); a build without a note lists its changed settings
#
# The fleet is each tree's PLANE LIST (fleet_scan --list, A0 25 Dec), not its folders: FLEET_LIST=<sel> (default cls = every row
# with a cls, what a player sees; the release table: FLEET_LIST='cls,!boatlab', A0 25 Dec - the boat lab's prototypes are no measure of it).
# Writes <outDir>/table.md (the table), base.json / new.json (the scans) and base.log / new.log. The newest
# fleet_scan.js (this tree's) is copied into both trees, so the base needs no tool of its own. Removes the two
# worktrees at the end (the scans and the table stay).
set -u
[ $# -ge 3 ] || { sed -n 2,20p "$0"; exit 2; }
BASE=$1; NEW=$2; OUT=$3; NOTES=${4:-}
HERE=$(cd "$(dirname "$0")" && pwd); REPO=$(git -C "$HERE" rev-parse --show-toplevel)
[ -e "$OUT" ] && { echo "outDir $OUT exists - give a new folder"; exit 2; }
mkdir -p "$OUT" || exit 2
OUT=$(cd "$OUT" && pwd)
for side in base new; do
  ref=$BASE; [ $side = new ] && ref=$NEW
  sha=$(git -C "$REPO" rev-parse --verify "$ref^{commit}") || { echo "no commit $ref"; exit 2; }
  echo "$side = $ref ($sha)" | tee -a "$OUT/refs.txt"
  git -C "$REPO" worktree add -q --detach "$OUT/$side" "$sha" || exit 2
  cp "$HERE/fleet_scan.js" "$OUT/$side/flyDiy/tools/fleet_scan.js"
  ( cd "$OUT/$side/flyDiy" && node tools/build.js > "$OUT/$side.build.log" 2>&1 \
    && node --max-old-space-size=4096 tools/fleet_scan.js --full --list="${FLEET_LIST:-cls}" --json="$OUT/$side.json" > "$OUT/$side.log" 2>&1 )
  echo "$side scanned: $(tail -1 "$OUT/$side.log")"
done
NARG=; [ -n "$NOTES" ] && NARG="--notes=$NOTES"
node "$HERE/fleet_scan.js" --diff="$OUT/base.json,$OUT/new.json" --md --trees="$OUT/base/flyDiy,$OUT/new/flyDiy" $NARG > "$OUT/table.md"
echo "table: $OUT/table.md ($(tail -1 "$OUT/table.md"))"
for side in base new; do git -C "$REPO" worktree remove --force "$OUT/$side"; done
