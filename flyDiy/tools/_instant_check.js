#!/usr/bin/env node
// _instant_check.js - GATE INSTANT (G1445, GARAGE-INSTANT 2026-10-04): THE DRAG'S PREVIEWS END ON THE PLAIN BUILD'S
// AEROPLANE. In the page in node (tools/_page_node.js), on each validated build, each row of a fixed list is dragged the
// player's way - pointerdown, four input ticks at four values, the slider's change, the pointer up, the page's timers
// (the settle build) - and the editor's whole scene is fingerprinted (garage_lag_same.js's fingerprint: every object
// in order, its type / name / visibility / matrix, a mesh's geometry counts and position / index sums, every material
// slot's look and uniforms); then the SAME parameters are built the long way (CAGE_UI.sheetKeep = false, build())
// twice. Any object the short way leaves different from the long way is a FAIL (an object the long way itself does
// not repeat is noise - the crew's idle pose - and is counted apart). The resolved spec (the join's export) is
// compared too, and each row's ticks must have been PREVIEWS (G1442 kept sheet / G1443 deformed stand / G1444 detail
// row) - a row that silently fell back to whole builds is reported. Also the build's resolved-spec hash at boot.
// G1453 (RELEASE-FAST): the drag's RELEASE is the settle (the pause held off while the hand is down), and it may run
// only what the drag reached (G1451) - each row says which way its release went; the long way builds with every
// RELEASE-FAST cache off (the sheet's stages, the cavity bake, the tank soup, the soles: RELEASE_FAST_OFF). dashBack
// and shoulderT (G1452's interior + shoulder and shoulder-only stages) joined the rows.
// G2225 (FLEET-PROPS B) --fleet: THE FLEET'S BAKES NEVER SLOW A SLIDER. The six validated airframes saved and tied down
// outside at HOME (tools/perf/fleet_b_set.js), ?fleet=1, an empty fleet store: the boot's roll-out screen asks for six
// bakes the garage's idle path makes (the real capture through the editor; the GPU bake itself a stub - no GPU here).
// Each row's drag is dispatched as a browser does it (pointer and input events bubble, and the window hears each one -
// told to it as well: the node page's window listeners sit apart from the elements') and HELD STILL 4 s past its ticks (past the queue's 3 s idle window: a pointer down is still a drag). RED
// when a capture starts between a row's pointerdown and its pointerup, or when no capture ran in the idle time after
// the rows (the queue never drains); the rows' own same-scene verdict holds as without the flag.
// Usage: node --max-old-space-size=4096 tools/_instant_check.js [--builds cub,metal,jodel,cessna,floats] [--only k1,k2] [--fleet | --fleet-baked]
//        [--settled [rows]] [--cgfree] [--float-release]
// Exit 1 on any difference. No --help.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const argv = process.argv.slice(2);
const SPECDIFF = argv.includes('--specdiff');   // WS-554 B: the resolved spec's differing paths (a DIFFER + spec row)
const FASTOFF = argv.includes('--fastoff'), NOKEEP = argv.includes('--nokeep');   // WS-554 B diag (below, at the boot)
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const BUILDS = { cub: 'builds/cub_2026-09-20_corrected.json', metal: 'builds/cessna172r_2026-11-08.json', jodel: 'builds/jodel_2026-09-20_corrected.json',
  cessna: 'builds/cessna172r_2026-11-08.json', floats: 'bugReports/cessnaFloatsWOrks.json',
  // PHONE-EDIT-PERF (2 Nov): the user's twin-boom pusher on floats (their S20 FE log's plane; the file's own name)
  twin: 'tools/fixtures/test_copies/Twin_busher_floats_2.json',
  // PERF-SLIDERS (23 Nov): wing engines on a gear that retracts into the nacelles (the DC-3), a hull with a pylon engine
  // (the Super Petrel) - GATE INSTANTREL's two (_instant_rel_check.js)
  dc3: 'builds/candidates/dc3_2026-10.json', petrel: 'builds/candidates/superpetrel_V4_2.json' };
const WANT = opt('builds', 'cub,metal').split(',');
const SHD = require('./_shard.js');   // PERF-SLIDERS: the builds dealt over the runner's shards (GATE INSTANTREL: three aeroplanes, ~4 / 7 / 13 min)
// the rows: one or more of each preview kind (a kept sheet's layer rows, the cage's rows, the sheet's detail rows)
const ROWS = (opt('only', null) ? opt('only').split(',') : ['wgSpan', 'wgChord', 'stSpan', 's1X', 'seatH', 'paxLen', 'halfW', 'roofY', 'noseDroop', 'rimW', 'dashDepth', 'frCabTopW', 'dashBack', 'shoulderT', 'thrX', 'stickX']);
// WS-554 A: a POSE row (a cockpit control's place) - every drag tick must pose the control where it stands (no build at all),
// and the release's aeroplane is the plain build's as for every row (thrX, stickX joined the rows)
// WS-554 (A0, 23 Dec: "when the user drags the gear going up, the wheels must visibly move during the drag"): on the gear
// position row the wheels' mean place is read before the pointer goes down and after the fourth tick, before the release:
// it must have moved (a posed gear, not one frozen until the release)
// RELRULES-1 (A0 25 Dec; lab-workers-6's red): THE LAMPS WEAR THEIR LENS. Every mesh drawn with one of the light layer's
// lens or cup materials (_cage_light.js lensMat / cupMat: material.userData.lampKey / lampCup - the panel's instrument
// beads and post lenses too, 'instr'), counted after the drag's release and after the plain build: a release that
// dressed a lamp in the skin (LAB-WORKERS 4-6: the Cub's three instrument beads in the AEROSKIN MeshPhysical, unlit)
// draws fewer. The DIFFER count saw it as 22 objects; this line names it, on any path
const LENS = `(() => { const S = window.CAGE_UI_SCENE; if (!S) return -1; let n = 0;
  S.traverse(o => { if (!o.isMesh || o.visible === false) return; for (const m of [].concat(o.material || [])) { const u = m && m.userData; if (u && (u.lampKey || u.lampCup)) { n++; break; } } });
  return n; })()`;
