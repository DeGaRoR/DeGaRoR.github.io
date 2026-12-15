#!/bin/bash
cd "$(dirname "$0")/.." || exit 1
echo "== MINE"; node tools/_p_mn.js 2>&1 | cut -c1-900
echo "== tools all"; node --max-old-space-size=4096 tools/_p_w11.js tools all 2>&1 | cut -c1-300
echo "== SOLIDS"; node --max-old-space-size=4096 tools/_p_solids.js 2>&1 | cut -c1-300
