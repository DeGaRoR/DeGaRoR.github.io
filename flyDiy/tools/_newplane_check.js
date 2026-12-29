#!/usr/bin/env node
// GATE NEWPLANE — the new-aeroplane generator's small recurring gate (NEW-PLANE, 3 Nov 2026).
//
// The user: "I will accept a test once, then small recurring tests. Our battery is already much too heavy." The once
// is tools/newplane_validate.js (run in the cloud, its result in reports/evidence/NEW-PLANE/STATUS.md, NOT in the
// battery). This is the small one, budgeted UNDER A MINUTE:
//
//   1 RULE UNITS (no build)   the steps (10-15, every option a symbol), every archetype's choice set reachable (the
//                             non-authored cards ARE the generator's outputs), the CONFIG-MATRIX greys, one cowl preset
//                             per engine type, the aero nose, the pusher's back cowl, the fin presets only, the wing
//                             presets' rows, the canopy rule, colour and material into the spec, an engine model for
//                             every offered family, random choice sets that never hold a greyed option
//   2 THE FLOW (a DOM stub)   src/viewer/new_plane.js driven tile by tile: nothing composed, built or loaded before
//                             Generate; the render hold up while choosing and released after; Generate loads once
//                             (+1 when the stance fit moved a leg), lands on the STRUCTURE view, cannot fire twice;
//                             Cancel leaves the stand untouched
//   3 FIXED BUILDS (joined)   one per gear kind and the saved failure fixtures (tools/fixtures/newplane/*.json): the
//                             chooser's own path (bake, the cowl's birth preset, the drawing layers + the join, the
//                             stance fit) judged by _newplane_lib.js: builds, joins, design check, margin, stance
//   5 THE FIRST VISIT         (WS-450, the user 21 Dec) garage.js's first-visit block and design_flow.js's first-launch door,
//                             lifted from the source and run on stubs: a fresh profile stands the plane list's Cub (row 1)
//                             and the chooser stays closed - on a 15 s slow start too; with no Cub to stand (no row 1, offline, a list
//                             silent for 8 s of free time) the default stands and no chooser opens over it: the chooser opens by itself
//                             only over an EMPTY stand (WS-834). --selftest doctors both rules in the source (the wall clock, the rule)
//   4 SEEDED RANDOM BUILDS    5 composed + built pre-join (designBake + buildGen + shakedown): nothing throws, the
//                             mass and margin finite. The seed is printed; NEWPLANE_SEED=<n> replays it.
//
//   node tools/_newplane_check.js            -> "GATE NEWPLANE: PASS|FAIL" (core: 1, 2, the tricycle of 3, 4)
//   node tools/_newplane_check.js --builds   -> "GATE NEWPLANE-BUILDS: PASS|FAIL" (full: 3 whole, 4)
//   node tools/_newplane_check.js --selftest -> the negative proofs (a doctored rule each must go red)
'use strict';
const fs = require('fs'), path = require('path');
const TPL = require('./_test_planes.js');   // the test planes (archetypes retired, tools only)
const T = __dirname, ROOT = path.join(T, '..');
const T0 = Date.now();
const SELFTEST = process.argv.includes('--selftest');
const BUILDS = process.argv.includes('--builds');   // the joined fixed builds and fixtures (GATE NEWPLANE-BUILDS, full tier)
const NL = require('./_newplane_lib.js');
NL.init();
const NP = require('./_new_plane.js');
const D = require('./_cage_design.js');
const C = require('./flight_core.js');
const W = global.window;

let fails = 0, nOk = 0;
const ok = (c, m, extra) => { if (c) nOk++; else fails++; console.log((c ? '  ok     ' : '  FAIL   ') + m + (!c && extra ? ' - ' + extra : '')); return c; };

