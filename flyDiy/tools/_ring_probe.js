// _ring_probe.js (Pilot, 27 Dec, A0/REDS: recut-5 moves boot/garage:ring terrainH +376,836 and stand tris.main +164,891,
// deterministic) - a FRAMECOST_PROBE (tools/_framecost_check.js: module.exports = async (W, P, FP) => ..., run after the
// boot, before the views, stderr only, never in the verdict). It prints where the boot's world was grown and stood: the
// garage flag, the ring's centre (standAnchor, via FLYDIY_TOWN_AT), the roll-out's step log and keys (the 'ring' key is
// 'at x,z' of its centre), the pilot's route and the aeroplane's place. Two trees' lines side by side name what moved.
'use strict';
module.exports = async (W) => {
  const out = {};
  const safe = (k, f) => { try { out[k] = f(); } catch (e) { out[k] = 'ERR ' + (e && e.message); } };
  safe('holds', () => W.FLYDIY_HOLDS && W.FLYDIY_HOLDS());
  safe('townAt', () => W.FLYDIY_TOWN_AT && W.FLYDIY_TOWN_AT());
  safe('gfS', () => { const g = W.FLYDIY_LAB && W.FLYDIY_LAB.gfS; if (!g) return null;
    return { step: g.step, done: g.done, passed: g.passed, waits: g.waits, log: (g.log || []).slice(0, 80) }; });
  safe('bootSteps', () => { const B = W.BOOT; if (!B || !B.steps) return null;
    return B.steps.map(s => { let key = null; try { key = typeof s.key === 'function' ? s.key() : (s.key || null); } catch (e) { key = 'ERR'; } return [s.id, key]; }); });
  safe('apRoute', () => W.FLYDIY_APROUTE && JSON.parse(JSON.stringify(typeof W.FLYDIY_APROUTE === 'function' ? W.FLYDIY_APROUTE() : W.FLYDIY_APROUTE)));
  safe('ap', () => { const a = W.FLYDIY_AP && (typeof W.FLYDIY_AP === 'function' ? W.FLYDIY_AP() : W.FLYDIY_AP); if (!a) return null;
    return { mode: a.mode, dirX: a.dirX, site: a.site ? { stand: a.site.stand } : null, path: a.path && a.path.pts ? { n: a.path.pts.length, first: a.path.pts[0], last: a.path.pts[a.path.pts.length - 1] } : null,
      route: a.route ? { from: a.route.from && a.route.from.id, to: a.route.to && a.route.to.id } : null }; });
  process.stderr.write('RINGPROBE ' + JSON.stringify(out, (k, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)) + '\n');
};
