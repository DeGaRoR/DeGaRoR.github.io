#!/usr/bin/env node
// _cabinfirst_check.js - GATE CABINFIRST (A0 28 Dec, World's seat reading: "the cabin drawn first, the same picture, nothing to compute,
// nothing missing when the head turns"). FROM THE SEAT THE AEROPLANE'S OWN OPAQUE PARTS DRAW BEFORE THE WORLD. app.js SOLID-FIRST's key
// put them in one class (-1) with the trees, the cover, the houses and the stones, ordered by material id; CABIN-FIRST gives them -2
// in the main picture from the seat, so the depth test rejects every world pixel behind the panel, the roof and the floor before it
// is shaded. The depth test decides the picture, not the order (opaque, depth-tested): the same pixels - proven on the GPU apart
// (tools/perf/cabinfirst_pics.js, byte-equal pictures with the switch on and off).
//   M1 THE SORT (app.js's own solidSort and CABIN_FIRST text, vendor three, in a vm; a synthetic list): from the seat every plain opaque
//      aeroplane part sorts before every world item; an aeroplane part with an order of its own, no depth write, an alpha test or alpha to coverage
//      keeps its place; the world's order is untouched; with cabin(null) (the outside views) the order is SOLID-FIRST's; ?cabinfirst=0
//      and setCabinFirst(false) the same.
//   M2 THE GATE CAN SEE: five broken copies of the rule (no -2; no order-of-its-own exclusion; no depth-writing test; no alpha-test exclusion; the stale prep
//      kept across a cabin change) each fail M1.
//   S  THE SOURCE: app.js sets solidSort.cabin(CABIN_FIRST && !inShed && !inGarage && cam.mode === 'cockpit' ? craft : null) right
//      before the main picture and cabin(null) right after it (the mirror, the probes and the bakers never see it).
//   P  THE PAGE (tools/_page_node.js, the fixed sample of seven below, flydiy.wip): in the cockpit view the main picture's opaque list has every
//      plain aeroplane part first (no world item before the last of them), the propeller disc and the alpha-tested parts at the place
//      SOLID-FIRST gives them, the same items as SOLID-FIRST's order; between pictures the cabin is null; in the chase view no item
//      moved. (information) how many world items SOLID-FIRST drew before the cabin's last part, by family: what the seat shaded and
//      painted over.
//   node tools/_cabinfirst_check.js [--build a.json,b.json] [--nopage]
'use strict';
process.on('uncaughtException', e => { console.log('  ' + String(e && e.stack || e).split('\n').slice(0, 4).join(' | ')); console.log('GATE CABINFIRST: FAIL'); process.exit(1); });
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
// THE FIXED SAMPLE (A0 28 Dec, for the user: "are the parts found procedurally, for all planes?"): the C172 and the Cub, the Twin Otter
// (twin, long cabin), the Camel (biplane, open cockpit), the PA-18 on floats (the launch dialog answered 'water', as a player), the LS4
// (glider) and the DC-3 (retracting gear, long cabin); two pages at a time. Every plane in the player's list: tools/perf/seat_sweep.js, by hand
const BUILDS = opt('build', 'builds/cessna172r_2026-11-08.json,builds/cub_2026-09-20_corrected.json,builds/player/twin_otter_v2_2026-12-24.json,builds/candidates/camel_2026-10.json,builds/pa18_floats_2026-10-23.json,builds/candidates/ls4_2026-11.json,builds/candidates/dc3_2026-10.json').split(',');
const APP = path.join(ROOT, 'src', 'viewer', 'app.js');
const START = '  let CABIN_FIRST = ', END = "    return sort;\n  })();\n";
const RULE = "      if (cab && s.sfK === -1 && m.depthWrite && m.depthTest && !m.polygonOffset && !m.stencilWrite && m.colorWrite !== false && !(m.alphaTest > 0) && !m.alphaToCoverage && !m.transparent && inCab(o)) s.sfK = -2;";
const STALE = "if (s.sfF !== f || s.sfO !== s.object || s.sfC !== cab) prep(s); if (t.sfF !== f || t.sfO !== t.object || t.sfC !== cab) prep(t);";

