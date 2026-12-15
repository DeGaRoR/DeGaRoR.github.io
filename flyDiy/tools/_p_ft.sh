#!/bin/bash
cd "$(dirname "$0")/.." || exit 1
run(){ echo "== $*"; node --max-old-space-size=4096 tools/_p_flyturn.js tools "$@" 2>&1 | cut -c1-620; }
for c in c172 cub jodel stol pc6; do run legs $c w11; done
for c in c172 cub jodel; do run poses $c w11; done
for c in c172 cub; do run legs $c HOME; done
