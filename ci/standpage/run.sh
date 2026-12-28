#!/usr/bin/env bash
# standpage-1 (* Engines · heat, 28 Dec 2026; WS-768, A0's ask). Node only (the page in node, one process at a time, ~4 GB each).
#   B = engines-standprobe 117bf78168 (this tree, HEAD^; HEAD adds ci/ only) - the STAND-PROBE counter in the worker.
#   bash ci/standpage/run.sh <outdir>   -> <outdir>/summary.txt ends in DONE
# For each start (w8 Hiking, tw_ski, w20 Pacific, HOME, w15 Plateau): the C172R from the garage's start chooser, the worker's probe
# on the stand (what stands within 25 m: obstacles with tag / distance / reach, trunks) and after 1200 frames of the pilot's
# own run (the armed share of those steps).
OUT=${1:-$PWD/ci/standpage-out}; mkdir -p "$OUT"; S="$OUT/summary.txt"; : > "$S"
FD=$PWD/flyDiy
echo "B $(git rev-parse HEAD^) (engines-standprobe; HEAD $(git rev-parse --short HEAD) = + ci)" >> "$S"
for s in w8 tw_ski w20 HOME w15; do
  echo "== $s start $(date +%H:%M:%S)" >> "$S"
  timeout 2400 node --max-old-space-size=6144 ci/standpage/page.js "$FD" --start=$s --out="$OUT/$s.json" > "$OUT/$s.log" 2>&1
  echo "exit $? $(date +%H:%M:%S)" >> "$S"
  node -e '
    const R = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
    if (R.fatal) { console.log("FATAL " + R.fatal.split("\n")[0]); process.exit(0); }
    const f = p => p && p.stand ? { phase: p.phase, steps: p.stand.steps, obstN: p.stand.obstN, tkPairs: p.stand.tkPairs, armedN: p.stand.dmg && p.stand.dmg.armedN,
      obst: (p.stand.obstacles || []).map(o => o.tag + "@" + o.d + "m(r" + o.reach + ")").join(" "), trunks25: p.stand.trunks25, trunkNearest: p.stand.trunkNearest } : { got: p && p.gotProbe };
    console.log("go " + R.go + " | boot " + R.bootS + " s | wall " + R.wallS + " s | worker " + JSON.stringify(R.simw));
    console.log("stand " + JSON.stringify(f(R.p1)));
    console.log("taxi  " + JSON.stringify(f(R.p2)));
    console.log("armed share over " + R.frames + " frames: " + R.armedShare + (R.errors.length ? " | page errors: " + R.errors.slice(0, 3).join(" | ") : ""));
  ' "$OUT/$s.json" >> "$S" 2>&1 || echo "no record" >> "$S"
done
echo DONE >> "$S"
