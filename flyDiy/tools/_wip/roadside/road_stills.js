#!/usr/bin/env node
// rev40_stills.js --repo <dir> --out <dir> [--cap s] [--only a,b] [--dry] - map rev 40 (the user's AFB 41) places, A0 15 Dec (GPU slot, stills only).
// One headed boot on master, gfx gamer, the C172R; afternoon light, sim paused. Each point: the aircraft placed ~60 m off at 25 m,
// then two eyes looking straight at the point (it is the image's centre): CLOSE 5 m off 1.6 m up, WIDE 30 m off 9 m up.
// Every still asserts: flying (rig.fly), the eye read back within 0.3 m of the asked one, the point inside the frame, not blank.
'use strict';
const fs = require('fs'), path = require('path');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const REPO = arg('repo'), OUT = arg('out'), CAP = +arg('cap', 1500), SIZE = arg('size', '2560x1440');
// [name, x, z, why, views: [view, eye dx, eye dz (from the point), eye up over the higher ground]]
const deg = (h, d) => [Math.cos(h) * d, Math.sin(h) * d];
const W11 = 1.4374, W24 = -0.0167, W8 = 0.7975, W12 = -1.5651;
const P = [
  ["r69_before_point", 1780.1, -17029.2, "r69, the 12:25 low-flight view again", [["lowflight", 50.8, -32.5, 15]], "noon"],
  ["r69_worst", 1766.1, -17027.2, "r69, the worst border point, from the road", [["car", 9.8, -4.0, 1.4], ["far", 39.4, -8.8, 3]], "noon"],
  ["r66_worst", -665.4, -17140.7, "r66, the worst border point, from the road", [["car", -8.3, -6.4, 1.4], ["far", -23.2, -32.5, 3], ["above", 0, 18, 14]], "noon"],
  ["r5_old", -740.9, -2803.2, "r5, an old road with the same fault in live", [["wide", 20, 18, 9], ["above", -12, -20, 14]], "noon"],
  ["r25_old", -271.4, -5900.7, "r25, an old road with the same fault in live", [["wide", 20, 18, 9], ["above", -12, -20, 14]], "noon"],
];
const only = arg('only'); const LIST = only ? P.filter(p => only.split(',').includes(p[0])) : P;
if (process.argv.includes('--dry')) { for (const p of LIST) for (const [v, dx, dz, h] of p[4]) console.log(p[0].padEnd(24), v, "eye", (p[1] + dx).toFixed(1), (p[2] + dz).toFixed(1), "+" + h); process.exit(0); }
fs.mkdirSync(OUT, { recursive: true });
const T0 = Date.now(), left = () => CAP - (Date.now() - T0) / 1000 - 30;
const log = s => { const l = new Date().toTimeString().slice(0, 8) + ' ' + s; console.log(l); fs.appendFileSync(path.join(OUT, 'stills.log'), l + '\n'); };
const res = { repo: REPO, size: SIZE, stills: [] }, save = () => fs.writeFileSync(path.join(OUT, 'stills.json'), JSON.stringify(res, null, 1));
(async () => {
  const rig = await require(path.join(REPO, 'flyDiy/tools/page_rig.js')).start({ size: SIZE, cap: CAP, headed: true, needGpu: true, repo: REPO, name: 'road-stills', q: 'gfx=gamer' + (arg('q') ? '&' + arg('q') : ''),
    seed: { 'flydiy.wip': fs.readFileSync(path.join(REPO, 'flyDiy/builds/cessna172r_2026-11-08.json'), 'utf8') } });
  let bad = 0;
  try {
    await rig.fly({ coverMs: 360000 }); await rig.pause();
    await rig.ev("(() => { try { DAY_CLOCK.preset('afternoon'); DAY_CLOCK.rate(0); } catch (e) {} return 1; })()");
    res.gpu = rig.gpu; res.sha = require('child_process').execSync('git -C "' + REPO + '" rev-parse --short HEAD').toString().trim();
    log('IN THE WORLD ' + ((Date.now() - T0) / 1000).toFixed(0) + ' s, ' + res.sha + ', gpu ' + JSON.stringify(rig.gpu)); save();
    res.roadw = await rig.J(`(() => { const R = window.FLYDIY_ROADW; if (!R) return null; const o = {}; for (const k of Object.keys(R)) if (typeof R[k] === 'number' || typeof R[k] === 'string' || typeof R[k] === 'boolean') o[k] = R[k]; return o; })()`); log('ROADW ' + JSON.stringify(res.roadw)); save();
    for (const [n, x, z, why, VIEWS, HOUR] of LIST) {
      await rig.ev("(() => { try { DAY_CLOCK.preset('" + (HOUR || 'afternoon') + "'); DAY_CLOCK.rate(0); } catch (e) {} return 1; })()");
      if (left() < 60) { log('NO TIME for ' + n); bad++; continue; }
      await rig.place(x + 42, z + 42, 25);
      for (const [v, vdx, vdz, h] of VIEWS) {
        const g = await rig.J(`FLIGHT_PROBE.world().terrainH(${x}, ${z})`), ex = x + vdx, ez = z + vdz;
        const eg = await rig.J(`FLIGHT_PROBE.world().terrainH(${ex}, ${ez})`), ey = Math.max(eg, g) + h;
        const dx = x - ex, dz = z - ez, dy = g - ey, yaw = Math.atan2(dx, -dz), pitch = Math.atan2(dy, Math.hypot(dx, dz));
        let ok = false, back = null, fr = null;
        for (let t = 0; t < 4 && !ok; t++) {
          await rig.eye(ex, ey, ez, yaw, pitch); await rig.settleLoad({ maxMs: 15000 }); await rig.frames(45);
          back = await rig.J('(() => { const c = FLIGHT_PROBE.camera(); return [c.position.x, c.position.y, c.position.z]; })()');
          fr = await rig.inFrame([x, g, z], 0.2);
          ok = !!back && Math.hypot(back[0] - ex, back[1] - ey, back[2] - ez) < 0.3 && fr.ok;
        }
        const row = { n, v, x, z, g, why, eye: [ex, ey, ez], back, ndc: fr && fr.ndc };
        if (!ok) { row.fail = 'eye not where asked or point not in frame'; bad++; log('FAILED ' + n + ' ' + v + ' ' + JSON.stringify(row)); res.stills.push(row); save(); continue; }
        const png = await rig.grab({ settle: 30, craft: false }); row.info = png.info;
        if (png.info.blank) { row.fail = 'blank'; bad++; log('FAILED ' + n + ' ' + v + ' blank'); }
        else { const f = path.join(OUT, n + '_' + v + '.png'); fs.writeFileSync(f, png); row.file = f; log('STILL ' + n + ' ' + v + ' eye ' + back.map(a => a.toFixed(1)) + ' ndc ' + fr.ndc.x + ',' + fr.ndc.y + ' mean ' + png.info.mean + ' sd ' + png.info.sd); }
        res.stills.push(row); save();
      }
    }
  } catch (e) { bad++; log('ERROR ' + (e && e.stack || e)); try { log(JSON.stringify(await rig.why())); } catch (_) {} }
  await rig.close(); log('DONE bad ' + bad); save(); process.exit(bad ? 1 : 0);
})();
