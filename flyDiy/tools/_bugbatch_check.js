#!/usr/bin/env node
// GATE BUGBATCH - THE EDITOR'S BUG BATCH (EDITOR-WINS 9, the user's list okayed 30 Nov: "let's get going on these 15 ones
// first"). One named row per WS number, each red on the master before its fix:
//
//   WS-006  the round body's front section (cockpit ring to the face) is its own body zone and part, Front section:
//           a click on the Tiger Moth's forward decking selected the Cabin - five open-pit cards
//   WS-008  every card that asks for a dash (intDash) draws one - the open-pit cards had none (the Tiger Moth, the
//           Stearman, the Camel, the roadster: an open pilot pit has no windshield/waistband edge and no dashRim, and
//           the panel was silently skipped); and the panel stands in the pit the PILOT sits in (a rear-seat pilot's
//           bay 1 opening, the Tiger Moth's), ahead of the pilot
//   WS-009  the open pit's front section answers the reference section (the user, the Mini-Max and the Tiger Moth): a
//           reference row moved in the editor carries every SET frame row by its derived move (cageRefRide), so the
//           round body's windscreen pair and a fitted cockpit move with the cockpit ring, a chine (floorY) under the
//           keel rides the keel (the Mini-Max) - five open-pit cards
//   WS-035  the open pits' screens take a width (a share of the fore arc, centred) and a rounded top - five open-pit cards
//   WS-047  a half-width row reads out the WHOLE width in metres: the Mini-Max's "half width" 0.35 (cage units, one
//           side) is a 0.52 m cabin, and it read "0.350 ≈ 0.26 m" (the user: "the Mini-Max says 35 cm"); the readout
//           is checked against the cabin the sheet really draws
//   WS-489  the opening rows every pit shares (cut, decking, coaming, screens) show for a 4th passenger bay opened
//           alone - they read the cockpit and bays 1-3 only
//
//   node tools/_bugbatch_check.js [--only ws006,ws008,ws009,ws035,ws047,ws489,ws519] [--verbose]
'use strict';
const fs = require('fs'), path = require('path');
const TPL = require('./_test_planes.js');   // the test planes (archetypes retired, tools only)
const ROOT = path.resolve(__dirname, '..');
const BJ = require('./_bake_joined.js'), LB = require('./_load_build.js');
const { D } = BJ.loadPanel();
const W = global.window, C2 = W.CAGE2;
const args = process.argv.slice(2), VERB = args.includes('--verbose');
const ONLY = (() => { const i = args.indexOf('--only'); return i >= 0 ? args[i + 1].toLowerCase().split(',') : null; })();
const want = k => !ONLY || ONLY.includes(k);
let fail = 0;
function verdict(name, ok, msg) { console.log('  ' + (ok ? 'ok  ' : 'FAIL') + ' ' + name + (msg ? ' - ' + msg : '')); if (!ok) fail++; }
function specOfFile(rel) {
  const doc = JSON.parse(fs.readFileSync(path.resolve(ROOT, rel), 'utf8')); const s0 = doc.spec || doc;
  return LB.gameSpecFull({ v: s0.v, birth: 1, spec: s0 }).spec;
}
function specOfArch(key) {
  const a = TPL.of(D).TEST_PLANES.find(x => x.key === key); if (!a) throw new Error('no archetype ' + key);
  const s0 = D.designBake(a.sel, a.over);
  return LB.gameSpecFull({ v: s0.v, birth: 1, spec: s0 }).spec;
}

