// GATE PARTBAKE - EVERY WHEEL FAIRING CARRIES ITS OWN LIVERY AREA in the garage, after a full build, a livery change
// and a reload (WS-615, A0 26 Dec, after the page probe found the bake running before the gear existed).
//
// The user, 25 Dec: "The wheel fairings should be able to receive the livery too". A kit layer "on the part" (mode 3)
// paints in each fairing's own area: aeroskin's aeroPartBake writes the vertex attribute aPart (x aft, y up about the
// part's middle, z its half length, w 2 + its kind) and the shader reads it. The garage bakes it in partBake(), from
// applyWeather, after the layers have run (the gear's fairings do not exist before). The first cut baked in the
// build's tail and the 3080 probe found aPart on none of the Cherokee's three fairings - a part layer drew nothing.
// This boots the real page in node (tools/_page_node.js, dev.html's own scripts) on the player Cherokee (two main
// spats with leg shrouds and a nose fairing) and checks:
//   1 after the boot's full build: every fairing mesh (userData.gearFair / fair) has aPart, one per vertex, w = 2 +
//     AERO_PART_KIND.spat on every vertex, a half length > 0; no other mesh has it; at least three fairings;
//   2 after a LIVERY CHANGE (the same card with a part-mode stripe added, loaded through CAGE_UI.applySpec, then
//     redecal): the same, on the meshes standing then;
//   3 after a RELOAD (a fresh page booted on the striped card from its storage): the same.
// AND IN THE AIR (A0, 26 Dec: the gap the flight had): after the boot and after the reload, the flown payload
// (window.MODEL_PAYLOAD('gen'), the join's snapshot) has buckets named section 'spat' - the join names a bucket's
// section only from the mesh's userData.matNames, and the gear kit's fairings named none until WS-615 (a) - and the
// flown model's own bake (app.js, window.FLYDIY_PART_BAKED) found at least as many part meshes.
//   --selftest: the page with partBake stood down (window.CAGE_PARTBAKE_OFF) must FAIL row 1 (the check can fail).
// (Booms, pods, floats and nacelles join this row when they become part kinds: WS-615's next steps.)
//
//   node tools/_partbake_check.js [--selftest]   -> "GATE PARTBAKE: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const SELF = process.argv.includes('--selftest');
const CARD = 'builds/player/pa28_cherokee_2026-12-04.json';
let bad = 0;
const check = (ok, label, why) => { console.log((ok ? '  PASS ' : '  FAIL ') + label + (ok || why == null ? '' : '  (' + why + ')')); if (!ok) bad++; return ok; };

// the page-side reading: every fairing mesh and what aPart says
const READ = `JSON.stringify((() => {
  const S = window.CAGE_UI_SCENE, A = window.AEROSKIN;
  if (!S || !A || !A.AERO_PART_KIND) return { err: 'no scene or no AEROSKIN' };
  const want = 2 + A.AERO_PART_KIND.spat, out = { fair: [], others: 0 };
  S.traverse(o => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
    const ap = o.geometry.attributes.aPart, fair = !!(o.userData && (o.userData.gearFair || o.userData.fair));
    if (!fair) { if (ap) out.others++; return; }
    const n = o.geometry.attributes.position.count; let wBad = 0, zMax = 0;
    if (ap) for (let i = 0; i < ap.count; i++) { if (Math.abs(ap.getW(i) - want) > 1e-6) wBad++; zMax = Math.max(zMax, ap.getZ(i)); }
    const nm = []; for (let q = o; q && q !== S; q = q.parent) if (q.name) nm.push(q.name);
    out.fair.push({ name: nm.reverse().join('/'), n, has: !!ap, count: ap ? ap.count : 0, wBad, zMax: +zMax.toFixed(3) });
  });
  return out;
})())`;
const FLY = `JSON.stringify((() => {
  const pl = window.MODEL_PAYLOAD ? window.MODEL_PAYLOAD('gen') : null;
  if (!pl) return { err: 'no flown payload (gen)' };
  const mats = pl.mats || {}, spat = Object.keys(mats).filter(k => mats[k] && mats[k].sec === 'spat');
  return { spat: spat.length, keys: spat.slice(0, 6), baked: window.FLYDIY_PART_BAKED || null };
})())`;
const judgeFly = (tag, r) => {
  if (!check(r && !r.err, tag + ': the flown model is there', r && r.err)) return;
  check(r.spat >= 1, tag + ': the flown payload names the fairings\' section (buckets sec spat: ' + r.spat + ')', JSON.stringify(r.keys));
  check(!!r.baked && r.baked.n >= Math.max(1, r.spat), tag + ': the flown model baked its parts\' areas (' + (r.baked ? r.baked.n : 'none') + ')', JSON.stringify(r.baked));
};
const judge = (tag, r) => {
  if (!check(r && !r.err, tag + ': the garage scene and the skin module are there', r && r.err)) return;
  const f = r.fair, miss = f.filter(m => !m.has || m.count !== m.n || m.wBad || !(m.zMax > 0));
  check(f.length >= 3, tag + ': the Cherokee\'s fairings are found (' + f.length + ')', f.map(m => m.name).join(', '));
  check(f.length >= 3 && !miss.length, tag + ': every fairing mesh carries its own area (aPart on every vertex, kind spat, a length)',
    miss.map(m => m.name + (m.has ? ' count ' + m.count + '/' + m.n + ' wBad ' + m.wBad + ' zMax ' + m.zMax : ' NO aPart')).join(' | '));
  check(r.others === 0, tag + ': no other mesh has a part area', r.others + ' others');
};