// ---- 1 RULE UNITS ---------------------------------------------------------------------------------------------------
function ruleUnits(np) {
  const out = [];
  const t = (c, m, x) => out.push([!!c, m, x]);
  const S = np.STEPS;
  t(S.length >= 10 && S.length <= 15, 'the main choices are 10-15 steps (' + S.length + ')');
  let noIcon = [];
  for (const s of S) for (const r of s.rows) for (const o of r.opts()) if (!o.icon || !o.icon.paths || !o.label) noIcon.push(r.key + '=' + o.value);
  t(!noIcon.length, 'every option carries its SVG symbol and a label', noIcon.slice(0, 5).join(', '));
  t(!np.ROW_KEYS.includes('prop') && !np.ROW_KEYS.includes('blades'), 'the propeller\'s blades are not a choice (the user: "not key")');
  // NEW-PLANE-HOLD (A0, 3 Nov): the first-launch chooser holds the render loop, so a RIG (a fresh profile) must never get
  // it by itself - GATE CLOUD's census drew 0 composites under it. The door's guard, read off the source
  { const df = fs.readFileSync(path.join(T, '..', 'src', 'viewer', 'design_flow.js'), 'utf8');
    const fn = (df.match(/function maybeAutoOpen\(\) \{[\s\S]*?\n\}/) || [''])[0];
    t(/if \(isRig\(\)\) return;/.test(fn) && /webdriver/.test(df) && /HeadlessChrome/.test(df) && /newplane=1/.test(df),
      'the first-launch chooser never opens by itself on a rig (webdriver / HeadlessChrome; ?newplane=1 forces it)');
    // NEWPLANE-LATE (FLAGSHIP 8 Nov: the chooser opened over a bench test flight - the roll-out's run resolved the garage
    // boot's promise): when it fires, it opens only after the GARAGE boot and only while nothing was built since. The guard
    // is lifted from the source and run against the three cases
    const lm = /const late = \(\) => (\{[\s\S]*?\});\n/.exec(fn);
    let lateOk = false, lateWhy = 'no late() guard';
    // (WS-834, 29 Dec: the guard then the empty stand's two - none of the three may go)
    if (lm && /!late\(\) && standEmpty\(\) && !chooserUp\(\)\) openBirth\(\)/.test(fn)) {
      const run = (set, wip) => new Function('window', 'return (() => ' + lm[1] + ')();')({ BOOT: set ? { set } : undefined, localStorage: { getItem: k => (k === 'flydiy.wip' ? wip : null) } });
      const r = [run('garage', null), run('rollout', null), run('garage', '{"x":1}'), run(null, null)];
      lateOk = r[0] === false && r[1] === true && r[2] === true && r[3] === false; lateWhy = 'garage/rollout/wip/no boot = ' + r.join('/');
    }
    t(lateOk, 'the chooser never opens after a roll-out\'s run or once a build was made (NEWPLANE-LATE)', lateWhy); }
  // every archetype reachable: its choice set, read back, holds no greyed option
  // (an AUTHORED card is drawn by hand to a reference and stays a card; one outside the chooser is printed, not failed)
  const unreach = [], authOut = [];
  for (const a of TPL.of(D).TEST_PLANES) {
    const ch = np.fromArchetype(a), c = np.complete(ch);
    if (c.cleared.length) (np.authored(a) ? authOut : unreach).push(a.key + ':' + c.cleared.map(k => k + '=' + ch[k]).join('/'));
  }
  // N4 (the user, 3 Nov): the cards whose disc strikes their wing are no longer generator outputs - named, so a NEW
  // unreachable card still goes red
  const N4_OUT = new Set(['mw5', 'pusherPod', 'archaeopteryx']);
  const n4 = unreach.filter(u => N4_OUT.has(u.split(':')[0]));
  for (const u of n4) unreach.splice(unreach.indexOf(u), 1);
  if (n4.length) console.log('           N4 - cards whose disc strikes the wing, greyed by the user\'s call: ' + n4.join('; '));
  t(!unreach.length, 'every non-authored archetype\'s choice set is offered (' + TPL.of(D).TEST_PLANES.filter(a => !np.authored(a)).length + ' cards)', unreach.join('; '));
  if (authOut.length) console.log('           authored cards outside the chooser (kept as cards): ' + authOut.join('; '));
  const gen = TPL.of(D).TEST_PLANES.filter(a => !np.authored(a));
  t(gen.length >= 15, 'the non-authored cards are the generator\'s outputs (' + gen.length + ' cards; authored ' +
    TPL.of(D).TEST_PLANES.filter(a => np.authored(a)).map(a => a.key).join(', ') + ')');
  // CONFIG-MATRIX section 11, as greys
  t(np.why({ engArch: 'pusher', class: 'ulm' }, 'booms', 'lofted'), 'CM: lofted single boom greyed for a pusher');
  t(np.why({ engArch: 'pushPull', class: 'n23' }, 'booms', 'rod'), 'CM: a single rod greyed for a push-pull');
  t(np.why({ booms: 'twin', class: 'n23' }, 'tail', 't') && np.why({ booms: 'twinRod', class: 'n23' }, 'tail', 'v'),
    'CM: T- and V-tails greyed on twin booms');
  t(np.why({ class: 'ul1' }, 'engArch', 'wingTop') && np.why({ engArch: 'pusher', class: 'ulm' }, 'wing', 'high') &&
    np.why({ engArch: 'pusher', class: 'ulm' }, 'wing', 'parasol') && !np.why({ engArch: 'pusher', class: 'ulm' }, 'wing', 'low'),
    'N4: the over-the-wing engine and a pusher under a high wing / parasol greyed (the disc strikes the wing), a low-wing pusher offered');
  t(!np.why({ engArch: 'nose', class: 'eab' }, 'booms', 'lofted'), 'a nose engine keeps the lofted body');
  // a grey reads only EARLIER choices: a later pick never greys an earlier step
  t(!np.why({ class: 'eab', booms: 'twin' }, 'engArch', 'pusher'), 'greys read only earlier steps (the order contract)');
  // the cowl: one preset per engine type, each a key of the cowl layer's table
  const keys = W.CAGE_COWL_PRESET_KEYS || [];
  const fam = D.designEngineFamilies().map(f => f.value);
  const bad = fam.filter(f => keys.indexOf(np.cowlPresetFor({ engType: f, engArch: 'nose' }).split('@')[0]) < 0);
  t(!bad.length && fam.length === 6, 'one cowl preset per engine type (' + fam.map(f => f + '->' + np.cowlPresetFor({ engType: f, engArch: 'nose' })).join(' ') + ')', bad.join(','));
  t(np.cowlPresetFor({ engType: 'flat', engArch: 'pusher' }) === 'flat@pusher', 'the pusher\'s preset is its type\'s, marked @pusher');
  // the aero nose and the pusher's back cowl
  for (const arch of ['pusher', 'twin', 'four']) {   // (over the wing: greyed by N4, its nose rule rides the same NOSE_FREE set)
    const cl = arch === 'four' || arch === 'twin' ? 'n23' : 'ulm';
    const c = np.compose({ class: cl, engArch: arch });
    const g = c.over.cage;
    t(g.noseFinish === 1 && g.cowlLoops === 3 && g.noseTip >= 0.95 && g.cowlEase > 0 && g.cowlEase < 0.5,
      'the aero nose when nothing is on it (' + arch + '): collapse ' + g.noseTip + ', ' + g.cowlLoops + ' rings, ease ' + g.cowlEase);
  }
  { const c = np.compose({ class: 'eab', engArch: 'nose' }); t(c.over.cage.noseFinish == null, 'a nose engine keeps its firewall face'); }
  { const c = np.compose({ class: 'ulm', engArch: 'pusher' });
    t(c.over.cage.cowlOn === 1 && c.over.cage.engBlockZ === 0 && c.over.cage.engBlockY === 0,
      'the pusher wears a back cowl, the block rows at 0 (FINISH-4)'); }
  // the fins: the presets only
  const fins = np.optsOf('fin').map(o => o.value);
  t(fins.every(f => D.FIN_ARCH[f]) && fins.length === Object.keys(D.FIN_ARCH).length, 'the fin choices are the FIN_ARCH presets, all of them');
  // the wing presets: each writes its planform rows on the class's chord
  const P = Object.assign(W.CAGE2.cageDefaults(), W.CAGE_PAGE.defaults || {}, { wgChord: 1.6, wgSpan: 10 });
  for (const k of Object.keys(D.WING_ARCH)) {
    const w = D.designApply(P, { wingArch: k }).cage;
    const a = D.WING_ARCH[k];
    const okk = a.k == null ? w.wgPlan === 1 : Math.abs(w.wgChordTip - 1.6 * a.k) < 0.011 && w.wgPlan === 0;
    t(okk && w.wgTip != null || (a.k == null && w.wgPlan === 1), 'wing preset ' + k + ': ' + JSON.stringify(w).slice(0, 110));
  }
  // the canopy rule
  { const c = np.compose({ class: 'eab', top: 'turtle', canopy: 'bubble' });
    t(c.sel.canopy === 'bubble' && c.over.cage.bubH === 0.79 && c.sel.mirror === 1, 'a bubble over a turtledeck: the G267 bubble (bubH 0.79)'); }
  { const c = np.compose({ class: 'eab', top: 'open', canopy: 'bubble' });
    t(c.sel.canopy === 'screen' && c.over.cage.cpOpen === 1, 'an open cockpit has no hood (the bubble falls back to its screens)'); }
  // WS-011 (EDITOR-WINS 5, the user 29 Nov: "a new plane comes with sections fitting"): the boom frame's top and bottom
  // heights FOLLOW (null), so the boom-root ring meets the cabin's roof and keel (within the ring's corner pull-in)
  { const bad = [];
    for (const ch of [{ class: 'eab' }, { class: 'n23', bays: 1 }, { class: 'lsa', body: 'open' }]) {
      const g = np.bake(ch).spec.cage || {};
      const Pn = Object.assign(W.CAGE2.cageDefaults(), W.CAGE_PAGE.defaults || {}, g);
      const R = W.CAGE2.cageResolve(W.CAGE2.cageSpec(Pn));
      const a = R.rings.find(r => r.name === 'pilPaxA'), b = R.rings.find(r => r.name === 'pilCabA');
      const dT = a && b ? Math.abs(a.lv.roof.y - b.lv.roof.y) : 1, dB = a && b ? Math.abs(a.lv.keel.y - b.lv.keel.y) : 1;
      if (g.aftRoofY !== null || g.aftKeelY !== null || dT > 0.02 || dB > 0.02)
        bad.push(JSON.stringify(ch) + ' aftRoofY ' + g.aftRoofY + ' aftKeelY ' + g.aftKeelY + ' top ' + dT.toFixed(3) + ' bottom ' + dB.toFixed(3));
    }
    t(!bad.length, 'WS-011: a new plane\'s boom heights follow and its boom-root ring meets the cabin (top and bottom within 20 mm)', bad.join('; ')); }
  // colour and material into the spec
  { const c = np.compose({ class: 'eab', colour: 0x7fa8c9, material: 3 });
    t(c.over.spec.paint.base === 0x7fa8c9 && c.over.spec.finish.sections.body.tint === 0x7fa8c9 && c.sel.intCons === 3,
      'colour into paint + the body sections, material into intCons'); }
  // the engine model: every offered family has one
  const noModel = [];
  for (const cl of ['ul1', 'ulm', 'lsa', 'eab', 'n23', 'sail'])
    for (const f of fam) if (!np.why({ class: cl, engArch: 'nose' }, 'engType', f) && !np.modelFor(cl, f, 'nose')) noModel.push(cl + '/' + f);
  t(!noModel.length, 'every offered engine type has a catalogue model for the class', noModel.join(','));
  // A NEW AEROPLANE HAS ELECTRICS (the user 4 Nov): the one class that seeds none gets them; the trainer's role and the others already do
  const sysOf = c => np.compose(c).over.spec.systems;
  const ulE = sysOf({ class: 'ul1', mission: 'bush' });
  t(ulE && ulE.elec.battery === 'lead' && ulE.elec.alternator === 'gen20' && !sysOf({ class: 'ul1', mission: 'trainer' }) && !sysOf({ class: 'sail' }),
    'a new single-seater carries a lead battery and a generator; the trainer and the sailplane write nothing');
  // random sets never hold a greyed option, and compose them
  let greyed = 0;
  for (let s = 1; s <= 40; s++) { const ch = np.randomChoices(s * 7919); const c = np.complete(ch); greyed += c.cleared.length; }
  t(greyed === 0, '40 random choice sets hold no greyed option');
  return out;
}