// ---- WS-008: the open pit's dash --------------------------------------------------------------------------------------
// the four open-pit cards (cpOpen, G3511) that ask for a dash: each draws one (master: none), and it stands at the fore
// coaming of the pit the PILOT sits in. The pits are told apart by the sheet's own fore arcs (openFore, every opening's,
// clustered by z at the widest gap): +z is the nose; the Tiger Moth's pilot sits in the REAR pit (pilotRear), so its
// panel stands behind the front pit, at the rear one's arc - not at the passenger's
if (want('ws008')) {
  console.log('WS-008 the open pit\'s dash');
  const CARDS = [['tigermoth_2026-10', 'rear'], ['stearman_2026-10', 'rear'], ['camel_2026-10', 'front'], ['roadster_2026-11', 'front']];
  for (const [key, seat] of CARDS) {
    const spec = specOfFile('builds/candidates/' + key + '.json');
    const cage = C2.cageFromSpec(spec), sh = C2.cageSheet(cage).mesh;
    const dz = []; for (const f of sh.F) if (f.m === 'dash' || f.m === 'dashFace') for (const i of f.v) dz.push(sh.V[i][2]);
    const fz = []; for (const [a, b] of (sh.openFore || [])) fz.push(sh.V[a][2], sh.V[b][2]);
    fz.sort((a, b) => a - b);
    // the pits' fore arcs: split at the widest gap in z (one pit: one arc)
    let cut = -1, gap = 0.15; for (let i = 1; i < fz.length; i++) if (fz[i] - fz[i - 1] > gap) { gap = fz[i] - fz[i - 1]; cut = i; }
    const arcs = cut < 0 ? [fz] : [fz.slice(0, cut), fz.slice(cut)];      // aft first (+z is the nose)
    const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
    const pilArc = seat === 'rear' || arcs.length === 1 ? mean(arcs[0]) : mean(arcs[1]);
    const cabinOpen = !!(cage.cpOpen || cage.paxOpen1 || cage.paxOpen2);
    verdict('WS-008: ' + key + ' (open pit, intDash ' + (cage.intDash == null ? '-' : cage.intDash) + ') draws a dash', cabinOpen && dz.length > 0,
      dz.length ? (dz.length + ' dash vertices') : 'no dash (master: the open pit skipped it)');
    if (!dz.length || !fz.length) continue;
    const dMid = (Math.min(...dz) + Math.max(...dz)) / 2;
    const near = arcs.map(a => Math.abs(dMid - mean(a)));
    const atPil = Math.abs(dMid - pilArc) === Math.min(...near) && Math.max(...dz) <= pilArc + 0.05;
    verdict('WS-008: ' + key + ': the panel stands at the ' + (arcs.length > 1 ? seat + ' (the pilot\'s) pit\'s' : 'pit\'s') + ' fore coaming, behind it',
      atPil, 'dash z ' + Math.min(...dz).toFixed(2) + '..' + Math.max(...dz).toFixed(2) + ', fore arcs at ' + arcs.map(a => mean(a).toFixed(2)).join(' / '));
  }
}

