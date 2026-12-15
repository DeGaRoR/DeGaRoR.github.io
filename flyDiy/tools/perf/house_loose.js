// house_loose.js - A MEASURE, NEVER A FEATURE (* World piers 15 Dec 2026, A0: "a live on/off switch that hides just those draws, for
// one paired GPU arm ... no merge code until that arm shows what they're worth").
// The town's merge leaves some house meshes to draw one by one (tools/perf/draw_why.js --who names them). This script is run IN the
// page by the rig (nothing of it is in the build) and publishes
//   HOUSE_LOOSE.set(true)    those draws are skipped in the picture's passes; their SHADOWS still draw, and so does everything else
//   HOUSE_LOOSE.set(false)   the page as it was, three's own function back
//   HOUSE_LOOSE.stats        { meshes, skipped (since set), frames, perFrame }
// WHICH: a mesh under the group 'premises:houses' whose material's owner begins 'town / houses' and that is not in a merged group
// (userData.batch: houses:hlod, roads:batch). Read once a draw and kept, so a house streamed in later is caught too.
// WHAT IT SAYS: the most a merge could save, not what it would. The houses vanish, so their pixels are saved too: read the CPU of the
// render call; the GPU figure flatters a merge, which still has every pixel to fill.
(function () {
  const W = typeof window !== 'undefined' ? window : globalThis;
  const S = { on: false, stats: { meshes: 0, skipped: 0, frames: 0, perFrame: 0 } }; let R = null, rbd = null, own = false, f0 = 0, known = new WeakMap();
  const loose = S.loose = function (o, m) {
    const u = m && m.userData, w = u && u.progOwner; if (!w || String([].concat(w)[0]).indexOf('town / houses') !== 0) return false;
    let k = known.get(o); if (k !== undefined) return k; k = false;
    for (let p = o; p; p = p.parent) { if (p.userData && p.userData.batch) break; if (p.name === 'premises:houses') { k = true; break; } }
    known.set(o, k); if (k) S.stats.meshes++; return k;
  };
  S.set = function (on, renderer) {
    on = !!on; if (on === S.on) return on; R = renderer || R || W.FLYDIY_RENDERER; if (!R) return false;
    if (on) {
      known = new WeakMap(); S.stats.meshes = S.stats.skipped = 0; f0 = R.info.render.frame; own = Object.prototype.hasOwnProperty.call(R, 'renderBufferDirect'); rbd = R.renderBufferDirect;
      // three's shadow pass hands no scene (null): those draws pass
      R.renderBufferDirect = function (camera, scene, geometry, material, object, group) { if (scene !== null && loose(object, material)) { S.stats.skipped++; return; } return rbd.call(this, camera, scene, geometry, material, object, group); };
    } else { S.stats.frames = R.info.render.frame - f0; S.stats.perFrame = S.stats.frames ? S.stats.skipped / S.stats.frames : 0; if (own) R.renderBufferDirect = rbd; else delete R.renderBufferDirect; }
    return (S.on = on);
  };
  W.HOUSE_LOOSE = S; if (typeof module !== 'undefined' && module.exports) module.exports = S;
})();
