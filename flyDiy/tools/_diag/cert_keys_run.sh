#!/bin/bash
# DIAG (never to land), cwd = the repo root: cert_keys_run.sh <before SHA> <label>=<after SHA> [...]
# The plane files are the BEFORE tree's on both sides: one saved aeroplane, two versions of the game. Every tree is built.
D=$PWD/flyDiy/tools/_diag/cert_keys.js; W=$(mktemp -d); BEF=$1; shift
tree(){ [ -d "$W/$1" ] && return 0; git cat-file -e "$1^{commit}" 2>/dev/null || git fetch -q origin "$1" || return 1
  git worktree add -q --detach "$W/$1" "$1" || return 1; (cd "$W/$1/flyDiy" && node tools/build.js > "$W/$1.build.log" 2>&1) || { echo "BUILD FAILED $1"; tail -5 "$W/$1.build.log"; return 1; }; }
tree "$BEF" || { echo "NO TREE $BEF"; exit 1; }
echo "== before $BEF"; node --max-old-space-size=4096 "$D" dump "$W/$BEF/flyDiy" "$W/$BEF/flyDiy" "$W/before.json"
for x in "$@"; do L=${x%%=*}; S=${x#*=}; echo "== $L $S"; tree "$S" || { echo "NO TREE $S"; continue; }
  node --max-old-space-size=4096 "$D" dump "$W/$S/flyDiy" "$W/$BEF/flyDiy" "$W/$L.json" | tail -2
  node "$D" diff "$W/before.json" "$W/$L.json" "$L"; done
for t in "$W"/*/; do git worktree remove --force "$t" 2>/dev/null; done; echo "CERTKEYS DONE"