// ---- 2 THE FLOW, over a DOM stub ------------------------------------------------------------------------------------
function domStub() {
  const all = [];
  const mk = tag => {
    const e = { tagName: String(tag).toUpperCase(), children: [], _l: {}, hidden: false, disabled: false, textContent: '', className: '',
      dataset: {}, style: {}, title: '', type: '', _q: {},
      classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, toggle(c, on) { if (on === undefined ? !this._s.has(c) : on) this._s.add(c); else this._s.delete(c); }, contains(c) { return this._s.has(c); } },
      setAttribute() {}, addEventListener(k, f) { (this._l[k] = this._l[k] || []).push(f); },
      appendChild(c) { this.children.push(c); c.parentNode = this; return c; },
      insertAdjacentHTML() {}, set innerHTML(v) { this.children = []; this._html = v; }, get innerHTML() { return this._html || ''; },
      querySelector(sel) { if (sel === 'img.npThumb') return this.children.find(c => c.tagName === 'IMG' && c.className === 'npThumb') || null; return this._q[sel] || (this._q[sel] = mk('div')); },
      prepend(c) { this.children.unshift(c); c.parentNode = this; return c; },
      querySelectorAll(sel) { return /button/.test(sel || '') ? Object.values(this._q).concat(tilesIn(this)) : []; }, click() { for (const f of (this._l.click || [])) f(); },
      get isConnected() { return true; }, scrollTop: 0 };
    all.push(e);
    return e;
  };
  const doc = { createElement: mk, body: mk('body'), documentElement: mk('html'), readyState: 'complete', activeElement: null,
                querySelectorAll: () => [], getElementById: () => null };
  return { doc, all };
}
const tilesIn = e => { const out = []; const walk = n => { for (const c of n.children || []) { if (c.tagName === 'BUTTON') out.push(c); walk(c); } }; walk(e); return out; };
async function flowCheck(np) {
  const out = [];
  const t = (c, m, x) => out.push([!!c, m, x]);
  const { doc } = domStub();
  const prevDoc = global.document, prevRaf = W.requestAnimationFrame;
  global.document = doc;
  const cnt = { bake: 0, set: 0, get: 0, buildGen: 0, view: null, hold: null };
  const realBake = D.designBake;
  D.designBake = function () { cnt.bake++; return realBake.apply(this, arguments); };
  const store = { spec: null, name: () => 'saved', get: () => { cnt.get++; return JSON.parse(JSON.stringify(store.spec)); },
                  set: s => { cnt.set++; store.spec = JSON.parse(JSON.stringify(s)); } };
  // the fit is stubbed (a patch once, then none): the flow holds the loop and its loads, the fit itself is held by the
  // joined builds below (the real fit on a stand that is never joined would chase the rule gear for three passes)
  let fitN = 0;
  const npFlow = Object.assign({}, np, { stanceFit: () => (fitN++ === 0 ? { s1Z: 1.5 } : null) });
  Object.assign(W, { CAGE_DESIGN: D, NEW_PLANE_GEN: npFlow, GARAGE_SPEC: store,
    FLYDIY_UI_HOLD: on => { cnt.hold = on; }, EDITOR_SET_VIEW: v => { cnt.view = v; },
    requestAnimationFrame: f => setTimeout(f, 0), addEventListener: () => {} });
  global.window.document = doc;
  delete require.cache[require.resolve('../src/viewer/new_plane.js')];
  require('../src/viewer/new_plane.js');
  const UI = W.NEW_PLANE;
  // THE TWO DOORS (the archetypes retired, the user 24 Dec 2026: "It's only new plane, or pick a plane from the default
  // list. Nothing in between."; the random-choices tile: "Remove it"; and "on the new screen, we need to directly show the
  // available planes, rather than a button 'choose existing'"): the NEW button's screen IS the default list (the Fleet's
  // open({ design: true }), GATE FLEET draws it) with the design door first; that door opens this chooser at its first
  // choice and back returns to the list; the empty stand's offer page keeps Design + the list's door - nothing else, even
  // when the garage offers candidates, an official pool and plane lists (the doors that used to fill it)
  {
    let fwd = null, opened = 0;
    store.candidates = () => Promise.resolve([{ file: 'c.json', name: 'C', tip: 't' }]);
    store.officialPool = () => Promise.resolve([{ file: 'o.json', name: 'O', tip: 'official' }]);
    store.openCandidate = () => { opened++; };
    store.planeLists = () => Promise.resolve([{ n: 1, list: 'reproduction', name: 'Real Cub', file: 'c.json', alike: 'cub' }]);
    store.openListed = () => { opened++; };
    W.FLEET_SCREEN = { open: o => { fwd = o; return true; } };
    const r = UI.open();
    t(r === true && fwd && fwd.tab === 'all' && fwd.design === true && !UI.isOpen() && cnt.set === 0 && cnt.bake === 0 && opened === 0,
      'the NEW button: its screen is the default list (the Fleet, open({ design: true })), the chooser itself shut, nothing built');
    fwd = null;
    UI.open({ design: true });
    t(UI.isOpen() && UI._state().page === 'step' && UI._state().stepI === 0 && !fwd, 'the design door opens the chooser at its first choice');
    UI._back();
    t(!UI.isOpen() && fwd && fwd.design === true && cnt.set === 0 && cnt.bake === 0, 'back from the first choice returns to the NEW screen (the list), nothing built');
    fwd = null;
    UI.open({ offer: { title: 'The stand is empty', line: 'choose', rows: [{ name: 'Rufus', where: 'in the shed' }], bring: () => {}, buy: null } });
    await new Promise(r => setTimeout(r, 0));
    const tiles = tilesIn(doc.body.children.find(c => c.id === 'npWrap').querySelector('.npBody')).filter(b => !b.dataset.offer);
    const words = tiles.map(b => (/<b>([^<]*)<\/b>/.exec(b.innerHTML) || [])[1] || '?');
    t(tiles.length === 2 && words.join('|') === 'Design a new aeroplane|Pick from the default list' && tiles[1].dataset.start === 'list',
      'the empty stand\'s offer page: Design a new aeroplane and the list\'s door - nothing else, no random-choices tile (' + words.join(' | ') + ')');
    t(!tiles.some(b => /^(cand|arch|list|design):/.test(b.dataset.thumb || '') || b.dataset.real), 'no candidate, official, shape or "-alike" tile on it');
    tiles[1].click();
    t(fwd && fwd.tab === 'all' && fwd.design === true && !UI.isOpen() && cnt.set === 0 && cnt.bake === 0 && opened === 0,
      'its list door: the chooser closed, the NEW screen (the list) opened, nothing built or loaded here');
    t(UI.openShape === undefined && UI.shapeWhy === undefined, 'the shape door (openShape / shapeWhy) left with the archetypes');
    delete W.FLEET_SCREEN; delete store.candidates; delete store.officialPool; delete store.openCandidate; delete store.planeLists; delete store.openListed;
    UI.open(); await new Promise(r => setTimeout(r, 0));
    const solo = tilesIn(doc.body.children.find(c => c.id === 'npWrap').querySelector('.npBody'));
    t(solo.length === 1 && /Design a new aeroplane/.test(solo[0].innerHTML), 'no Fleet (a bench): the start page is the design door alone');
    UI.close();
    UI.LOG.generated = 0; cnt.view = null;
  }
  // THE VIGNETTE (PLANE_THUMB's hook): one of yours on the empty stand's offer wears its baked side profile when the module
  // answers ('mine:' + its name), ONE picture, and is today's tile when it does not
  {
    const offer = { offer: { title: 'The stand is empty', line: 'choose', rows: [{ name: 'Rufus', where: 'in the shed' }], bring: () => {}, buy: null } };
    const picsOf = () => {
      const tl = tilesIn(doc.body.children.find(c => c.id === 'npWrap').querySelector('.npBody')).filter(b => b.dataset && b.dataset.thumb === 'mine:Rufus');
      return tl.length ? tl[0].children.filter(ch => ch.tagName === 'IMG' && ch.className === 'npThumb' && ch.src === 'media/thumbs/rufus.webp').length : null;
    };
    W.PLANE_THUMB = { get: k => (k === 'mine:Rufus' ? 'media/thumbs/rufus.webp' : null) };
    UI.open(offer); const withPic = picsOf(); UI.close();
    delete W.PLANE_THUMB;
    UI.open(offer); const without = picsOf(); UI.close();
    t(withPic === 1 && without === 0, 'a plane of yours on the offer wears PLANE_THUMB\'s one picture when it answers, today\'s tile without it (with ' + withPic + ', without ' + without + ')');
  }
  // Cancel: nothing touched
  UI.open();
  t(UI.isOpen() && cnt.hold === true, 'the chooser opens full-screen and holds the render loop');
  UI.close();
  t(!UI.isOpen() && cnt.hold === false && cnt.set === 0 && cnt.bake === 0, 'cancel leaves the stand untouched, the hold released');
  // EMPTY-STAND (the user 4 Nov: an empty garage opens the choice, "either existing or new"): the host's offer, handed over
  // on a press; nothing composed or built; the NEW button's chooser has none
  let brought = null, bought = 0;
  const offerOf = () => ({ offer: { title: 'The stand is empty', line: 'choose', rows: [{ name: 'Rufus', where: 'in the shed' }], bring: n => { brought = n; }, buy: () => { bought++; } } });
  const offerTiles = () => tilesIn(doc.body.children.find(c => c.id === 'npWrap').querySelector('.npBody')).filter(b => b.dataset.offer);
  UI.open();
  t(offerTiles().length === 0 && !doc.documentElement.classList._s.has('npOffer'), 'the NEW button\'s chooser carries no offer');
  UI.close();
  UI.open(offerOf());
  const oT = offerTiles();
  t(oT.length === 2 && /Rufus/.test(oT[0].innerHTML) && oT[0].dataset.offer === 'bring' && oT[1].dataset.offer === 'buy' && doc.documentElement.classList._s.has('npOffer'), 'the offer: one of yours and the Market, on the first screen');
  t(tilesIn(doc.body.children.find(c => c.id === 'npWrap').querySelector('.npBody')).some(b => /npLit/.test(b.className)), 'the offer keeps the new-aeroplane door beside it');
  oT[0].click();
  t(brought === 'Rufus' && !UI.isOpen() && cnt.hold === false && cnt.set === 0 && cnt.bake === 0 && !doc.documentElement.classList._s.has('npOffer'), 'a press on a plane of yours: the panel closed, the hold released, the host told; nothing built here');
  UI.open(offerOf()); offerTiles()[1].click();
  t(bought === 1 && !UI.isOpen(), 'Buy one: the panel closed, the host told');
  // ALL PLANES moved to the Fleet screen (FLEET, the user 13 Nov; GATE FLEET draws it): this chooser's old door forwards there,
  // and opens nothing of its own - no hold, no build
  {
    let fwd = null;
    W.FLEET_SCREEN = { open: o => { fwd = o; return true; } };
    const r = UI.open({ all: true });
    t(r === true && fwd && fwd.tab === 'all' && !UI.isOpen() && cnt.hold === false && cnt.set === 0 && cnt.bake === 0,
      'All planes: the old door forwards to the Fleet screen (tab all), the chooser stays shut, nothing held or built');
    delete W.FLEET_SCREEN;
    t(UI.open({ all: true }) === false && !UI.isOpen(), 'All planes: no Fleet screen, no door (nothing half-opened)');
    UI.open();
    t(UI._state().page === 'start', 'the NEW button still opens the chooser');
    UI.close();
    UI.LOG.generated = 0; cnt.view = null;
  }
  // the walk: start, then every step's first offered tile, row by row
  UI.open();
  const body = doc.body.children.find(c => c.id === 'npWrap') || doc.body.children[doc.body.children.length - 1];
  const bodyEl = body.querySelector('.npBody');
  const click = btn => btn.click();
  click(tilesIn(bodyEl).find(b => /npLit/.test(b.className)));
  let guard = 0;
  while (UI._state().page === 'step' && guard++ < 60) {
    const s = UI._state();
    const grids = bodyEl.children.filter(c => /npGrid/.test(c.className));
    for (const g of grids) {
      const tile = g.children.find(b => !b.disabled);
      if (tile) click(tile);
      if (UI._state().stepI !== s.stepI || UI._state().page !== 'step') break;
    }
    if (UI._state().page === 'step' && UI._state().stepI === s.stepI) UI._next();
  }
  t(UI._state().page === 'summary', 'every step answered by a tile, the summary reached (' + guard + ' screens)');
  t(cnt.bake === 0 && cnt.set === 0 && cnt.get === 0, 'nothing composed, built or loaded while choosing (bake ' + cnt.bake + ', load ' + cnt.set + ')');
  // back and forth keep the picks
  UI._back(); UI._next();
  t(UI._state().page === 'step' || UI._state().page === 'summary', 'back / next move between the screens');
  while (UI._state().page !== 'summary') UI._next();
  UI._next();                                 // generate
  UI._next();                                 // a second press while it works: ignored
  await new Promise(r => setTimeout(r, 30));
  for (let i = 0; i < 200 && UI.isOpen(); i++) await new Promise(r => setTimeout(r, 25));
  t(!UI.isOpen() && cnt.hold === false && cnt.view === 'shape', 'generate hands over: the chooser closed, the hold released, the editor on STRUCTURE');
  t(cnt.bake === 1 && cnt.set === 2 && UI.LOG.generated === 1 && UI.LOG.fit && UI.LOG.fit.passes === 1,
    'ONE generate: one bake, one load, + one load for the fit pass that moved a leg (and none for the pass that did not) - bake ' + cnt.bake + ', loads ' + cnt.set + (UI.LOG.fit ? ' fit ' + JSON.stringify(UI.LOG.fit) : ''));
  t(store.spec && store.spec.meta && store.spec.meta.newPlane && store.spec.meta.newPlane.class, 'the spec on the stand says what was chosen (meta.newPlane)');
  // WS-001 (the user's register, BLOCKER): a SECOND new plane after a generate - the panel opens with its buttons live (the spinner
  // disabled them all; the stub's 'button' sweep reaches the head and foot buttons as a page's does)
  UI.open();
  const ws1 = ['.npNext', '.npCancel'].filter(s => body.querySelector(s).disabled);
  t(UI.isOpen() && ws1.length === 0, 'WS-001: New plane again after a generate - start / next and cancel are live', ws1.length ? 'disabled: ' + ws1.join(', ') : undefined);
  UI._next();
  t(UI._state().page === 'step', 'WS-001: the second chooser moves forward (start -> the first step)');
  UI.close();
  D.designBake = realBake;
  global.document = prevDoc; W.requestAnimationFrame = prevRaf;
  return out;
}

