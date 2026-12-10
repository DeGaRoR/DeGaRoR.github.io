#!/bin/bash
# a DIAGNOSIS, never to land. From flyDiy/:  wall_run2.sh speeds | ledger | calm | gates <jobs> <ids>   - master (the fix's parent) and the fix, each BUILT in its own tree
set -u
BASE=99a97bb1be8134d12355da5dd168d708c3c15c42; FIX=$PWD; DG=$FIX/tools/_diag; B=$(cd ../.. && pwd)/_wall_base
[ -d "$B" ] || git worktree add --detach "$B" $BASE > /dev/null 2>&1
[ "$(git -C "$B" rev-parse HEAD)" = $BASE ] || { echo "NO MASTER TREE"; exit 1; }
for t in "$B/flyDiy" "$FIX"; do (cd "$t" && node tools/build.js > /tmp/wall_build.log 2>&1) || { echo "BUILD FAILED in $t"; tail -n 5 /tmp/wall_build.log; exit 1; }; done
R=0
for t in "$B/flyDiy" "$FIX"; do
  [ "$t" = "$FIX" ] && echo "== THE FIX" || echo "== MASTER"; cd "$t" || exit 1
  if [ "$1" = speeds ]; then node "$DG/wall_speed.js" . || R=1
  elif [ "$1" = ledger ]; then node "$DG/wall_ledger.js" . || R=1; [ "$t" = "$FIX" ] && { echo "== THE FIX, the nose and the core on one line (a test)"; node "$DG/wall_ledger.js" . together || R=1; }
  elif [ "$1" = calm ]; then node "$DG/wall_calm.js" . || R=1
  else node tools/run_gates.js --jobs=$2 --only=$3; fi
done
echo "WALL RUN 2 DONE"; exit $R