// M1: the sort over a synthetic list
function module1(src, search) {
  const a = src.indexOf(START), b = a >= 0 ? src.indexOf(END, a) : -1;
  if (a < 0 || b < 0) throw new Error('CABIN_FIRST / solidSort not found in app.js');
  const ctx = { console, Math, location: { search }, renderer: { info: { render: { frame: 1 } } } }; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'vendor', 'three.min.js'), 'utf8'), ctx);
  vm.runInContext(src.slice(a, b + END.length) + '\nthis.solidSort = solidSort; this.getCF = () => CABIN_FIRST; this.setCF = v => { CABIN_FIRST = v; };', ctx);
  const cf0 = ctx.getCF(), T = ctx.THREE, sort = ctx.solidSort, eye = new T.Vector3(0, 1.2, 0); sort.eye(eye);
  const scene = new T.Group(), craft = new T.Group(), body = new T.Group(); craft.add(body); scene.add(craft);
  let id = 0; const mat = (o = {}) => Object.assign(new T.MeshBasicMaterial(), o), items = [];
  const item = (tag, parent, m, ro, at, r = 1) => { const o = new T.Mesh(new T.BufferGeometry(), m); o.position.set(at, 0, 0); parent.add(o);
    o.geometry.boundingSphere = new T.Sphere(new T.Vector3(), r); o.updateMatrixWorld(true); items.push({ tag, object: o, material: m, geometry: o.geometry, groupOrder: 0, renderOrder: ro, id: ++id, z: at }); };
  // the world FIRST in material id (its materials made at the boot), the aeroplane's after: SOLID-FIRST would draw the trees first
  const mTree = mat(), mHouse = mat(), mCover = mat(), mGround = mat(), mRoad = mat({ polygonOffset: true });
  item('tree', scene, mTree, -1, 40); item('tree', scene, mTree, -1, 8); item('house', scene, mHouse, 0, 60); item('cover', scene, mCover, -1, 15);
  item('ground', scene, mGround, -0.2, 5, 50); item('road', scene, mRoad, 0, 10);
  // (the craft's opaque meshes say renderOrder -1 in the game - shadow_near.js, an occluder before the ground - some stay at 0)
  const mPanel = mat(), mRoof = mat(), mHair = mat({ alphaTest: 0.5 }), mA2C = mat({ alphaToCoverage: true }), mOwn = mat(), mWing = mat(), mNoDW = mat({ depthWrite: false });
  item('cab', body, mPanel, -1, 0.8); item('cab', body, mRoof, 0, 0.3); item('cab', craft, mWing, -1, 3); item('cab', body, mPanel, -1, 1.5);
  item('alpha', body, mHair, -1, 1); item('a2c', body, mA2C, 0, 1.1); item('own', body, mOwn, -0.5, 0.9); item('own', body, mOwn, 1, 0.9); item('nodw', body, mNoDW, -1, 0.7);
  const order = () => items.slice().sort(sort).map(s => s.tag + ':' + s.id);
  ctx.renderer.info.render.frame++; sort.cabin(null); const base = order();
  ctx.renderer.info.render.frame++; sort.cabin(craft); const seat = order();
  sort.cabin(null); const after = order();   // (the same frame: the cabin change alone must re-key)
  ctx.setCF(false); ctx.renderer.info.render.frame++; sort.cabin(ctx.getCF() ? craft : null); const off = order(); ctx.setCF(true);
  return { base, seat, after, off, cabinFirst: cf0 };
}
const m1ok = r => {
  const cab = r.seat.filter(t => /^cab:/.test(t)), lastCab = Math.max(...cab.map(t => r.seat.indexOf(t)));
  const firstWorld = Math.min(...r.seat.filter(t => /^(tree|house|cover|ground|road):/.test(t)).map(t => r.seat.indexOf(t)));
  const keepPlace = ['alpha', 'a2c', 'own', 'nodw'].every(k => r.seat.filter(t => t.startsWith(k + ':')).every(t => r.seat.indexOf(t) > lastCab));
  const worldSame = r.seat.filter(t => !/^cab:/.test(t)).join() === r.base.filter(t => !/^cab:/.test(t)).join();
  const baseInterleaved = r.base.indexOf(r.base.find(t => /^tree:/.test(t))) < Math.max(...r.base.filter(t => /^cab:/.test(t)).map(t => r.base.indexOf(t)));
  return cab.length === 4 && lastCab < firstWorld && lastCab === 3 && keepPlace && worldSame && baseInterleaved && r.after.join() === r.base.join() && r.off.join() === r.base.join();
};
const show = r => 'seat [' + r.seat.join(' ') + '] | outside [' + r.base.join(' ') + ']' + (r.after.join() === r.base.join() ? '' : ' | cabin(null) the same frame [' + r.after.join(' ') + ']') + (r.off.join() === r.base.join() ? '' : ' | switch off [' + r.off.join(' ') + ']');