// LENSTRAP (scratch, * Garage · phone UI 25 Dec, NOT for a ready): LENSTRAP=1 records every Mesh material set on a geometry of
// the panel bead's size (80 verts, 360 indices) from the row's drag to its compare, with the stack - who skins the lens
const LENSTRAP_ON = `(() => { const T = window.THREE; if (!T || T.Mesh.prototype.__lt) return 0; const L = window.__LT = [];
  const gd = Object.getOwnPropertyDescriptor(T.Mesh.prototype, 'geometry'); Object.defineProperty(T.Mesh.prototype, 'geometry', { configurable: true, get() { return this.__ltg; }, set(g) { this.__ltg = g; try { const p = g && g.attributes && g.attributes.position, ix = g && g.index, mm = Array.isArray(this.__ltm) ? this.__ltm[0] : this.__ltm;
    if (window.__LTon && mm && p && p.count === 80 && ix && ix.count === 360) { const u = mm.userData || {}; L.push({ t: Math.round(performance.now()), via: 'geometry', type: mm.type, col: mm.color && mm.color.getHexString(), lamp: u.lampKey || u.lampCup || '', skin: !!(mm.defines && 'AEROSKIN_SURF' in mm.defines), uuid: this.uuid ? this.uuid.slice(0, 8) : '', stack: (new Error().stack || '').split('\\n').slice(2, 9).map(x => x.trim()).join(' < ') }); } } catch (e) {} } });
  Object.defineProperty(T.Mesh.prototype, 'material', { configurable: true, get() { return this.__ltm; }, set(m) {
    try { const g = this.geometry, p = g && g.attributes && g.attributes.position, ix = g && g.index;
      if (window.__LTon && p && p.count === 80 && ix && ix.count === 360) { const mm = Array.isArray(m) ? m[0] : m, u = (mm && mm.userData) || {};
        L.push({ t: Math.round(performance.now()), type: mm && mm.type, col: mm && mm.color && mm.color.getHexString(), lamp: u.lampKey || u.lampCup || '', skin: !!(mm && mm.defines && 'AEROSKIN_SURF' in mm.defines), had: this.__ltm ? (this.__ltm.userData && this.__ltm.userData.lampKey) || this.__ltm.type : 'new', name: this.name, uuid: this.uuid.slice(0, 8), stack: (new Error().stack || '').split('\\n').slice(2, 9).map(x => x.trim()).join(' < ') }); } } catch (e) {}
    this.__ltm = m; } });
  T.Mesh.prototype.__lt = 1; return 1; })()`;
const LT_CENSUS = `(() => { const S = window.CAGE_UI_SCENE, out = []; if (!S) return '[]'; S.traverse(o => { const g = o.isMesh && o.geometry, p = g && g.attributes && g.attributes.position, ix = g && g.index;
  if (!(p && p.count === 80 && ix && ix.count === 360)) return; const m = Array.isArray(o.material) ? o.material[0] : o.material, u = (m && m.userData) || {}; let ch = [], q = o.parent; while (q && ch.length < 5) { ch.push(q.name || q.type); q = q.parent; }
  out.push({ uuid: o.uuid.slice(0, 8), type: m && m.type, col: m && m.color && m.color.getHexString(), lamp: u.lampKey || u.lampCup || '', skin: !!(m && m.defines && 'AEROSKIN_SURF' in m.defines), vis: o.visible, pos: [o.position.x, o.position.y, o.position.z].map(v => +v.toFixed(3)), chain: ch.join(' < ') }); }); return JSON.stringify(out); })()`;
const LENSTRAP = !!process.env.LENSTRAP;
const WHEEL_AT = `(() => { const S = window.CAGE_UI_SCENE; if (!S || !window.THREE) return null; S.updateMatrixWorld(true);
  const v = new THREE.Vector3(), a = [0, 0, 0]; let n = 0;
  S.traverse(o => { if (/^edWheel/.test(o.name || '') && o.visible) { o.getWorldPosition(v); a[0] += v.x; a[1] += v.y; a[2] += v.z; n++; } });
  return n ? JSON.stringify([a[0] / n, a[1] / n, a[2] / n, n]) : null; })()`;
const POSE_ROW = /^((stick|thr|park|fsel|trim)[XYZ]|gearPos|gm[12]Ang|gn[12]Ang|gmTwist|gnTwist|gearRetFrac|gearShort|gearShortNose)$/;
const log = s => console.log('  ' + s);
// --settle: the page's ms after the release (the floats' CG handshake - the balance's answer, a rebuild when the CG
// moved 2 cm - closes over a few seconds of the page's clock; a drag compared before it closes compares two moments)
const SETTLE = +opt('settle', 1500);
const BAKED = argv.includes('--fleet-baked');   // G2225: --fleet with every bake already made (tools/_fleet_synth.js): no capture runs - isolates the drag's own path
const FLEETQ = argv.includes('--fleet') || BAKED;   // G2225
const GNAME = opt('gate', 'INSTANT');   // PERF-SLIDERS: the verdict line's name (GATE INSTANTREL runs this file on its own builds and rows)
const BUDGETF = opt('budget', null), BREST = argv.includes('--budget-rest');   // PERF-SLIDERS: the drag budget, forced (below)

const FP = fs.readFileSync(path.join(__dirname, 'perf', 'garage_lag_same.js'), 'utf8').match(/const FP = `([\s\S]*?)`;\n/)[1];