// ---- 3 + 4 THE BUILDS -----------------------------------------------------------------------------------------------
// STANDING kinds: _newplane_lib.js standing() - reported, never hiding a new failure
const FIXED = [
  ['taildragger', { class: 'eab', gear: 'tail', engArch: 'nose', engType: 'flat', wing: 'low', planform: 'taper' }],
  ['tricycle', { class: 'n23', gear: 'trike', engArch: 'nose', engType: 'flat', wing: 'high', planform: 'hershey' }],
  ['floats', { class: 'ul1', gear: 'floats', engArch: 'nose', engType: 'inline', wing: 'high', planform: 'rect' }],
];
function fixtures() {
  const dir = path.join(T, 'fixtures', 'newplane');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort().map(f => {
    const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    return [f.replace(/\.json$/, '') + (j.why ? ' (' + j.why + ')' : ''), j.choices, j.joined !== false];
  });
}
function judgeFixed(name, ch) {
  const r = NL.judge(ch, {});
  const real = NL.realFails(r.fails, r.choices);
  const standing = r.fails.length - real.length;
  ok(!real.length, 'fixed ' + name + ': ' + JSON.stringify(r.m).slice(0, 220) + ' (' + (r.ms / 1000).toFixed(1) + ' s' +
     (standing ? ', ' + standing + ' standing' : '') + ')', real.join(' | '));
}
function preJoin(name, ch) {
  try {
    const b = NP.bake(ch);
    const def = C.buildGen(JSON.parse(JSON.stringify(b.spec)));
    const sh = C.genShakedown(def, { slim: true });
    const fin = [sh.empty, sh.staticMargin, sh.Vs].every(v => typeof v === 'number' && isFinite(v));
    ok(fin, 'random ' + name + ': composed and built (' + b.choices.class + ' ' + b.choices.engArch + ' ' + b.choices.engType + ' ' +
       b.choices.wing + ' ' + b.choices.gear + ', empty ' + Math.round(sh.empty) + ' kg)');
  } catch (e) { ok(false, 'random ' + name + ': composed and built', String(e && e.message || e).slice(0, 200)); }
}