// P: the page
async function page(build, out) {
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, build), 'utf8') }, query: 'simw=0' });
  const W = P.win, rec = { build };
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  W.document.getElementById('bGo').click(); await P.frames(10);
  { const ld = W.document.getElementById('edLaunch'), b = ld && !ld.hidden && ld.querySelector('button[data-k=water]'); if (b) b.click(); }   // (a float or hull build asks where to start)
  const tripDone = () => { const t = W.FLYDIY_TRIPS && W.FLYDIY_TRIPS[W.FLYDIY_TRIPS.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  await P.frames(40);
  const FP = W.FLIGHT_PROBE, R = W.FLYDIY_RENDERER, SF = W.FLYDIY_SOLIDFIRST, sort = SF.sort, cam = FP.camera();
  rec.solidFirst = SF.on; rec.cabinFirst = SF.cabinFirst;
  const craftOf = o => { for (let p = o; p; p = p.parent) if (p.name === 'craft' && p.parent && p.parent.isScene) return p; return null; };
  const fam = o => { const n = (o.name || '') || (o.parent && o.parent.name) || o.type; return n.split(/[:#/ ]/)[0] || o.type; };
  let snap = null; const r0 = R.render;
  R.render = function (scene, camera) {
    const ret = r0.apply(this, arguments);
    if (snap && camera === cam && scene && scene.isScene && !snap.done) {
      const cabNow = sort.cabinNow(), L = R.renderLists.get(scene, 0), list = L && L.opaque ? L.opaque.slice(0, L.opaque.length) : [];
      if (list.length) {
        const row = s => { const o = s.object, m = s.material; return { craft: !!craftOf(o), k: s.sfK, ro: s.renderOrder, at: m.alphaTest > 0 || !!m.alphaToCoverage || !!m.transparent, po: !!m.polygonOffset, dw: !!(m.depthWrite && m.depthTest && !m.polygonOffset && !m.stencilWrite && m.colorWrite !== false), disc: !!(o.userData && o.userData.propDisc), go: s.groupOrder, fam: fam(o), id: o.id + '/' + m.id }; };
        const live = list.map(row), cabSet = cabNow;
        // SOLID-FIRST's own order for the same items (cabin(null)), then the cabin back as it was
        sort.cabin(null); const was = list.slice().sort(sort).map(row); sort.cabin(cabSet);
        snap.done = true; Object.assign(snap, { cabNow: !!cabNow, live, was });
      }
    }
    return ret;
  };
  const look = async mode => { FP.camMode(mode); await P.frames(20); snap = {}; await P.frames(3); const s = snap; snap = null; s.cabBetween = !!sort.cabinNow(); return s; };
  const sum = s => {
    if (!s.live) return { none: true };
    const live = s.live, was = s.was, cabIdx = live.map((r, i) => r.k === -2 ? i : -1).filter(i => i >= 0), last = cabIdx.length ? Math.max(...cabIdx) : -1;
    // a world item with an order of its own below the cabin's -2 (the sky at -1000, no depth) is first by that order, before and after:
    // CABIN-FIRST cannot pass it and does not try; every other world item must come after the cabin's last part
    const pre = live.slice(0, last + 1).filter(r => !r.craft), worldBefore = pre.filter(r => !(r.k < -2)).length, ownFirst = pre.filter(r => r.k < -2).map(r => r.fam + ' ' + r.k).join(', '), worldNamed = pre.filter(r => !(r.k < -2)).slice(0, 6).map(r => r.fam + ' k ' + r.k + ' ro ' + r.ro).join(', ');
    const craftKept = live.filter(r => r.craft && r.k !== -2), craftPlain = live.filter(r => r.craft && r.k === -1 && r.dw && !r.at);
    const wasLastCraft = Math.max(-1, ...was.map((r, i) => r.craft && cabIdx.length && live.find(l => l.id === r.id && l.k === -2) ? i : -1));
    const by = {}; was.slice(0, wasLastCraft + 1).filter(r => !r.craft).forEach(r => { by[r.fam] = (by[r.fam] || 0) + 1; });
    const keyOf = a => Object.fromEntries(a.map(r => [r.id, r.k]));
    const wk = keyOf(was), movedOdd = live.filter(r => r.k !== -2 && wk[r.id] !== r.k).length;   // nothing but the cabin changed key
    const discs = live.filter(r => r.disc), alphas = live.filter(r => r.craft && r.at);
    const sameSet = live.map(r => r.id).sort().join() === was.map(r => r.id).sort().join();
    return { n: live.length, cab: cabIdx.length, worldBefore, ownFirst, worldNamed, craftKept: craftKept.length, craftPlainLeft: craftPlain.length, discs: discs.length, discMoved: discs.filter(r => r.k === -2).length,
      alphas: alphas.length, alphaMoved: alphas.filter(r => r.k === -2).length, movedOdd, sameSet, wasWorldBeforeCab: Object.values(by).reduce((a, b) => a + b, 0), wasBy: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 8).map(e => e.join(' ')).join(', '),
      cabNow: s.cabNow, cabBetween: s.cabBetween };
  };
  rec.cockpit = sum(await look('cockpit'));
  rec.chase = sum(await look('chase'));
  rec.errors = (P.errors || []).slice(0, 4).map(e => String(e).slice(0, 300));
  fs.writeFileSync(out, JSON.stringify(rec));
}

const CHECKS = []; let FAIL = 0;
const check = (id, ok, what, detail) => { CHECKS.push([id, ok]); if (!ok) FAIL++; console.log((ok ? 'ok   ' : 'FAIL ') + id + ' ' + what + (detail ? ' | ' + detail : '')); };
const run = (build, out) => new Promise(res => { const c = spawn(process.execPath, ['--max-old-space-size=6144', __filename, '--page', build, out], { stdio: ['ignore', 'pipe', 'pipe'] }); let e = ''; c.stderr.on('data', d => e += d); c.stdout.on('data', d => e += d); c.on('exit', code => res({ code, e })); });

(async () => {
  if (argv[0] === '--page') { try { await page(argv[1], argv[2]); process.exit(0); } catch (e) { console.error(e && e.stack || e); process.exit(1); } }
  console.log('GATE CABINFIRST - from the seat the aeroplane\'s own opaque parts draw before the world');
  const src = fs.readFileSync(APP, 'utf8');
  let r = null; try { r = module1(src, ''); } catch (e) { check('M1', false, 'the sort runs', String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); }
  if (r) check('M1', m1ok(r), 'the sort: from the seat the plain aeroplane parts first, the alpha-tested and ordered ones in place, the world untouched; outside and switched off SOLID-FIRST\'s order', show(r));
  let q = null; try { q = module1(src, '?cabinfirst=0'); } catch (e) { q = null; }
  check('M1', !!q && q.cabinFirst === false, '?cabinfirst=0 reads the switch off', q ? 'cabinFirst ' + q.cabinFirst : 'did not run');
  // M2 the mutants
  const MUT = [['no -2', s => s.replace(RULE, '')],
    ['an order of its own moves', s => s.replace(RULE, RULE.replace('s.sfK === -1 && ', 's.sfK < 0 && '))],
    ['a part that writes no depth moves', s => s.replace(RULE, RULE.replace('m.depthWrite && m.depthTest && ', ''))],
    ['the alpha-tested parts move', s => s.replace(RULE, RULE.replace('!(m.alphaTest > 0) && ', ''))],
    ['the prep kept across a cabin change', s => s.replace(STALE, 'if (s.sfF !== f || s.sfO !== s.object) prep(s); if (t.sfF !== f || t.sfO !== t.object) prep(t);')]];
  for (const [what, f] of MUT) { const mut = f(src); let m = null; if (mut !== src) try { m = module1(mut, ''); } catch (e) { m = null; }
    check('M2', mut !== src && (!m || !m1ok(m)), 'the broken copy "' + what + '" fails M1', mut === src ? 'the mutant did not apply' : m ? 'caught' : 'caught (did not run)'); }
  // S the source
  const at = src.indexOf("    solidSort.cabin(CABIN_FIRST && !inShed && !inGarage && cam.mode === 'cockpit' ? craft : null);"), seg = at >= 0 ? src.slice(at, at + 900) : '';
  check('S', at >= 0 && /\n {4,6}if \(relHold\) framePresented = false;\n {4,6}else if \(aa\) framePresented = aa\.render\(/.test(seg) && /renderer\.render\(inGarage && !introAt \? garageScene\(\) : scene, camera\);\n(    \} finally \{ seatCullRestore\(\); \}\n)?    solidSort\.cabin\(null\);/.test(seg),
    'app.js sets the cabin right before the main picture (the seat, not the shed or the garage) and takes it off right after');
  check('S', /window\.FLYDIY_SOLIDFIRST = \{[^\n]*setCabinFirst/.test(src) && /let CABIN_FIRST = !\(typeof location !== 'undefined' && \/\[\?&\]cabinfirst=0/.test(src), 'the switch: ?cabinfirst=0, FLYDIY_SOLIDFIRST.setCabinFirst');
  if (argv.includes('--nopage')) { console.log('GATE CABINFIRST: ' + (FAIL ? 'FAIL' : 'PASS') + ' (no page)'); process.exit(FAIL ? 1 : 0); }
  // P the pages
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cabinfirst-')), jobs = BUILDS.map((b, i) => ({ b, out: path.join(tmp, 'p' + i + '.json') }));
  const res = []; for (let i = 0; i < jobs.length; i += 2) res.push(...await Promise.all(jobs.slice(i, i + 2).map(j => run(j.b, j.out))));
  jobs.forEach((j, i) => {
    const tag = path.basename(j.b, '.json');
    if (res[i].code !== 0 || !fs.existsSync(j.out)) { check('P ' + tag, false, 'the page ran', res[i].e.split('\n').filter(Boolean).slice(-6).join(' | ')); return; }
    const p = JSON.parse(fs.readFileSync(j.out, 'utf8')), C = p.cockpit, H = p.chase;
    if (C.none || H.none) { check('P ' + tag, false, 'the main picture\'s opaque list was read', JSON.stringify(p).slice(0, 300)); return; }
    check('P ' + tag, p.solidFirst && p.cabinFirst && C.cabNow && C.cab > 0 && C.worldBefore === 0 && C.craftPlainLeft === 0 && C.discMoved === 0 && C.alphaMoved === 0 && C.movedOdd === 0 && C.sameSet && !C.cabBetween,
      'the seat: every plain aeroplane part first, no world item before the last of them, the disc and the alpha-tested parts in place, nothing else re-keyed, the cabin off between pictures',
      C.cab + ' parts first of ' + C.n + ' opaque, ' + C.worldBefore + ' world before the last' + (C.worldNamed ? ' [' + C.worldNamed + ']' : '') + ' (first by an order of their own below -2: ' + (C.ownFirst || 'none') + '); ' + C.craftKept + ' aeroplane items kept their place (' + C.discs + ' disc, ' + C.alphas + ' alpha-tested); re-keyed otherwise ' + C.movedOdd);
    check('P ' + tag, !H.cabNow && H.cab === 0 && H.movedOdd === 0 && H.sameSet, 'the chase view: no item moved', H.cab + ' moved of ' + H.n);
    console.log('     ' + tag + ': SOLID-FIRST drew ' + C.wasWorldBeforeCab + ' world items before the cabin\'s last part from the seat (' + (C.wasBy || 'none') + ') - each shaded where the cabin then covered it');
    if (p.errors && p.errors.length) console.log('     (page errors: ' + p.errors.slice(0, 2).join(' | ').slice(0, 300) + ')');
  });
  console.log('GATE CABINFIRST: ' + (FAIL ? 'FAIL' : 'PASS'));
  process.exit(FAIL ? 1 : 0);
})();
