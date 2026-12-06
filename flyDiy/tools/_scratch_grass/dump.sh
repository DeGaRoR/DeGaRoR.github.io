#!/usr/bin/env bash
set -eu
cd "D:/Dev/DeGaRoR.github.io/.claude/worktrees/cessna-floats-modeling-427066/flyDiy"
URL="http://localhost:8493/flyDiy/dev.html?world=jolene"

DUMP=$(cat <<'EOF'
(() => {
  const out = { mats: [], inst: [] };
  const seen = new Set();
  const root = TREE_FILL.cover().root;
  root.traverse(o => {
    if (!o.isInstancedMesh) return;
    const m = o.material, u = m.userData || {};
    const key = (m.map && m.map.image && m.map.image.src || '').split('/').pop();
    if (!seen.has(key)) { seen.add(key);
      out.mats.push({ map: key,
        uFlat: u.uFlat ? +u.uFlat.value.toFixed(3) : null,
        uSat: u.uSat ? +u.uSat.value.toFixed(3) : null,
        uLight: u.uLight ? +u.uLight.value.toFixed(3) : null,
        uFlatMean: u.uFlatMean ? +u.uFlatMean.value.toFixed(4) : null,
        uUp: u.uUp ? u.uUp.value : null, side: m.side, aTest: m.alphaTest });
    }
    if (out.inst.length < 8 && o.instanceColor) {
      const a = o.instanceColor.array;
      out.inst.push({ map: key, c: [ +a[0].toFixed(4), +a[1].toFixed(4), +a[2].toFixed(4) ] });
    }
  });
  // what the ground under the eye is, as the ring computes it
  const cam = FLIGHT_PROBE.sim().cgPos();
  try { out.node = TREE_FILL.cover().nodeAt(cam[0], cam[2]); } catch (e) { out.node = 'err ' + e.message; }
  out.sunEl = (typeof DAY !== 'undefined' && DAY.sun) ? DAY.sun() : null;
  return JSON.stringify(out);
})()
EOF
)

timeout 900 node tools/island_shot.js --url "$URL" --at 0,1.6,0 \
  --out screenshots/grass/dump.png --boot 60000 --tries 20 --wait 6000 --clean \
  --eval "$DUMP"