// ---- 5 THE FIRST VISIT (WS-450, the user 21 Dec: "In a first visit, I'd want the cub latest version to be loaded, not the new
// plane menu"). The two blocks are lifted from the source and run together on stubs; the plane list is a stub too
// mutate (the selftest): (garage block, door) -> [garage block, door] doctored, to prove a row bites; pick: the one row it runs
// then ('slow': the 15 s start, 'door': no Cub in the list)
async function firstVisitCheck(mutate, pick) {
  const out = [], t = (c, m, x) => out.push([!!c, m, x]);
  const gs = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'garage.js'), 'utf8'), df = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'design_flow.js'), 'utf8');
  const head = "if (typeof window !== 'undefined' && !lsGet(WIP)) {", i = gs.indexOf(head), j = i < 0 ? -1 : gs.indexOf('\n  }\n', i);
  const fn = (df.match(/function maybeAutoOpen\(\) \{[\s\S]*?\n\}/) || [''])[0];
  if (i < 0 || j < 0 || !fn) { t(false, 'the first-visit blocks are in garage.js and design_flow.js', 'garage ' + i + '/' + j + ', door ' + !!fn); return out; }
  let garageBlock = gs.slice(i, j + 4), door = fn;
  if (mutate) [garageBlock, door] = mutate(garageBlock, door);
  // the page's boot, played on the stubs (WS-618, 25 Dec): at its 'building your aeroplane' it asks garage.js's GARAGE_BOOT_SEED
  // when there is one (and waits for it), then builds ONE aeroplane - the stand's spec as it then is - and the boot is over (BOOT
  // gone). A Cub that came through the list's door (openListed) is a second build: the HP's first visit, profiled, built the
  // page's default and then loaded the Cub over it in one 9.9 s task. builds = the boot's own + every list-door load
  // opts: { busy: ms the boot holds the thread at its start, file: false (the Cub's file refused - offline), noBoot: true (a page
  //   without the boot's steps), saved: true (a returning player's working build), bootAt: ms before the boot reaches the step,
  //   empty: true (the stand empty - body.gEmpty, WS-834), up: true (a chooser already open - the empty stand's own) }
  const visit = async (search, webdriver, rows, wait, opts) => {
    const o = opts || {}, opened = [], adopted = [], births = [];
    const win = { location: { search }, navigator: { webdriver, userAgent: 'Chrome' }, localStorage: { getItem: k => (o.saved && k === 'flydiy.wip' ? '{}' : null) },
      BOOT: o.noBoot ? undefined : { set: 'garage', state: 'loading' }, FLYDIY_READY: Promise.resolve(), FLYDIY_MODE: 'sandbox',
      document: { body: { classList: { contains: k => !!o.empty && k === 'gEmpty' } } }, NEW_PLANE: { isOpen: () => !!o.up } };
    const hop = v => new Promise(res => setTimeout(() => setTimeout(() => setTimeout(() => res(v), 0), 0), o.busy ? 100 : 0));   // (a fetch: its answer, then its body)
    const lists = () => (rows ? hop(rows) : new Promise(() => {}));
    const fetchListed = p => (o.file === false ? hop(null).then(() => { throw new Error('offline'); }) : hop({ spec: { cage: { n: p.n } } }));
    new Function('window', 'lsGet', 'WIP', 'planeLists', 'openListed', 'fetchListed', 'adoptListed', garageBlock)(
      win, k => win.localStorage.getItem(k), 'flydiy.wip', lists, r => opened.push(r), fetchListed, (r, g) => adopted.push([r, g]));
    const isRig = () => { if (/[?&]newplane=1(&|$)/.test(search)) return false; return !!webdriver; };
    new Function('window', 'isRig', 'openBirth', door + '\nmaybeAutoOpen();')(win, isRig, () => births.push(1));
    if (o.busy) setTimeout(() => { const t = Date.now(); while (Date.now() - t < o.busy) {} }, 1);   // the boot holding the thread
    let builds = 0;
    if (!o.noBoot) setTimeout(async () => {
      if (typeof win.GARAGE_BOOT_SEED === 'function') { try { await win.GARAGE_BOOT_SEED(); } catch (e) {} }
      builds++; win.BOOT.state = 'gone';
    }, o.bootAt == null ? 30 : o.bootAt);
    await new Promise(r => setTimeout(r, wait || 900));
    const stood = adopted.map(a => a[0]).concat(opened);
    builds += opened.length;
    return { cub: stood.length === 1 && stood[0].n === 1 && !!win.GARAGE_FIRST_CUB && win.GARAGE_FIRST_CUB.n === 1, chooser: births.length,
      builds, adopted: adopted.length, opened: opened.length };
  };
  const LIST = [{ n: 1, file: 'builds/cub.json' }, { n: 2, file: 'builds/jodel.json' }];
  // WS-834 (the user, 29 Dec 01:27: "it loads the Cub and then asks which plane to load; show the Cub directly"; the iPhone 16e's
  // garage was ready after 14 s): A SLOW START - the boot holds the thread 15 s, the list answering meanwhile - stands the Cub, no
  // list over it. The selftest's mutant (the 8 s counted on the wall clock) must turn this row red
  const slowRow = async () => { const w = await visit('', false, LIST, 16500, { busy: 15000 });
    t(w.cub && w.chooser === 0 && w.builds === 1, 'a slow start (the thread held 15 s, the list answering meanwhile) stands the Cub, no chooser over it (WS-834)', JSON.stringify(w)); };
  if (pick === 'slow') { await slowRow(); return out; }
  if (pick === 'door') { const c0 = await visit('?newplane=1', true, [{ n: 2, file: 'builds/jodel.json' }]);
    t(!c0.cub && c0.chooser === 0, 'no Cub in the list: the default aeroplane stands, no chooser over it (WS-834)', JSON.stringify(c0)); return out; }
  const a = await visit('', false, LIST), b = await visit('?newplane=1', true, LIST), c = await visit('?newplane=1', true, [{ n: 2, file: 'builds/jodel.json' }]);
  t(a.cub && a.chooser === 0, 'a first visit (no build saved) stands the plane list\'s Cub, the chooser closed (WS-450)', JSON.stringify(a));
  t(b.cub && b.chooser === 0, 'a rig\'s first visit with ?newplane=1: the Cub, the chooser closed (WS-450)', JSON.stringify(b));
  // WS-834: THE CHOOSER OPENS BY ITSELF ONLY OVER AN EMPTY STAND - with no Cub coming, the page's default aeroplane stands, and no
  // list comes up over it (New Aeroplane stays one click); the empty stand gets it, unless its own choice is open already
  t(!c.cub && c.chooser === 0, 'no Cub in the list: the default aeroplane stands, no chooser over it (WS-834)', JSON.stringify(c));
  const ce = await visit('?newplane=1', true, [{ n: 2, file: 'builds/jodel.json' }], 900, { empty: true }), cu = await visit('?newplane=1', true, [{ n: 2, file: 'builds/jodel.json' }], 900, { empty: true, up: true });
  t(!ce.cub && ce.chooser === 1 && cu.chooser === 0, 'no Cub and the stand EMPTY: the chooser opens - once, not over the empty stand\'s own choice (WS-834)', JSON.stringify({ empty: ce, emptyChoiceOpen: cu }));
  const d = await visit('', false, null, 8900);   // (Assist, 21 Dec: a plane list that never answers must not leave the stand with neither)
  t(!d.cub && d.chooser === 0 && d.builds === 1, 'a plane list that never answers: after 8 s the default aeroplane stands, no Cub, no chooser over it (WS-834)', JSON.stringify(d));
  await slowRow();
  // WS-450b (25 Dec, GATE BETA 'opened null' on a slow boot): the list answers at 100 ms, but the boot holds the thread 8.5 s, so a
  // wall-clock 8 s would be due before the answer's body is read - the Cub must still stand (the count is only of a page that can answer)
  const e = await visit('', false, LIST, 9800, { busy: 8500 });
  t(e.cub && e.chooser === 0, 'a slow boot (the thread held 8.5 s, the list answering meanwhile) still stands the Cub, the chooser closed (WS-450b)', JSON.stringify(e));
  // WS-618 (25 Dec, the HP's first visit profiled): THE CUB IS THE FIRST BUILD - the boot stands it, the list's door never loads it over
  // the page's default; on a returning visit, the boot, the slow list and the list that comes before the boot reaches its step alike
  t(a.cub && a.builds === 1 && a.opened === 0, 'a first visit builds ONE aeroplane: the boot stands the listed Cub, nothing is loaded over it (WS-618)', JSON.stringify(a));
  t(e.builds === 1 && b.builds === 1, '...on a slow boot and on a ?newplane=1 rig too (WS-618)', JSON.stringify({ slow: e, rig: b }));
  const f = await visit('', false, LIST, 900, { bootAt: 400 });   // (a fast page: the Cub's file in before the boot reaches its step)
  t(f.cub && f.builds === 1, '...and when the Cub is in before the boot reaches its step: held for the boot, not loaded at once (WS-618)', JSON.stringify(f));
  const g = await visit('', false, LIST, 900, { file: false });
  t(!g.cub && g.chooser === 0 && g.builds === 1, 'the Cub\'s file refused (offline): the boot builds its default, nothing loaded, no chooser over it (WS-618, WS-834)', JSON.stringify(g));
  const h = await visit('', false, LIST, 900, { noBoot: true });
  t(h.cub && h.opened === 1, 'a page without the boot\'s steps: the Cub through the list\'s door, as before (WS-618)', JSON.stringify(h));
  const s = await visit('', false, LIST, 900, { saved: true });
  t(!s.cub && s.chooser === 0 && s.builds === 1, 'a returning player (a working build saved): no Cub asked for, the saved build is the one built, no chooser (WS-618)', JSON.stringify(s));
  return out;
}

