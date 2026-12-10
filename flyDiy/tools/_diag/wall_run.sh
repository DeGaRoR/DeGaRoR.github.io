#!/bin/bash
# a DIAGNOSIS, never to land: from flyDiy/, after a build. What pushes the aeroplane back off the wall, master and the fix; GATE OBSTACLE on both
set -u
B=../../_wall_base; [ -d $B ] || git worktree add --detach $B 99a97bb1be8134d12355da5dd168d708c3c15c42 >/dev/null 2>&1
echo "== master"; (cd $B/flyDiy && node "$OLDPWD/tools/_diag/wall_push.js" . ; node "$OLDPWD/tools/_diag/rebound2.js" . ; node tools/_obstacle_check.js | grep -E "FAIL|GATE|rebounds|bumps|deck")
echo "== the fix"; node tools/_diag/wall_push.js . ; node tools/_diag/rebound2.js . ; node tools/_obstacle_check.js | grep -E "FAIL|GATE|rebounds|throw|crushed|bumps|deck"
echo "WALL RUN DONE"