// ---- WS-009: the open pit's front section answers the reference section --------------------------------------------
// the five open-pit cards (round body G3510 + an open pilot pit G3511; the Mini-Max is the user's): each reference row
// is moved as the editor moves it (CAGE2.cageRefRide where it exists; the bare key where it does not - the master's
// editor) and (a) every SET frame row keeps its deviation from what the frame derives (master: the absolute row stood,
// so the deviation swallowed the move - every card born from the defaults has a set windscreen bottom, the ringScrBot
// seed), (b) the round body's front rings (the windscreen pair, the nose's mid ring) and the cockpit's rings move with
// the cockpit ring 'ring' within 30 % of the step (master, the Tiger Moth's keel -8 cm: the ring -8.0, the windscreen
// pair -0.7 - a step in the forward decking), (c) the keel row moves the body's bottom (master, the Mini-Max: its chine
// floorY -0.498 under its keel -0.415 is the bottom, and a keel -8 cm moved it 1.3 cm)
if (want('ws009')) {
  console.log('WS-009 the open pit\'s front section answers the reference section');
  const CARDS = ['builds/candidates/tigermoth_2026-10.json', 'builds/candidates/stearman_2026-10.json', 'builds/candidates/camel_2026-10.json',
    'builds/candidates/roadster_2026-11.json', 'builds/player/minimax_2026-12-04.json'];
  const STEPS = [['halfW', 0.08, 'w'], ['roofHalfW', 0.06, null], ['roofY', 0.08, 't'], ['keelY', -0.08, 'b'], ['waistY', 0.05, null]];
  const FOLLOW = ['aeroWsA', 'aeroWsB', 'noseMid', 'pilCabB', 'pilCabA'];
  const ringsOf = P => { const r = C2.cageResolve(C2.cageSpec(Object.assign({}, P))), out = {};
    for (const g of (r.rings || [])) { let w = 0, t = -9, b = 9;
      for (const q in (g.lv || {})) { const v = g.lv[q]; if (!v) continue; w = Math.max(w, Math.abs(v.x)); t = Math.max(t, v.y); b = Math.min(b, v.y); }
      out[g.name] = { w, t, b }; }
    return out; };
  const setDev = P => { const S = C2.cageSpec(Object.assign({}, P)), o = {};
    for (const fk of C2.CAGE_FRAME_ORDER) { const keys = C2.CAGE_FRAME_KEYS[fk];
      for (const q in keys) if (/^fr/.test(keys[q]) && !/Z$/.test(keys[q]) && P[keys[q]] != null) o[keys[q]] = S.frames[fk].d[q]; }
    return o; };
  const edit = (P, k, v) => { if (C2.cageRefRide) C2.cageRefRide(P, k, v); else P[k] = v; return P; };
  for (const rel of CARDS) {
    const key = path.basename(rel, '.json'), cage = C2.cageFromSpec(specOfFile(rel));
    const open = C2.cageAnyOpen ? C2.cageAnyOpen(cage) : !!cage.cpOpen;
    if (!(+cage.aeroNose > 0) || !open) { verdict('WS-009: ' + key + ' is an open pit on the round body', false, 'aeroNose ' + cage.aeroNose + ', open ' + open); continue; }
    const r0 = ringsOf(cage), d0 = setDev(cage);
    const devBad = [], geoBad = [], keelBad = [];
    for (const [k, st, ax] of STEPS) {
      const P = edit(Object.assign({}, cage), k, +cage[k] + st);
      const d1 = setDev(P);
      for (const pk in d0) if (Math.abs(d1[pk] - d0[pk]) > 1e-9) devBad.push(k + ': ' + pk + ' ' + (d1[pk] - d0[pk] >= 0 ? '+' : '') + (d1[pk] - d0[pk]).toFixed(3));
      if (!ax) continue;
      const r1 = ringsOf(P), ref = r1.ring[ax] - r0.ring[ax];
      if (k === 'keelY' && Math.abs(ref - st) > 0.3 * Math.abs(st)) keelBad.push('the cockpit ring\'s bottom ' + (ref >= 0 ? '+' : '') + ref.toFixed(3) + ' for a keel ' + st.toFixed(2) + ' (floorY ' + cage.floorY + ', keelY ' + cage.keelY + ')');
      for (const n of FOLLOW) if (r0[n] && r1[n]) { const m = r1[n][ax] - r0[n][ax];
        if (Math.abs(m - ref) > 0.3 * Math.abs(st)) geoBad.push(k + ': ' + n + ' ' + (m >= 0 ? '+' : '') + m.toFixed(3) + ' vs ring ' + (ref >= 0 ? '+' : '') + ref.toFixed(3)); }
    }
    verdict('WS-009: ' + key + ': every set frame row keeps its deviation as the reference section moves (' + Object.keys(d0).length + ' set)',
      !devBad.length, devBad.length ? devBad.slice(0, 6).join('; ') + (devBad.length > 6 ? ' (+' + (devBad.length - 6) + ')' : '') : '');
    verdict('WS-009: ' + key + ': the body\'s bottom answers the keel row', !keelBad.length, keelBad.join('; '));
    verdict('WS-009: ' + key + ': the front section and the cockpit move with the cockpit ring (width, roof, keel)',
      !geoBad.length, geoBad.length ? geoBad.slice(0, 6).join('; ') + (geoBad.length > 6 ? ' (+' + (geoBad.length - 6) + ')' : '') : '');
  }
}