(async () => {
  if (SELFTEST) {
    // each doctored rule must go red, or its check is inert
    const doctor = (label, patch) => {
      const np = Object.assign({}, NP, patch);
      const r = ruleUnits(np);
      ok(r.some(x => !x[0]), 'selftest: ' + label + ' goes red');
    };
    doctor('a pusher allowed on a lofted body', { why: (c, r, v) => (r === 'booms' && v === 'lofted') ? null : NP.why(c, r, v) });
    doctor('the aero nose with four rings', { compose: ch => { const c = NP.compose(ch); if (c.over.cage.cowlLoops) c.over.cage.cowlLoops = 4; return c; } });
    doctor('a turbine without a cowl preset', { cowlPresetFor: ch => ch.engType === 'turbine' ? 'none' : NP.cowlPresetFor(ch) });
    doctor('an archetype unreachable', { fromArchetype: a => Object.assign(NP.fromArchetype(a), a.key === 'caravan' ? { booms: 'lofted', engArch: 'pusher' } : {}) });
    // WS-834: the first visit's two rules, each doctored in the source as it stands, must turn its row red
    const doctorVisit = async (label, from, to, pick) => {
      let hit = false; const sub = s => { const k = s.indexOf(from); if (k < 0) return s; hit = true; return s.slice(0, k) + to + s.slice(k + from.length); };
      const r = await firstVisitCheck((gb, door) => [sub(gb), sub(door)], pick);
      ok(hit && r.some(x => !x[0]), 'selftest: ' + label + ' goes red', hit ? JSON.stringify(r.map(x => x[0])) : 'the text to doctor is not in the source: ' + from);
    };
    await doctorVisit('the 8 s counted on the wall clock (WS-450b / WS-834: a slow start)', 'free += Math.min(now - last, 500);', 'free += now - last;', 'slow');
    await doctorVisit('the chooser over a standing aeroplane (WS-834: no empty-stand rule)', '&& standEmpty() && !chooserUp()', '', 'door');
    console.log('GATE NEWPLANE SELFTEST: ' + (fails ? 'FAIL' : 'PASS'));
    process.exitCode = fails ? 1 : 0;
    return;
  }
  if (!BUILDS) {
    console.log('1 RULE UNITS');
    for (const [c, m, x] of ruleUnits(NP)) ok(c, m, x);
    console.log('2 THE FLOW (src/viewer/new_plane.js over a DOM stub)');
    for (const [c, m, x] of await flowCheck(NP)) ok(c, m, x);
    console.log('5 THE FIRST VISIT (WS-450: the Cub, not the chooser)');
    for (const [c, m, x] of await firstVisitCheck()) ok(c, m, x);
  }
  if (BUILDS) {
    console.log('3 FIXED BUILDS (the chooser\'s path, joined) - one per gear kind + the saved failure fixtures');
    for (const [n, ch] of FIXED) judgeFixed(n, ch);
    for (const [n, ch, joined] of fixtures()) { if (joined) judgeFixed(n, ch); else preJoin(n, ch); }
  } else {
    // (the LSA tricycle, validation A's nose-high one: two seats, so its fit needs no loading corners - the 4-seat
    // tricycle and its corners are NEWPLANE-BUILDS', where the minute does not bind)
    console.log('3 ONE JOINED BUILD (a tricycle: the user\'s "tricycles that make sense"; the rest: --builds, full tier)');
    judgeFixed('tricycle, LSA', { class: 'lsa', gear: 'trike', engArch: 'nose', engType: 'flat', wing: 'low', planform: 'taper' });
  }
  const seed = +(process.env.NEWPLANE_SEED || ((Date.now() / 86400000) | 0));
  console.log('4 SEEDED RANDOM BUILDS (pre-join) - seed ' + seed + ' (NEWPLANE_SEED=' + seed + ' replays it)');
  for (let i = 0; i < 5; i++) preJoin(seed + '#' + i, NP.randomChoices(seed * 31 + i));
  const s = ((Date.now() - T0) / 1000).toFixed(1);
  console.log('  ' + nOk + ' ok, ' + fails + ' failed, ' + s + ' s');
  console.log('GATE NEWPLANE' + (BUILDS ? '-BUILDS' : '') + ': ' + (fails ? 'FAIL' : 'PASS'));
  process.exitCode = fails ? 1 : 0;
})().catch(e => { console.log(String(e && e.stack || e)); console.log('GATE NEWPLANE: FAIL'); process.exitCode = 1; });
