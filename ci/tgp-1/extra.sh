#!/bin/bash
# tgp-1 extra (from flyDiy/): the town-geometry probe, both sides (B = today, A = ?towngeow=1), the eye 6 km from the town's box
node --max-old-space-size=8192 ../ci/tgp-1/probe.js --dist 6000 2>&1 | tee "$OUT/probe.txt" | grep -E "^TGP |^== side" 