// ---- WS-058: a cabin tank saved as a strut pod ------------------------------------------------------------------------
// the user's STOL card (not in git): its cabin tank kept the strut's ogive form - drawn as the box VESSEL_MESH makes of
// W x W x L, billed as a spindle of W x H x L; the height row added litres and drew nothing. Here: the validated Chinook
// pod-and-rod with that tank in its cabin (0.74 x 0.28, a 0.58 then 0.75 height), through the page's own load door -
// its litres are those of the box it draws, and a taller tank draws taller
if (want('ws058')) {
  console.log('WS-058 a cabin tank saved as a strut pod');
  const PROBE = String.raw`
var E = CAGE_ENERGY, L = E.last();
(function () { var host = null; L.ctx.scene.traverse(function (o) { if (!host && o.children && o.children.some(function (c) { return /^cageLayer:/.test(c.name || ''); })) host = o; });
  if (host) L.ctx.scene = host; })();
var meas = function () { var out = [];
  (E.results() || []).forEach(function (r, i) {
    var box = null;
    L.ctx.scene.traverse(function (o) { if (o.isMesh && new RegExp('^edVessel_' + i + '_shell$').test(o.name || '')) { o.updateMatrixWorld(true);
        var b = new window.THREE.Box3().setFromObject(o); box = box ? box.union(b) : b; } });
    out.push({ cap: r.v ? r.v.capacity : null, form: r.v ? r.v.form : null, dims: r.v ? r.v.dims : null,
               mesh: box ? [box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z] : null });
  });
  return out; };
E.relayout();
var a = meas();
var v = E.EN.vessels[0], d = v.dims || E.results()[0].dims; v.dims = { L: d.L, W: d.W, H: 0.40 }; E.relayout();
return JSON.stringify({ a: a, b: meas() });
`;
  const PF = path.join(__dirname, '.joincache', 'bugbatch_ws058_probe.js');
  fs.mkdirSync(path.dirname(PF), { recursive: true }); fs.writeFileSync(PF, PROBE);
  const prev = process.env.FLYDIY_JOIN_PROBE; process.env.FLYDIY_JOIN_PROBE = PF;
  const pnc = process.env.FLYDIY_JOIN_NOCACHE; process.env.FLYDIY_JOIN_NOCACHE = '1';
  const POD = 'builds/chinook_2026-09-21_corrected.json';
  const v = { bay: 'cabin', along: null, lv: null, rot: 0, finish: null, hue: null, tint: null };
  const r = LB.loadBuild(POD, { patch: j => { const s = j.spec;
    s.energy = Object.assign({}, s.energy, { vessels: [Object.assign({}, v, { form: 'ogive', dims: { L: 0.74, W: 0.28, H: 0.58 } }),
                                                       Object.assign({}, v, { form: 'box', dims: { L: 0.74, W: 0.28, H: 0.28 } })] });
    return j; } });
  if (prev == null) delete process.env.FLYDIY_JOIN_PROBE; else process.env.FLYDIY_JOIN_PROBE = prev;
  if (pnc == null) delete process.env.FLYDIY_JOIN_NOCACHE; else process.env.FLYDIY_JOIN_NOCACHE = pnc;
  let P = null; try { P = JSON.parse(r.probe); } catch (e) { console.log('  (probe: ' + String(r.probe).slice(0, 300) + ')'); }
  const a = P && P.a, b = P && P.b;
  const ok = a && b && a.length === 2 && a[0].mesh && a[1].mesh && b[0].mesh;
  verdict('WS-058: the probe read both tanks', !!ok);
  if (ok) {
    const f = x => x == null ? '-' : (+x).toFixed(3);
    verdict('WS-058: off the strut the tank is billed as the box it draws (litres = a box tank of its drawn size)',
      a[0].form !== 'ogive' && Math.abs(a[0].cap - a[1].cap) <= 0.5 && Math.abs(a[0].mesh[1] - a[1].mesh[1]) <= 0.005,
      'saved 0.74 x 0.28 x 0.58 ogive: form ' + a[0].form + ', ' + a[0].cap + ' L drawn ' + a[0].mesh.map(f).join(' x ') +
      ' m; a 0.74 x 0.28 x 0.28 box: ' + a[1].cap + ' L drawn ' + a[1].mesh.map(f).join(' x '));
    verdict('WS-058: the height row raised, the tank draws taller and its litres follow',
      b[0].mesh[1] > a[0].mesh[1] + 0.08 && b[0].cap > a[0].cap,
      'height -> 0.40: drawn ' + f(a[0].mesh[1]) + ' -> ' + f(b[0].mesh[1]) + ' m, ' + a[0].cap + ' -> ' + b[0].cap + ' L');
  }
}