(async () => {
  const { openPage } = require('./_page_node.js');
  const card = fs.readFileSync(path.join(ROOT, CARD), 'utf8');
  // the striped copy: kit slot 5 a cheat line ON THE PART (mode 3), the rest the card's own
  const J = JSON.parse(card), sp = J.spec || J;
  sp.finish = sp.finish || {}; sp.finish.decals = sp.finish.decals || {};
  let free = 0; for (let i = 1; i <= 10; i++) if (!sp.finish.decals['m' + i + 'On']) { free = i; break; }
  const q = 'm' + (free || 10);
  Object.assign(sp.finish.decals, { [q + 'On']: 1, [q + 'Pat']: 0, [q + 'Mode']: 3, [q + 'Tgt']: 0, [q + 'L']: 0, [q + 'C']: 0,
    [q + 'W']: 0.95, [q + 'H']: 0.16, [q + 'A']: 0xc8102e, [q + 'B']: 0xffffff, [q + 'D']: 0x1b2a5c, [q + 'Clr']: 0 });
  const striped = JSON.stringify(J);
  const boot = async (wip, off) => {
    const P = await openPage({ quiet: true, storage: { 'flydiy.wip': wip }, query: 'fleet=0',
      hooks: off ? { beforeScript(name, Pg) { Pg.win.CAGE_PARTBAKE_OFF = true; } } : undefined });
    const W = P.win;
    await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
    await P.until(() => !!W.CAGE_UI && !!W.CAGE_UI_SCENE, 60000);
    await P.until(() => false, 6000);
    return P;
  };
  const read = P => { try { return JSON.parse(vm.runInContext(READ, P.ctx)); } catch (e) { return { err: e.message }; } };
  const readFly = P => { try { return JSON.parse(vm.runInContext(FLY, P.ctx)); } catch (e) { return { err: e.message }; } };
  try {
    if (SELF) {
      const P0 = await boot(card, true);
      const r0 = read(P0), f0 = (r0 && r0.fair) || [];
      check(f0.length >= 3 && f0.every(m => !m.has), 'selftest: partBake stood down, row 1 sees the fairings bare (the check can fail)',
        f0.map(m => m.name + (m.has ? ' HAS' : ' bare')).join(', ') || (r0 && r0.err));
      if (P0.close) P0.close();
    }
    const P = await boot(card, false);
    judge('1 the full build', read(P));
    judgeFly('1 in the air', readFly(P));
    vm.runInContext('CAGE_UI.applySpec(' + striped + '); if (CAGE_UI.redecal) CAGE_UI.redecal();', P.ctx);
    await P.until(() => false, 6000);
    judge('2 a livery change (a stripe on the part, ' + q + ')', read(P));
    console.log('  info 2 in the air after the change: ' + JSON.stringify(readFly(P)));
    if (P.close) P.close();
    const P2 = await boot(striped, false);
    judge('3 a reload (the striped card from storage)', read(P2));
    judgeFly('3 in the air', readFly(P2));
    if (P2.close) P2.close();
  } catch (e) { check(false, 'the page booted and answered', e && e.stack ? e.stack.split('\n').slice(0, 3).join(' / ') : String(e)); }
  console.log('GATE PARTBAKE: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
  process.exit(bad ? 1 : 0);
})();