(async () => {
  const { openPage } = require('./_page_node.js');
  let bad = 0;
  const T = [];   // G2228: the wall per build and per row (the summary names a slow one)
  for (const bk of WANT) {
    if (!SHD.take()) continue;   // (run_gates --shard=i/N: one build a shard; unsharded, every build)
    const tB = Date.now(), rowT = [];
    const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, BUILDS[bk] || bk), 'utf8') };
    if (FLEETQ) Object.assign(storage, require('./perf/fleet_b_set.js').storage());
    // --fleet: an empty store (every key unbaked: the garage's idle path captures), the GPU bake a stub
    const fhooks = FLEETQ ? { afterScript(name, Pg) { if (name === 'src/viewer/parked.js' && Pg.win.PARKED) { const Wp = Pg.win, m = new Map();
      Wp.PARKED.fleet.store = BAKED ? require('./_fleet_synth.js').fleetStore(Wp) : { get: k => Wp.Promise.resolve(m.has(k) ? m.get(k) : null), put: (k, v) => { m.set(k, v); return Wp.Promise.resolve(); } };
      Wp.PARKED.fleet.bake = async () => null; } } } : undefined;
    // (G2228: plain INSTANT pins the fleet OFF - ?fleet=0 - since FLYDIY_FLEET is on by default (G2226): only --fleet /
    // --fleet-baked stand it; a plain run never depends on the fleet's queue or decodes)
    const P = await openPage(Object.assign({ quiet: true, storage }, FLEETQ ? { query: 'fleet=1', hooks: fhooks } : Object.assign({ query: 'fleet=0' }, LENSTRAP ? { hooks: { afterScript(n, PP) { try { if (PP.win.THREE && !PP.win.__LTarmed) { PP.win.__LTarmed = 1; require('vm').runInContext(LENSTRAP_ON, PP.ctx); PP.win.__LTon = true; } } catch (e) { console.error('LENSTRAP arm', e); } } } } : {})));
    const W = P.win, D = W.document, run = c => vm.runInContext(c, P.ctx);
    await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
    await P.until(() => !!W.CAGE_UI, 60000);
    await P.until(() => false, 6000);
    // -28 (8 Dec): WITH NO FRAMES, NOTHING SLICED EVER FINISHES - the nose tank's first shaping (_cage_energy.js noseAuto)
    // runs in rAF slices on a page (this node page's userAgent is a browser's, not 'node'), so a build whose shaping key
    // was new read "fitting to the nose" for good and drew no tank: master's Cub was caught that way on BOTH ways (686/686,
    // blind to its tank), and once R5 spared the snapshot its two whole builds the short way found its shape cached and
    // drew it while the long way's stayed pending (700/695). The shaping's own slices (its `tick`, while a shaping is on
    // its way) get their frames, as in a browser, and each way is read once its tank has settled (noseSettled).
    // (Not TANK_AUTO_SYNC: that shapes inside the build and writes back mid-build - a path a browser never takes)
    W.requestAnimationFrame = fn => (fn && fn.name === 'tick' && W.TANK_NOSE_PENDING && W.TANK_NOSE_PENDING() ? W.setTimeout(fn, 16) : 0);
    // WS-260b (10 Dec): ...AND ONCE ITS CAPACITY IS WRITTEN BACK. The shaping's last slice asks for the commit 120 ms later
    // (commitLater), and that commit puts the aeroplane back on the stand: a way read between the two was read under the
    // tank before, and the next one under this tank. A browser's player never stops there; both ways wait for it alike
    const noseSettled = () => P.until(() => !(W.TANK_NOSE_PENDING && W.TANK_NOSE_PENDING()) && !(W.TANK_COMMIT_PENDING && W.TANK_COMMIT_PENDING()), 60000);
    const specNow = () => { try { return JSON.parse(JSON.stringify(W.CAGE_JOIN.export())); } catch (e) { return null; } };
    const hash = () => { try { return crypto.createHash('sha1').update(JSON.stringify(W.CAGE_JOIN.export())).digest('hex').slice(0, 16); } catch (e) { return 'ERR ' + e.message; } };
    log('== ' + bk + '  boot spec ' + hash() + '  chain ' + (W.CAGE_CHAIN ? (W.CAGE_CHAIN.ok ? 'ok' : 'NOT OK: ' + W.CAGE_CHAIN.why) + ', ' + W.CAGE_CHAIN.layers.length + ' layers' : 'absent'));
    // WS-556 (the user, 23 Dec: "wherever you click/select, you select the retractable wheels ... even seem to ignore
    // elements in front"): THE GARAGE CLICK ANSWERS WHAT IS DRAWN WHERE YOU CLICK. The page's own pick (app.js pickAt) over a
    // 32 x 18 grid of the garage's view: a click that answers the gear where the ray meets no drawn surface, or where the first
    // drawn surface is not the gear's, is red. On master the wells' dashed outline (edWellGhost, three's 1 m line threshold,
    // drawn through the skin) answered 15 + 10 of tools/perf/pick_probe.js's 48 x 28 cells on the DC-3. A card without a
    // drawn gear part is not judged. (The same page this gate boots: a few hundred rays, no build.)
    try {
      const FPR = W.FLIGHT_PROBE, T3 = W.THREE;
      const cam = FPR && (typeof FPR.camera === 'function' ? FPR.camera() : FPR.camera), G = FPR && FPR.garage && FPR.garage();
      let stand = null; if (G && G.scene) G.scene.traverse(o => { if (!stand && /^cageLayer:/.test(o.name || '')) stand = o.parent; });
      const cv = [...D.querySelectorAll('canvas')].map(c => [c, c.getBoundingClientRect()]).find(x => x[1].width > 0);
      const chainOf = o => { let p = o, name = '', layer = ''; while (p && p !== stand) { const n = p.name || ''; if (/^cageLayer:/.test(n)) layer = n.slice(10); else if (!name && n) name = n; p = p.parent; } return { name, layer }; };
      const GEARN = /^ed(Leg|Wheel|Strut|Door|Well|Lv|Brace|Act)/, gearObj = o => { const c = chainOf(o); return /gear/i.test(c.layer) || GEARN.test(c.name); };
      const shown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
      let gearDrawn = false; if (stand) stand.traverse(o => { if (!gearDrawn && o.isMesh && shown(o) && GEARN.test(o.name || '')) gearDrawn = true; });
      if (!FPR || !FPR.pickAt || !cam || !stand || !cv || !T3) log('pick: not judged (no garage pick on this page)');
      else if (!gearDrawn) log('pick: not judged (no drawn gear part)');
      else {
        cam.updateMatrixWorld(true); stand.updateMatrixWorld(true);
        const rc = new T3.Raycaster(), ndc = new T3.Vector2(), r = cv[1], GX = 32, GY = 18;
        let ans = 0, gear = 0, onEmpty = 0, through = 0; const ex = [];
        for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
          ndc.set(-1 + (2 * i + 1) / GX, 1 - (2 * j + 1) / GY);
          const a = FPR.pickAt(r.left + (ndc.x + 1) / 2 * r.width, r.top + (1 - ndc.y) / 2 * r.height);
          if (!a || !(a.layer || a.section)) continue;
          ans++;
          if (!(a.layer && /gear/i.test(a.layer) || GEARN.test(a.name || ''))) continue;
          gear++;
          rc.setFromCamera(ndc, cam);
          const m = rc.intersectObject(stand, true).filter(h => h.object.isMesh && shown(h.object) && !(h.object.userData && h.object.userData.edHi));
          if (!m.length) onEmpty++; else if (!gearObj(m[0].object)) through++; else continue;
          if (ex.length < 3) ex.push('[' + ndc.x.toFixed(2) + ',' + ndc.y.toFixed(2) + '] ' + a.layer + '/' + a.name + ' over ' + (m.length ? chainOf(m[0].object).layer + '/' + chainOf(m[0].object).name : 'nothing'));
        }
        const okP = !onEmpty && !through;
        log('pick: ' + (okP ? 'ok' : 'RED') + ' - ' + GX + 'x' + GY + ' cells, ' + ans + ' answered, the gear ' + gear + ': on empty space ' + onEmpty + ', through a surface in front ' + through + (ex.length ? '  e.g. ' + ex.join('; ') : ''));
        if (!okP) bad++;
      }
    } catch (e) { log('pick: not judged (' + e.message + ')'); }
    // FLOAT-CG (GPS-STALL, 3 Nov): a floatplane's station after the load - GATE JOINPARITY's float row (gear.floats x/y),
    // the CG the step stood on (CAGE_FLOAT.cgM) and the one last published (FLYDIY_CG_MODEL)
    try { const g = (W.CAGE_JOIN.export() || {}).gear, f = g && g.type === 'floats' && g.floats, r5 = v => v == null ? '-' : (+v).toFixed(5);
      if (f) log('   float station x ' + r5(f.x) + ' y ' + r5(f.y) + '  step cgM ' + JSON.stringify(W.CAGE_FLOAT && W.CAGE_FLOAT.cgM || null) +
        ' (' + (W.CAGE_FLOAT && W.CAGE_FLOAT.cgFrom) + ')  FLYDIY_CG_MODEL ' + JSON.stringify(W.FLYDIY_CG_MODEL || null)); } catch (e) { log('   float station: ' + e.message); }
    // PHONE-EDIT-PERF (2 Nov): THE FLOATS' CG HANDSHAKE (G396). The float layer stands its step on the CG the balance
    // answered for the build before (FLYDIY_CG_MODEL) and the join's datum (CAGE_DATUM); the answer to the short way's
    // last build moves it once more by under 2 cm (no rebuild then, by design), so a long build right after read a newer
    // CG than the scene it is compared with - a difference on master's whole builds too. A trap notes the values the last
    // float build read (each read; kept when CAGE_FLOAT is set), and the long builds read those (--cgfree: the page's own)
    const CGT = { CAGE_DATUM: {}, FLYDIY_CG_MODEL: {} }; let cgUsed = null, cgPin = null;
    for (const key of Object.keys(CGT)) { const r = CGT[key]; r.v = W[key];
      Object.defineProperty(W, key, { configurable: true, set(x) { r.v = x; }, get() { const v = cgPin ? cgPin[key] : r.v; r.read = v; return v; } }); }
    { let fv = W.CAGE_FLOAT; Object.defineProperty(W, 'CAGE_FLOAT', { configurable: true, get() { return fv; },
      set(x) { fv = x; if (x) cgUsed = { CAGE_DATUM: CGT.CAGE_DATUM.read, FLYDIY_CG_MODEL: CGT.FLYDIY_CG_MODEL.read }; } }); }
    const CGFREE = argv.includes('--cgfree');
    // --nopose (WS-554 diag): the drag ticks never pose or hold (CAGE_UI.poseOn = false) - a row dragged as master drags it
    if (argv.includes('--nopose')) { W.CAGE_UI.poseOn = false; log('pose/hold off (--nopose): every tick builds as on master'); }
    // WS-554 B diag: which of the long way's switches makes the difference - each also on the SHORT way (the drag and its
    // release): --fastoff RELEASE_FAST_OFF (the memos G1450-G1455 and the airframe memo), --afmemo0 the airframe memo alone,
    // --nokeep CAGE_UI.sheetKeep = false (the sheet built every time)
    if (FASTOFF) { W.RELEASE_FAST_OFF = true; log('RELEASE_FAST_OFF on both ways (--fastoff)'); }
    if (argv.includes('--afmemo0') && W.CAGE_CHAIN && W.CAGE_CHAIN.afMemo) { W.CAGE_CHAIN.afMemo.on = false; log('the airframe memo off on both ways (--afmemo0)'); }
    if (NOKEEP) { W.CAGE_UI.sheetKeep = false; log('sheetKeep off on both ways (--nokeep)'); }
    const U = W.CAGE_UI, Ev = W.Event, PE = W.PointerEvent || W.Event;
    // LAB-WORKERS 4 (A0 24 Dec, item 3 of the HP Lab profile): THE BOOT'S SEED ENDS ON THE PLAIN BUILD'S AEROPLANE. The garage
    // boot's seed builds without its crew and its four detail layers (CAGE_CHAIN.DEFERS) and runs them after it, a task
    // each, through the release's own slices (_cage_ui.js armSeedCut / seedCutRun). The row: the scene and the resolved
    // spec the boot left against the same parameters built the long way twice (a line that differs between the two long
    // builds is the page's own noise, as on every row). An armed seed that sliced nothing is red too (the row saw nothing).
    { const si = U.seedCutInfo ? U.seedCutInfo() : null;
      if (!si || !si.armed) log('seed         not armed (' + (si ? '?relslice=0 or no seed step' : 'no CAGE_UI.seedCutInfo') + ') - not judged');
      else if (!si.sliced || !si.done) { bad++; log('seed         ARMED BUT ' + (!si.sliced ? 'NOTHING SLICED' : 'ITS SLICES NEVER FINISHED (' + si.sliced + ')')); }
      else {
        await noseSettled();
        const hA = hash(), A = JSON.parse(run(FP));
        const longS = () => { U.sheetKeep = false; W.RELEASE_FAST_OFF = true; try { U.build(); } finally { U.sheetKeep = !NOKEEP; W.RELEASE_FAST_OFF = FASTOFF; } };
        longS(); await noseSettled();
        const hB = hash(), B = JSON.parse(run(FP));
        longS(); await noseSettled();
        const C = JSON.parse(run(FP));
        const diffs = []; let noise = 0;
        for (let i = 0; i < Math.max(A.out.length, B.out.length); i++) {
          if (A.out[i] === B.out[i]) continue;
          if (A.out.length === B.out.length && B.out.length === C.out.length && (B.out[i] !== C.out[i] || A.out[i] === C.out[i])) { noise++; continue; }
          diffs.push(i);
        }
        const same = !diffs.length && hA === hB;
        if (!same) bad++;
        log('seed         sliced [' + si.sliced + ']  objects ' + A.out.length + '/' + B.out.length + '  ' + (same ? 'same' : 'DIFFER ' + diffs.length + (hA !== hB ? ', the resolved spec too' : '')) + (noise ? '  (noise ' + noise + ')' : ''));
        for (const i of diffs.slice(0, 3)) log('   @' + i + ' seed: ' + String(A.out[i] || '(none)').slice(0, 240) + '\n     long: ' + String(B.out[i] || '(none)').slice(0, 240));
      }
    }
    // PERF-SLIDERS (23 Nov): --budget held|lite - THE DRAG BUDGET's two ways of a tick over the budget (_cage_ui.js BUDGET:
    // a held tick builds nothing, a lite one the row's own layers; the layers owed and the release's build), forced on
    // every tick whatever the clock says; --budget-rest: the hand rests 200 ms before the release (the rest's preview runs).
    // The verdict is the gate's own: the drag ends on the plain build's aeroplane.
    if (BUDGETF) { U.dragBudgetMs = 1; U.dragBudgetForce = BUDGETF; log('drag budget forced: ' + BUDGETF + (BREST ? ', a rest before each release' : '')); }
    // --float-release (PHONE-1b diag): a floatplane's drag release takes the plan again (1a sends it whole); a differing
    // row then says who wrote the shared footwell (uFootA) on each way, and what the crew layer measured
    if (argv.includes('--float-release')) U.floatRelease = true;
    const FW = [];
    { const A = W.AEROSKIN; if (A && A.aeroSetFootwell) { const f0 = A.aeroSetFootwell;
      A.aeroSetFootwell = function (T, fw) {
        const st = String(new Error().stack || '').split('\n').slice(2, 5).map(s => s.trim().replace(/^at /, '').replace(/\(.*[\\/]/, '(')).join(' < ');
        FW.push((fw ? fw.yLip + '/' + fw.zTop + '/' + fw.zFloor : 'null') + '  ' + st); if (FW.length > 40) FW.shift();
        return f0.apply(this, arguments); }; } }
    const crewFw = () => JSON.stringify(W.CAGE_CREW && W.CAGE_CREW.footwell);
    const FL = FLEETQ ? W.PARKED.fleet : null, EVO = FLEETQ ? { bubbles: true } : undefined;
    if (FL) log('fleet: on ' + W.PARKED.fleetOn() + ', stood ' + (W.FLEET_STAND ? W.FLEET_STAND.state.holders.length : 0) + ', queued ' + FL.stats.queued + ', captures so far ' + FL.stats.captures + ', queue ' + FL.queue.join(' '));
    let dragCaps = 0;
    const tBoot = Date.now() - tB;
    // WS-554 B + COWL-FRAME (REDS): THE KEPT COWL TABLE FOLLOWS THE LAYERS' FRAME. The shells' root is turned and lifted (a
    // stand move: the layers' frame moves with it): the table must be the KEPT one (the same object) and agree with a fresh
    // slice to 1e-9 m at nine stations; put back, the same. A plane without a cowl says so and is not judged
    { const CT = W.CAGE_COWL_TAB, sh = W.CAGE_COWL_SHELLS;
      if (!CT || !sh || !sh.length || !CT.table()) log('cowl table: no cowl on this plane (not judged)');
      else {
        let root = sh[0]; while (root.parent) root = root.parent;
        const cmp = (A, B) => { if (!A || !B) return 'missing'; let w = Math.abs(A.z1 - B.z1) + Math.abs(A.z0 - B.z0);
          for (let i = 0; i <= 8; i++) { const z = A.z0 + (A.z1 - A.z0) * i / 8; w = Math.max(w, Math.abs(A.halfWAt(z) - B.halfWAt(z)), Math.abs(A.heightAt(z) - B.heightAt(z))); }
          return w; };
        const t0 = CT.table(), r0 = root.rotation.y, y0 = root.position.y;
        root.rotation.y = r0 + 0.7; root.position.y = y0 + 0.3; root.updateMatrixWorld(true);
        const t1 = CT.table(), d1 = cmp(t1, CT.fresh());
        root.rotation.y = r0; root.position.y = y0; root.updateMatrixWorld(true);
        const t2 = CT.table(), d2 = cmp(t2, CT.fresh());
        const good = t1 === t0 && t2 === t0 && typeof d1 === 'number' && d1 < 1e-9 && typeof d2 === 'number' && d2 < 1e-9;
        if (!good) bad++;
        log('cowl table: ' + (good ? 'ok' : 'RED') + ' - after a stand move kept ' + (t1 === t0) + ', vs fresh ' + d1 + ' m; put back kept ' + (t2 === t0) + ', vs fresh ' + d2 + ' m (z ' + t0.z0.toFixed(3) + '..' + t0.z1.toFixed(3) + ')');
      } }
    for (const k of ROWS) {
      const tR = Date.now();
      const el = D.getElementById('p_' + k);
      if (!el || el.type !== 'range' || el.offsetParent === null || el.disabled) { log(k.padEnd(12) + ' (no visible slider)'); continue; }
      if (LENSTRAP) { run(LENSTRAP_ON); const LB = JSON.parse(run('JSON.stringify(window.__LT || [])')); log(k.padEnd(12) + ' LTBOOT ' + LB.length + ' set(s) on bead-sized meshes before this row; skin ones:'); for (const e of LB) if (e.skin || e.lamp) log('   LB ' + JSON.stringify(e)); const CS = JSON.parse(run(LT_CENSUS)); log(k.padEnd(12) + ' LTCENSUS ' + CS.length + ' bead-sized meshes at the drag: ' + CS.filter(c => c.skin).length + ' skin, ' + CS.filter(c => c.lamp).length + ' lens'); for (const c of CS) log('   LC ' + JSON.stringify(c)); run('if (window.__LT) window.__LT.length = 0; window.__LTon = true'); }
      const lo = +el.min, hi = +el.max, x0 = +el.value, st = +el.step || 0.001, dir = (hi - x0) > (x0 - lo) ? 1 : -1;
      const d = Math.max(st, (hi - lo) * 0.012);
      const pv0 = U.preview ? U.preview.n : 0, df0 = U.preview ? U.preview.deform : 0, ps0 = U.preview ? (U.preview.pose || 0) : 0;
      // G1453 (RELEASE-FAST): THE RELEASE IS THE SETTLE. The pause that settles a drag is held off while the hand is
      // down (the node page's clock moves ~10 us a call, so a build's own calls carried it past 350 ms inside the gap
      // between two ticks and the settle build ran mid-drag); the slider's change and the pointer up are the release.
      const rl0 = U.release ? U.release.n : 0, rw0 = U.release ? U.release.whole : 0; const sl0 = U.release ? (U.release.slices || 0) : 0;   // R5 (2a): the release's detail layers, each in its own task
      U.dragSettleMs = 1e9;
      if (FL) FL.framed = true;                                   // the browser drew frames between two rows
      const cap0 = FL ? FL.stats.captures : 0;
      // (--fleet: the node page keeps window's listeners apart from the elements' - _page_node.js WL - so a bubbling event
      // never reaches them; a browser's window sees every one of these in its capture phase: the drag is told to it too)
      const winToo = t => { if (FLEETQ) W.dispatchEvent(new PE(t)); };
      FW.length = 0;
      const wh0 = k === 'gearPos' ? run(WHEEL_AT) : null;
      el.dispatchEvent(new PE('pointerdown', EVO)); winToo('pointerdown');
      for (let i = 1; i <= 4; i++) { el.value = String(Math.min(hi, Math.max(lo, x0 + dir * d * i))); el.dispatchEvent(new Ev('input', EVO)); winToo('input'); await P.until(() => false, 30); }
      if (k === 'gearPos') { const wh1 = run(WHEEL_AT);
        const d = wh0 && wh1 ? Math.hypot(...JSON.parse(wh1).slice(0, 3).map((x, i) => x - JSON.parse(wh0)[i])) : null;
        if (d == null || d < 0.001) { bad++; log(k.padEnd(12) + ' WS-554: the wheels did not move during the drag (' + (d == null ? 'no wheel found' : (d * 1000).toFixed(2) + ' mm') + ')'); }
        else log(k.padEnd(12) + ' the wheels moved ' + (d * 1000).toFixed(1) + ' mm during the drag (before the release)'); }
      if (FL) await P.until(() => false, 4000);                   // --fleet: the slider HELD STILL past the queue's idle window
      const bg0 = U.budget ? [U.budget.held, U.budget.lites, U.budget.rests] : null;
      if (BREST) await P.until(() => false, 200);                 // --budget-rest: the hand rests (PERF-SLIDERS)
      if (BUDGETF && U.budget) log(k.padEnd(12) + ' budget: held ' + U.budget.held + ', lite ' + U.budget.lites + ', rests ' + U.budget.rests + (bg0 ? ' (+' + (U.budget.rests - bg0[2]) + ' in the rest)' : '') + ', owed ' + [...U.budget.owed].join(' '));
      const capD = FL ? FL.stats.captures - cap0 : 0;
      U.dragSettleMs = 350;
      el.dispatchEvent(new Ev('change', EVO)); winToo('change'); W.dispatchEvent(new PE('pointerup', EVO));
      if (U.releaseFlush) U.releaseFlush();   // (PHONE-EDIT-PERF P-2: the release builds after a paint - here, now)
      if (capD) { dragCaps += capD; bad++; log(k.padEnd(12) + ' FLEET: ' + capD + ' capture(s) started DURING the drag'); }
      const relN = U.release ? U.release.n - rl0 : 0, relW = U.release ? U.release.whole - rw0 : 0;
      const relTxt = !U.release ? '' : relN ? '  release: partial [' + ((U.release.last && U.release.last.why) || '') + '; floor ' + ((U.release.last && U.release.last.floor) || '') + ']' + (U.release.last && U.release.last.sliced && relN ? ' sliced [' + U.release.last.sliced + '] in ' + ((U.release.slices || 0) - sl0) + ' task(s)' : '')
        : relW ? '  release: whole (' + ((U.release.last && U.release.last.whole) || '') + ')' : '  release: none';
      await P.until(() => false, SETTLE);
      await noseSettled();
      const previews = U.preview ? U.preview.n - pv0 : 0, deforms = U.preview ? U.preview.deform - df0 : 0, poses = U.preview ? (U.preview.pose || 0) - ps0 : 0;
      if (POSE_ROW.test(k) && poses < 4 && !argv.includes('--nopose')) { bad++; log(k.padEnd(12) + ' WS-554: a pose row built on a drag tick - posed ' + poses + '/4 (' + ((U.preview && U.preview.deformWhy) || '') + ')'); }
      const hA = hash(), A = JSON.parse(run(FP)), lensA = run(LENS);
      if (LENSTRAP) { const L = JSON.parse(run('JSON.stringify((window.__LT || []).splice(0))')); run('window.__LTon = false'); log(k.padEnd(12) + ' LENSTRAP ' + L.length + ' set(s) on bead-sized meshes in the drag + release:'); for (const e of L) log('   LT ' + JSON.stringify(e)); }
      const sA = SPECDIFF ? specNow() : null;
      const fwA = FW.splice(0), crA = crewFw();
      // the long way: the sheet built, nothing kept (G1450-G1455's caches - the sheet's stages, the cavity bake, the
      // tank soup, the soles - off with it: RELEASE_FAST_OFF)
      const long = () => { U.sheetKeep = false; W.RELEASE_FAST_OFF = true; cgPin = CGFREE ? null : cgUsed;
        try { U.build(); } finally { U.sheetKeep = !NOKEEP; W.RELEASE_FAST_OFF = FASTOFF; cgPin = null; } };
      long();
      if (SETTLE > 1500) await P.until(() => false, SETTLE);
      await noseSettled();
      const hB = hash(), B = JSON.parse(run(FP)), lensB = run(LENS);
      const sB = SPECDIFF ? specNow() : null;
      const fwB = FW.slice(), crB = crewFw();
      long();
      if (SETTLE > 1500) await P.until(() => false, SETTLE);
      await noseSettled();
      const C = JSON.parse(run(FP));
      const diffs = []; let noise = 0;
      for (let i = 0; i < Math.max(A.out.length, B.out.length); i++) {
        if (A.out[i] === B.out[i]) continue;
        if (A.out.length === B.out.length && B.out.length === C.out.length && (B.out[i] !== C.out[i] || A.out[i] === C.out[i])) { noise++; continue; }
        diffs.push(i);
      }
      const same = !diffs.length && hA === hB;
      if (!same) bad++;
      if (lensB > 0 && lensA !== lensB) { if (same) bad++; log(k.padEnd(12) + ' LENS: ' + lensA + ' mesh(es) wear a lamp\'s lens or cup after the release, ' + lensB + ' after the plain build'); }
      log(k.padEnd(12) + ' previews ' + previews + '/4 (deformed ' + deforms + (poses ? ', posed ' + poses : '') + ')  objects ' + A.out.length + '/' + B.out.length + '  ' + (same ? 'same' : 'DIFFER ' + diffs.length + (hA !== hB ? ' + spec ' + hA + ' vs ' + hB : '')) + (noise ? '  (noise ' + noise + ')' : '') + (previews < 4 ? '  [' + (U.preview && U.preview.deformWhy) + ']' : '') + relTxt + '  (' + ((Date.now() - tR) / 1000).toFixed(1) + ' s)');
      rowT.push([k, Date.now() - tR]);
      for (const i of diffs.slice(0, 3)) { const a = A.out[i] || '(none)', b = B.out[i] || '(none)'; let c = 0; while (c < a.length && a[c] === b[c]) c++;
        log('   @' + i + ' short: ' + a.slice(0, 50) + ' ..@' + c + ': ' + a.slice(Math.max(0, c - 60), c + 120) + '\n     long:  ' + b.slice(0, 50) + ' ..@' + c + ': ' + b.slice(Math.max(0, c - 60), c + 120)); }
      // PERF-SLIDERS (23 Nov): --multiset - THE SAME OBJECTS IN ANOTHER ORDER, OR OTHER OBJECTS? (PERF-LEAD: "is what differs
      // visible or flown, or is it the scene's order and five helper objects".) The fingerprint's lines compared as a
      // multiset, the order left out: what each way holds that the other does not (a line is one object: its type, name,
      // visibility, matrix, geometry counts and sums, materials)
      if (!same && argv.includes('--multiset')) { const cnt = new Map(); for (const o of A.out) cnt.set(o, (cnt.get(o) || 0) + 1); for (const o of B.out) cnt.set(o, (cnt.get(o) || 0) - 1);
        const onlyA = [], onlyB = []; for (const [o, n] of cnt) { for (let i = 0; i < n; i++) onlyA.push(o); for (let i = 0; i < -n; i++) onlyB.push(o); }
        log('   AS A MULTISET: ' + onlyA.length + ' object(s) only the short way holds, ' + onlyB.length + ' only the long way; the resolved spec ' + (hA === hB ? 'the same' : 'DIFFERS'));
        for (const o of onlyA.slice(0, 24)) log('     short only: ' + o.slice(0, 330));
        for (const o of onlyB.slice(0, 24)) log('     long only:  ' + o.slice(0, 330)); }
      // WS-554 B: --specdiff - WHERE THE RESOLVED SPEC DIFFERS (the join's export, the short way vs the long): each leaf
      // path whose value is not the same, the first 24, with both values
      if (!same && SPECDIFF && hA !== hB && sA && sB) { const out = [];
        const walk = (a, b, p) => { if (out.length >= 24) return; if (a && b && typeof a === 'object' && typeof b === 'object') { for (const q of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[q], b[q], p + '.' + q); return; }
          if (JSON.stringify(a) !== JSON.stringify(b)) out.push(p + ': short ' + JSON.stringify(a) + '  long ' + JSON.stringify(b)); };
        walk(sA, sB, 'spec'); log('   SPEC DIFFERS at ' + out.length + (out.length >= 24 ? '+' : '') + ' path(s):\n     ' + out.map(x => x.slice(0, 300)).join('\n     ')); }
      if (!same && (fwA.length || fwB.length))
        log('   footwell, crew: short ' + crA + '  long ' + crB + '\n   writes, short:\n     ' + fwA.slice(-5).join('\n     ') +
            '\n   writes, long:\n     ' + fwB.slice(-5).join('\n     '));
      // back to the build's value (a whole build)
      el.value = String(x0); el.dispatchEvent(new Ev('input')); el.dispatchEvent(new Ev('change'));
      await P.until(() => false, 1500);
    }
    // --settled [rows] (A0, 2 Nov): THE SETTLED AEROPLANE, UNPINNED. The pinned rows above compare one CG; this one proves
    // the aeroplane the player keeps. Each way is iterated to the handshake's FIXED POINT - built again while the CG the
    // balance answered (or the join's datum) is not bit for bit the one the last float build read - the game's 2 cm
    // deadband off on both (the page's own timer rebuild held; the short way rebuilds with buildCg, the release's CG build,
    // the long way with the long build), then the two aeroplanes are compared bit for bit
    if (argv.includes('--settled') && W.CAGE_FLOAT) {
      const SROWS = (opt('settled', null) || 'paxLen,rimW,wgSpan').split(',');
      let nBal = 0; (W.BALANCE_LISTENERS = W.BALANCE_LISTENERS || []).push(() => { nBal++; });
      const cgBuild0 = U.buildCg;
      const quiet = () => cgUsed && JSON.stringify(cgUsed.FLYDIY_CG_MODEL) === JSON.stringify(CGT.FLYDIY_CG_MODEL.v) && JSON.stringify(cgUsed.CAGE_DATUM) === JSON.stringify(CGT.CAGE_DATUM.v);
      const settle = async (rebuild) => {
        let it = 0;
        for (; it < 40; it++) {
          const n0 = nBal; await P.until(() => nBal > n0, 10000); await P.until(() => false, 300);
          if (quiet()) break;
          rebuild();
        }
        const a = CGT.FLYDIY_CG_MODEL.v, u = cgUsed && cgUsed.FLYDIY_CG_MODEL;
        return { it, quiet: quiet(), res: a && u ? Math.hypot(a[0] - u[0], a[1] - u[1]) : null };
      };
      for (const k of SROWS) {
        const tR = Date.now(), el = D.getElementById('p_' + k);
        if (!el || el.type !== 'range' || el.offsetParent === null || el.disabled) { log(('S:' + k).padEnd(12) + ' (no visible slider)'); continue; }
        const lo = +el.min, hi = +el.max, x0 = +el.value, st = +el.step || 0.001, dir = (hi - x0) > (x0 - lo) ? 1 : -1, d = Math.max(st, (hi - lo) * 0.012);
        U.buildCg = () => {};   // the page's timer rebuild held: each way drives its own
        try {
          U.dragSettleMs = 1e9;
          el.dispatchEvent(new PE('pointerdown'));
          for (let i = 1; i <= 4; i++) { el.value = String(Math.min(hi, Math.max(lo, x0 + dir * d * i))); el.dispatchEvent(new Ev('input')); await P.until(() => false, 30); }
          U.dragSettleMs = 350;
          el.dispatchEvent(new Ev('change')); W.dispatchEvent(new PE('pointerup'));
          if (U.releaseFlush) U.releaseFlush();
          const sA = await settle(() => cgBuild0());
          const hA = hash(), A = JSON.parse(run(FP));
          const longU = () => { U.sheetKeep = false; W.RELEASE_FAST_OFF = true; try { U.build(); } finally { U.sheetKeep = !NOKEEP; W.RELEASE_FAST_OFF = FASTOFF; } };
          longU();
          const sB = await settle(longU);
          const hB = hash(), B = JSON.parse(run(FP));
          let nd = 0; const first = [];
          for (let i = 0; i < Math.max(A.out.length, B.out.length); i++) if (A.out[i] !== B.out[i]) { nd++; if (first.length < 2) first.push(i); }
          const same = !nd && hA === hB && sA.quiet && sB.quiet;
          if (!same) bad++;
          log(('S:' + k).padEnd(12) + ' settled short ' + sA.it + ' rebuild(s)' + (sA.quiet ? '' : ' NOT QUIET (' + sA.res + ' m)') + ', long ' + sB.it + (sB.quiet ? '' : ' NOT QUIET (' + sB.res + ' m)') +
            '  objects ' + A.out.length + '/' + B.out.length + '  ' + (same ? 'same' : 'DIFFER ' + nd + (hA !== hB ? ' + spec ' + hA + ' vs ' + hB : '')) + '  (' + ((Date.now() - tR) / 1000).toFixed(1) + ' s)');
          for (const i of first) { const a = A.out[i] || '(none)', b = B.out[i] || '(none)'; let c = 0; while (c < a.length && a[c] === b[c]) c++;
            log('   @' + i + ' short: ..' + a.slice(Math.max(0, c - 60), c + 100) + '\n     long:  ..' + b.slice(Math.max(0, c - 60), c + 100)); }
        } finally { U.buildCg = cgBuild0; }
        el.value = String(x0); el.dispatchEvent(new Ev('input')); el.dispatchEvent(new Ev('change'));
        await P.until(() => false, 1500);
      }
    }
    if (FL) {   // after the rows: no input - the queue's idle window opens and a capture runs
      const c1 = FL.stats.captures; FL.framed = true;
      await P.until(() => FL.stats.captures > c1 || (!FL.queue.length && !FL.busy), 60000);
      const ok = (BAKED ? FL.stats.captures === 0 : FL.stats.captures >= 1) && !dragCaps;
      if (!ok) bad++;
      log('fleet: ' + (ok ? 'ok' : 'RED') + ' - captures ' + FL.stats.captures + ' (during drags ' + dragCaps + '), input waits ' + FL.stats.inputWaits + ', not wanted ' + FL.stats.notWanted + ', queue left ' + FL.queue.length);
    }
    P.close();
    T.push([bk, Date.now() - tB, tBoot, rowT]);
    log('wall ' + bk + ': ' + ((Date.now() - tB) / 1000).toFixed(0) + ' s (boot ' + (tBoot / 1000).toFixed(0) + ' s; slowest rows ' + rowT.slice().sort((x, y) => y[1] - x[1]).slice(0, 3).map(r => r[0] + ' ' + (r[1] / 1000).toFixed(0) + ' s').join(', ') + ')');
  }
  console.log(bad ? '  ' + bad + ' row(s) differ' : '  every drag ended on the plain build\'s aeroplane');
  console.log(bad ? 'GATE ' + GNAME + ': FAIL (' + bad + ' row(s) differ)' : 'GATE ' + GNAME + ': PASS');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('_instant_check: ' + (e && e.stack || e)); console.log('GATE ' + (typeof GNAME === 'string' ? GNAME : 'INSTANT') + ': FAIL (threw)'); process.exit(1); });