// ---- WS-047: the half-width readout ----------------------------------------------------------------------------------
if (want('ws047')) {
  console.log('WS-047 the half-width readout');
  const R = C2.cageLenReadout;
  verdict('WS-047: the shared readout exists (CAGE2.cageLenReadout)', typeof R === 'function');
  if (typeof R === 'function') {
    verdict('WS-047: a half-width row reads the whole width', R(0.35, 'len', 'half width', 0.745) === '≈ 0.52 m wide',
      'half width 0.35 at 0.745 -> "' + R(0.35, 'len', 'half width', 0.745) + '"');
    verdict('WS-047: a frame\'s half-width row too', R(0.30, 'len', 'waist half-width', 1) === '≈ 0.60 m wide',
      '"' + R(0.30, 'len', 'waist half-width', 1) + '"');
    verdict('WS-047: any other length row reads as before', R(0.35, 'len', 'pitch', 0.745) === '≈ 0.26 m' && R(1.2, 'm', 'span', 0.745) === '≈ 1.20 m',
      '"' + R(0.35, 'len', 'pitch', 0.745) + '", "' + R(1.2, 'm', 'span', 0.745) + '"');
    // the rows: every slider labelled a half-width is a length row the rule catches (a label without the words would
    // read one side again)
    const src = fs.readFileSync(path.join(__dirname, '_cage_page5.js'), 'utf8');
    const rows = [...src.matchAll(/\['(\w+)',\s*'([^']*half[^']*)'/g)].map(m => [m[1], m[2]]);
    const miss = rows.filter(([, lab]) => /width/i.test(lab) && !C2.CAGE_HALF_ROW.test(lab));
    verdict('WS-047: every half-width slider is caught by the rule', rows.length > 10 && !miss.length,
      rows.length + ' half rows' + (miss.length ? ', missed: ' + miss.map(r => r.join(' ')).join('; ') : ''));
    // the editor's row and the phone's bar read it (the bar shows the row's text)
    const ui = fs.readFileSync(path.join(__dirname, '_cage_ui.js'), 'utf8');
    verdict('WS-047: the editor\'s row readout is the shared one', /meta\.mu\.textContent = G\.cageLenReadout/.test(ui));
    // the user's Mini-Max: the readout against the cabin the sheet draws (its widest waist over the cabin's run)
    const spec = specOfFile('tools/fixtures/test_copies/minimax_derived_2026-11-24.json');
    const cage = C2.cageFromSpec(spec), FS = (C2.CAGE_UNIT || 1) * (cage.planeScale || 1);
    const sh = C2.cageSheet(cage).mesh;
    let wide = 0; for (const f of sh.F) if (f.m === 'waistband' || f.m === 'body') for (const i of f.v) wide = Math.max(wide, Math.abs(sh.V[i][0]));
    const drawn = 2 * wide * FS, said = parseFloat(R(cage.halfW, 'len', 'half width', FS).replace(/[^\d.]/g, ''));
    verdict('WS-047: the Mini-Max reads the cabin it draws', Math.abs(said - drawn) <= 0.08 * drawn,
      'reads ' + R(cage.halfW, 'len', 'half width', FS) + ', the sheet is ' + drawn.toFixed(2) + ' m across its widest waist (it read ' +
      '"≈ ' + (cage.halfW * FS).toFixed(2) + ' m" before)');
  }
}

// ---- WS-489: the shared opening rows show for every bay -----------------------------------------------------------
// the opening rows every pit shares (the cut, the decking ahead / behind, the coaming roll, the screens and their
// height / rake) read their `when` from the cockpit and bays 1-3 only: a 4th passenger bay opened alone (paxOpen4, the
// only open pit) kept them all hidden. Through the page's own row table: four bays, bay 4 alone open (screens on) - every
// shared row shows (master: none); bay 4's switch set without a 4th bay - they stay hidden; the cockpit alone - they show
if (want('ws489')) {
  console.log('WS-489 the shared opening rows show for every bay');
  const SHARED = ['openCut', 'openFore', 'openAft', 'openRim', 'openScreen', 'openScreenH', 'openScreenRake'];
  const rows = new Map();
  const walk = a => { if (!Array.isArray(a)) return; if (typeof a[0] === 'string' && SHARED.includes(a[0]) && a.length >= 5) { rows.set(a[0], a); return; } for (const x of a) walk(x); };
  walk(W.CAGE_PAGE.groupsOverride);
  const whenOf = r => { const o = r.find((x, i) => i >= 5 && x && typeof x === 'object' && !Array.isArray(x)); return o && o.when; };
  const base = Object.assign({}, C2.CAGE_PARAMS, W.CAGE_PAGE.defaults, { cpOpen: 0, paxOpen1: 0, paxOpen2: 0, paxOpen3: 0, paxOpen4: 0, openScreen: 1 });
  const shows = P => SHARED.filter(k => { const w = rows.has(k) && whenOf(rows.get(k)); try { return !w || !!w(P); } catch (e) { return false; } });
  verdict('WS-489: the page carries the ' + SHARED.length + ' shared opening rows', rows.size === SHARED.length, [...rows.keys()].join(' '));
  const b4 = shows(Object.assign({}, base, { paxCount: 4, paxOpen4: 1 }));
  verdict('WS-489: four bays, bay 4 alone open: every shared opening row shows', b4.length === SHARED.length,
    b4.length + ' of ' + SHARED.length + ' show' + (b4.length < SHARED.length ? ' (hidden: ' + SHARED.filter(k => !b4.includes(k)).join(' ') + ')' : ''));
  const b3 = shows(Object.assign({}, base, { paxCount: 3, paxOpen4: 1 }));
  verdict('WS-489: bay 4\'s switch without a 4th bay opens nothing: the rows stay hidden', b3.length === 0, b3.length + ' show');
  const cp = shows(Object.assign({}, base, { cpOpen: 1 }));
  verdict('WS-489: the cockpit alone open: every shared row shows, as before', cp.length === SHARED.length, cp.length + ' of ' + SHARED.length);
}

// ---- WS-006: the round body's front section is a part of its own -------------------------------------------------
// the five open-pit cards: the body zones (the pick's and the highlight's station table) carry a 'front' zone from the
// cockpit ring forward (master: none - the round body has no windscreen fold, so no nose zone, and a click on the
// forward decking answered 'cabin'); a station on the decking, half-way from the cockpit ring to the windscreen pair,
// resolves to it; the part that owns the zone is shown on the card and claims the round body's front rows, which the
// Nose no longer carries
if (want('ws006')) {
  console.log('WS-006 the round body\'s front section is a part of its own');
  const PT = require('./_cage_parts.js');
  const CARDS = ['builds/candidates/tigermoth_2026-10.json', 'builds/candidates/stearman_2026-10.json', 'builds/candidates/camel_2026-10.json',
    'builds/candidates/roadster_2026-11.json', 'builds/player/minimax_2026-12-04.json'];
  const ROWS = ['aeroWsLen', 'aeroLen', 'aeroTipW', 'aeroTipH', 'aeroDroop', 'aeroRound'];
  const ownerKey = PT.zoneOwner && PT.zoneOwner.front, owner = ownerKey && PT.partByKey[ownerKey];
  const claims = p => { const s = new Set(); for (const g of (p && p.groups) || []) for (const k of g[1]) s.add(k); return s; };
  const own = claims(owner), nose = claims(PT.partByKey.nose);
  verdict('WS-006: a part owns the \'front\' zone and claims the round body\'s front rows (the Nose does not)',
    !!owner && ROWS.every(k => own.has(k)) && !ROWS.some(k => nose.has(k)),
    owner ? owner.key + ' "' + owner.name + '": ' + ROWS.filter(k => own.has(k)).length + ' of ' + ROWS.length + ' rows; the Nose keeps ' + ROWS.filter(k => nose.has(k)).length
          : 'no part claims a front zone (master: the Nose carries the rows under a sub-head)');
  for (const rel of CARDS) {
    const key = path.basename(rel, '.json'), cage = C2.cageFromSpec(specOfFile(rel)), S = C2.cageSpec(Object.assign({}, cage));
    const Z = C2.cageBodyZones(S), R = C2.cageResolve(S);
    const zOf = n => { const r = R.rings.find(x => x.name === n); return r && r.lv && r.lv.waist ? r.lv.waist.z : null; };
    const zDeck = (zOf('ring') + zOf('aeroWsA')) / 2, hit = C2.cageZoneAt(Z, zDeck);
    let shown = false; try { shown = !!owner && (!owner.when || !!owner.when(cage)); } catch (e) {}
    // the Front section's column reads a number on every row (the still of 22 Dec: 'front roundness' read NaN on the
    // Tiger Moth - the card does not save aeroRound, and the row had no absent value): every row the part claims shows a
    // finite value through the page's own `absent` rule when the card leaves the key out
    { const bad = []; const rowsOf = new Map(); const wk = a => { if (!Array.isArray(a)) return; if (typeof a[0] === 'string' && a.length >= 5 && typeof a[2] === 'number') { rowsOf.set(a[0], a); return; } for (const x of a) wk(x); };
      wk(W.CAGE_PAGE.groupsOverride);
      for (const k of ROWS) { const r = rowsOf.get(k); if (!r) { bad.push(k + ' no row'); continue; }
        const o = r.find((x, i) => i >= 5 && x && typeof x === 'object' && !Array.isArray(x)) || {};
        let v = cage[k]; if (v == null && o.absent != null) v = typeof o.absent === 'function' ? o.absent(cage) : o.absent;
        if (!(v != null && isFinite(+v))) bad.push(k + ' ' + v); }
      verdict('WS-006: ' + key + ': every Front section row reads a number', !bad.length, bad.join(', ')); }
    verdict('WS-006: ' + key + ': a click on the forward decking selects the Front section', hit === 'front' && shown,
      'the decking at z ' + zDeck.toFixed(2) + ' answers ' + hit + ' (zones ' + Z.map(q => q.key).join(' ') + ')' + (owner && !shown ? '; the part is hidden on this card' : ''));
  }
}

// ---- WS-035: more windscreen choices for the open pits -----------------------------------------------------------
// the screens on the decking ahead of each opening (G3511) had a height and a rake only. Two rows join them: the
// screen's WIDTH (a share of the pit's fore arc, centred: a short aero screen) and its ROUNDED TOP (the corners swept
// down). On the five open-pit cards (screens on): the page carries both rows; width 0.4 draws screens about 0.4 of the
// full arc's span; rounding 0.8 draws the ends lower than the middle; both absent draw what the card draws today (the
// battery's card gates hold the bits)
if (want('ws035')) {
  console.log('WS-035 more windscreen choices for the open pits');
  const rowsHave = new Set(); const walk = a => { if (!Array.isArray(a)) return; if (typeof a[0] === 'string' && a.length >= 5 && typeof a[2] === 'number') { rowsHave.add(a[0]); return; } for (const x of a) walk(x); };
  walk(W.CAGE_PAGE.groupsOverride);
  verdict('WS-035: the page carries the screen width and top rounding rows', rowsHave.has('openScreenW') && rowsHave.has('openScreenRound'),
    ['openScreenW', 'openScreenRound'].map(k => k + (rowsHave.has(k) ? ' yes' : ' no')).join(', '));
  const CARDS = ['builds/candidates/tigermoth_2026-10.json', 'builds/candidates/stearman_2026-10.json', 'builds/candidates/camel_2026-10.json',
    'builds/candidates/roadster_2026-11.json', 'builds/player/minimax_2026-12-04.json'];
  const screens = P => { const sh = C2.cageSheet(P).mesh, pts = new Map();
    for (const f of sh.F) if (f.m === 'windshield' && f.att) for (const i of f.v) pts.set(i, sh.V[i]);
    return [...pts.values()]; };
  for (const rel of CARDS) {
    const key = path.basename(rel, '.json'), cage = Object.assign(C2.cageFromSpec(specOfFile(rel)), { openScreen: 1 });
    const p0 = screens(cage);
    if (!p0.length) { verdict('WS-035: ' + key + ' draws its screens', false, 'no screen faces'); continue; }
    const span = pts => Math.max(...pts.map(p => Math.abs(p[0])));
    const pW = screens(Object.assign({}, cage, { openScreenW: 0.4 }));
    const r = pW.length ? span(pW) / span(p0) : 0;
    verdict('WS-035: ' + key + ': screen width 0.4 draws a screen 0.4 of the arc\'s span', pW.length > 0 && Math.abs(r - 0.4) < 0.06,
      'span ' + span(p0).toFixed(3) + ' -> ' + (pW.length ? span(pW).toFixed(3) : '-') + ' (x' + r.toFixed(2) + ')');
    // the top line: the highest point near the ends against the highest near the middle (above each pit's base)
    const pR = screens(Object.assign({}, cage, { openScreenRound: 0.8 })), s0 = span(p0);
    const topRise = (pts, inner) => { const sel = pts.filter(p => inner ? Math.abs(p[0]) < 0.2 * s0 : Math.abs(p[0]) > 0.9 * s0);
      return sel.length ? Math.max(...sel.map(p => p[1])) : NaN; };
    const d0 = topRise(p0, true) - topRise(p0, false), dR = topRise(pR, true) - topRise(pR, false);
    verdict('WS-035: ' + key + ': top rounding 0.8 sweeps the screen\'s ends down', isFinite(dR) && dR > d0 + 0.05,
      'middle-over-ends ' + (isFinite(d0) ? d0.toFixed(3) : '-') + ' -> ' + (isFinite(dR) ? dR.toFixed(3) : '-'));
  }
}

// ---- WS-519: a following scoop's depth into the fuselage -----------------------------------------------------------
// the user (22 Dec): "the useful distance from axis is disabled when I choose for the chin to follow the profile ... I
// can't set how deep it gets into the fuselage". A scoop that rides the bottom line took its height from the line, so
// the distance from the axis moved nothing. scoopDepth (a share of the scoop's half-height inside the skin) now sets it.
// The page: following, the depth row shows in the distance row's place; not following, the distance row as it was. The
// geometry, on two saved cards whose scoop follows: absent draws the bytes it drew (the third, h/3); 1/3 set draws the
// same within a micron; a deeper value moves the chin scoop up into the body, a shallower one down; not following, the
// depth moves nothing
if (want('ws519')) {
  console.log('WS-519 a following scoop\'s depth into the fuselage');
  const rowsOf = new Map(); const wk = a => { if (!Array.isArray(a)) return; if (typeof a[0] === 'string' && a.length >= 5 && typeof a[2] === 'number') { rowsOf.set(a[0], a); return; } for (const x of a) wk(x); };
  wk(W.CAGE_PAGE.groupsOverride);
  const optOf = k => { const r = rowsOf.get(k); return r ? (r.find((x, i) => i >= 5 && x && typeof x === 'object' && !Array.isArray(x)) || {}) : null; };
  const shows = (k, P) => { const o = optOf(k); return !!o && (!o.when || !!o.when(P)); };
  const fol = { cw_cowlOn: 1, cw_scoopOn: 1, cw_scoopFollow: 1 }, str = { cw_cowlOn: 1, cw_scoopOn: 1, cw_scoopFollow: 0 };
  verdict('WS-519: following, the depth row shows and the distance row (which moves nothing there) does not',
    shows('cw_scoopDepth', fol) && !shows('cw_scoopDrop', fol), 'depth ' + shows('cw_scoopDepth', fol) + ', distance ' + shows('cw_scoopDrop', fol));
  verdict('WS-519: not following, the distance row as it was and no depth row',
    shows('cw_scoopDrop', str) && !shows('cw_scoopDepth', str), 'distance ' + shows('cw_scoopDrop', str) + ', depth ' + shows('cw_scoopDepth', str));
  const oD = optOf('cw_scoopDepth');
  verdict('WS-519: the depth row reads the third while the key is absent', !!oD && Math.abs(+oD.absent - 1 / 3) < 1e-12, 'absent ' + (oD && oD.absent));
  // the geometry on the REAL three (the page context's THREE here is the joined bake's stub, no buffers): a fresh copy of
  // the cowl generator, as GATE COOL builds its scoop; the globals and the page's own COWL_GEN put back after
  const T0 = global.THREE, cwPage = global.window && global.window.COWL_GEN, gen = require.resolve('./_cowl_gen.js'), cached = require.cache[gen];
  delete require.cache[gen]; global.THREE = require('../vendor/three.min.js');
  const CW = require('./_cowl_gen.js'), T3 = global.THREE;
  for (const rel of ['builds/cessna172r_2026-11-08.json', 'builds/candidates/carbon_cub_ss.json']) {
    const key = path.basename(rel, '.json'), cage = C2.cageFromSpec(specOfFile(rel));
    const keep = Object.assign({}, CW.P);
    for (const k of Object.keys(cage)) if (k.startsWith('cw_') && CW.P[k.slice(3)] !== undefined) CW.P[k.slice(3)] = cage[k];
    const shot = (depth, follow) => {
      if (depth === undefined) delete CW.P.scoopDepth; else CW.P.scoopDepth = depth;
      CW.P.scoopOn = 1; CW.P.scoopFollow = follow; CW.prepareLid(); CW.prepareMesh();
      const g = new T3.Group(), m = new T3.MeshBasicMaterial();
      CW.buildScoop(g, { skin: m, inner: m, dark: m, host: m });
      const pos = g.children[0].geometry.attributes.position.array;
      let ys = 0; for (let i = 1; i < pos.length; i += 3) ys += pos[i];
      return { y: ys / (pos.length / 3), bytes: Array.from(pos).join(',') };
    };
    const a = shot(null, 1), u = shot(undefined, 1), t = shot(1 / 3, 1), d = shot(1, 1), z = shot(0, 1);
    const top = !!+CW.P.scoopTop, up = top ? -1 : 1;
    verdict('WS-519: ' + key + ': absent draws the scoop it drew, and a third set draws the same', a.bytes === u.bytes && Math.abs(t.y - a.y) < 1e-6,
      'absent = deleted ' + (a.bytes === u.bytes) + ', third ' + (t.y - a.y).toExponential(1) + ' m');
    verdict('WS-519: ' + key + ': deeper moves the scoop into the body, shallower out of it', up * (d.y - a.y) > 0.002 && up * (z.y - a.y) < -0.001,
      'mean y ' + a.y.toFixed(4) + ', depth 1 ' + (d.y - a.y >= 0 ? '+' : '') + (d.y - a.y).toFixed(4) + ', depth 0 ' + (z.y - a.y).toFixed(4) + ' m');
    const s0 = shot(null, 0), s1 = shot(1, 0);
    verdict('WS-519: ' + key + ': not following, the depth moves nothing', s0.bytes === s1.bytes, s0.bytes === s1.bytes ? 'same bytes' : 'differs');
    for (const k of Object.keys(CW.P)) if (!(k in keep)) delete CW.P[k];
    Object.assign(CW.P, keep);
  }
  global.THREE = T0; if (global.window) global.window.COWL_GEN = cwPage;
  if (cached) require.cache[gen] = cached; else delete require.cache[gen];
}

console.log('GATE BUGBATCH: ' + (fail ? 'FAIL' : 'PASS'));
process.exitCode = fail ? 1 : 0;
