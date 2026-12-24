#!/usr/bin/env node
// GATE ENGN (ENGUNITS E3, plans/ENGUNITS-E3-PLAN.md) - THE COCKPIT, THE KEYS AND THE SOUND FOR ANY NUMBER OF ENGINES.
//
// Four things stopped at four engines or read the mount: the cockpit's levers (a table on engMount, the tandem's two on one
// lever), the lever bindings, the engine voices, the engine dials (engine 1's only). Now the count is the unit list's
// (_cage_parts.js) or the spec's engines. UP TO FOUR ENGINES NOTHING MOVES but the tandem's second lever (A0, 15 Dec); ABOVE
// FOUR: one lever a side, the keys of engines 1 and 2 on the sides, four voices on the nearest four, a selector for the dials.
//
//   node tools/_engn_check.js [--verbose] [--no-draw] [--base=<git ref>]   -> "GATE ENGN: PASS|FAIL"
//
//   1 THE LINKAGE: 1 to 4 engines = the base's numbers to the bit; above four thrL / thrR are their side's mean; a side with
//     no engine = no side levers
//   2 THE INPUT: a twin's second lever by its key with the engines menu never opened (the levers' record was only made
//     there); above four a side's key moves that side, the centre engine stays the main throttle's; the names follow
//   3 THE SOUND: 1 to 4 engines = the base's parameter block to the bit; above four the four slots are the nearest four, each
//     with its own engine's numbers, and two equal engines never trade places
//   4 THE COCKPIT, DRAWN (the crew and panel layers in node): the mounts of 1 to 4 engines = the base's drawing to the bit, the
//     tandem alone excepted (its second lever); 5 to 20 engines (an injected list): two levers on thrL / thrR and a selector
//     of as many positions; all on the centreline: one lever
//   5 THE DIALS: the selector's engine is read; up to four engines engine 1 is, whatever the selector says
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), vm = require('vm'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const T = __dirname, ROOT = path.join(T, '..'), REPO = path.join(ROOT, '..');
const VERBOSE = process.argv.includes('--verbose');
const BASE = (process.argv.find(a => a.startsWith('--base=')) || '--base=c1d0e0def').slice(7);   // (master before E0 and E3)
const DRAWN = ['_cage_crew.js', '_panel_gen.js', '_cage_panel.js'];
const PYL = { engPylonH: 0.6 };
// (the list's own rows, an entry an engine - _cage_parts.js; here the cockpit alone is asked)
const ENGS = L => { const o = { engFree: 2 }; L.forEach((e, i) => Object.keys(e).forEach(k => { o['eu' + (i + 1) + '_' + k] = e[k]; })); return o; };
const WING = 4, NOSE = 0, pairs = L => L.flatMap(at => [{ kind: WING, engNacAt: at }, { kind: WING, pair: 1 }]);
const MANY = { five: ENGS([{ kind: NOSE }].concat(pairs([0.3, 0.6]))), eight: ENGS(pairs([0.3, 0.4, 0.6, 0.7])),
  twenty: ENGS(pairs([0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65])), centre: ENGS(Array.from({ length: 6 }, () => ({ kind: NOSE }))) };
// --worker: the cockpit drawn for each case on stdin ({ spec, cases: [{ name, over }] }), with the layers FLYDIY_LAYER_OVERRIDE names.
// The spec is the parent's, loaded once through the game's own door (_load_build.js, GATE JOINPARITY 5): both sides draw the
// same aeroplane, and the base's layers never touch the load
if (process.argv.includes('--worker')) {
  const SH = require(path.join(T, '_scene_headless.js')), log = console.log; console.log = console.warn = () => {};
  const out = [];
  SH.context({ whole: true });
  const { spec, cases } = JSON.parse(fs.readFileSync(0, 'utf8'));
  for (const c of cases) {
    let r; try { r = SH.sceneBuild(spec, { ms: true, garage: spec, over: c.over }); } catch (e) { out.push({ name: c.name, err: String(e && e.stack || e).slice(0, 400) }); continue; }
    const W = r.W, pick = m => ({ name: m.name, drive: m.drive, law: m.law || null, k: m.k, pivot: (m.pivot || []).map(x => +(+x).toFixed(6)) });
    const crew = ((W.CAGE_CREW && W.CAGE_CREW.moving) || []).map(pick), panel = ((W.CAGE_PANEL && W.CAGE_PANEL.moving) || []).map(pick);
    const h = crypto.createHash('sha1'); let meshes = 0;
    r.scene.traverse(o => { if (!/^ed(Ctl|Gauge|Switch|Panel)/.test(o.name || '')) return;
      o.traverse(q => { const a = q.geometry && q.geometry.attributes && q.geometry.attributes.position; if (!a) return; meshes++; h.update(Buffer.from(a.array.buffer, a.array.byteOffset, a.array.byteLength)); h.update(q.matrixWorld.elements.map(x => x.toFixed(6)).join(',')); }); });
    out.push({ name: c.name, crew, panel, meshes, hash: h.digest('hex'), errors: r.errors.length });
  }
  log('\u0001' + JSON.stringify(out)); process.exit(0);
}
let fails = 0;
const check = (ok, line, why) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + line + (!ok && why ? '  <- ' + why : '')); return ok; };
const now = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const base = f => execFileSync('git', ['show', BASE + ':flyDiy/' + f], { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 26 });
const lev = (on, thr) => ({ on, thr });
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const sidesOf = n => Array.from({ length: n }, (_, i) => ({ side: i % 2 ? 1 : -1 }));   // (as the frame holds a pair: the right one first, z < 0; +z is port)

// ---- 1 the linkage ----------------------------------------------------------------------------------------------
{
  const load = src => { const i = src.indexOf('function engNumbers'), j = src.indexOf('function makeLinkage'), a = i >= 0 ? i : j, b = src.indexOf("if (typeof module", j);
    return new Function(src.slice(a, b) + '\nreturn { makeLinkage, engSideLevers: typeof engSideLevers === "function" ? engSideLevers : null, engNumbers: typeof engNumbers === "function" ? engNumbers : null, engOrder: typeof engOrder === "function" ? engOrder : null };')(); };
  const N = load(now('src/core/50_model_codec.js')), B = load(base('src/core/50_model_codec.js'));
  let bad = null; const OPTKEYS = new Set(['wrDown', 'twFree', 'dump', 'gearEmg']);
  for (let n = 1; n <= 4; n++) { const a = N.makeLinkage(0.12, sidesOf(n)), b = B.makeLinkage(0.12);
    for (let k = 0; k < 400 && !bad; k++) { const c = { thr: rnd(), de: rnd(), da: rnd(), dr: rnd(), flap: rnd(), brake: rnd(), trim: rnd(), fuel: 3, airbrake: rnd(), eng: k % 5 ? Array.from({ length: n }, () => lev(rnd() > 0.2 ? 1 : 0, rnd())) : null };
      const f = k % 50 ? 'step' : 'snap', x = a[f](c, 1 / 60), y = b[f](c, 1 / 60);
      // WS-496 (cockpit options, A0 23 Dec): the option handles (water rudders, tailwheel lock, dump valve, gear emergency) are NEW
      // keys of the linkage, read off their own ctl fields; an aeroplane without those fields reads 0. So: the base's keys to the
      // bit, and each new key 0 here (c has none of those fields) - no drive more or less, nothing loosened
      const xb = {}; for (const kk of Object.keys(y)) xb[kk] = x[kk]; const extra = Object.keys(x).filter(kk => !(kk in y));
      if (JSON.stringify(xb) !== JSON.stringify(y) || extra.some(kk => x[kk] !== 0 && !(x[kk] && typeof x[kk] === 'object' && Object.values(x[kk]).every(v => v === 0))) || extra.some(kk => !OPTKEYS.has(kk))) bad = n + ' engines, step ' + k + (extra.length ? ' (new keys ' + extra.join() + ')' : ''); } }
  check(!bad, '1 the linkage: 1 to 4 engines, 400 random steps each = the base to the bit, no drive more or less', bad);
  const E = [{ side: 0 }, { side: -1 }, { side: 1 }, { side: -1 }, { side: 1 }], s = N.makeLinkage(0.12, E).snap({ thr: 0.8, eng: [lev(1, 1), lev(1, 0.5), lev(1, 1), lev(1, 0.25), lev(0, 1)] });
  check(Math.abs(s.thrR - 0.8 * 0.375) < 1e-9 && Math.abs(s.thrL - 0.4) < 1e-9 && s.thr === 0.8, '1 five engines: thrL / thrR are the throttle times their side\'s mean lever, a cut engine 0', JSON.stringify(s));
  const s0 = N.makeLinkage(0.12, sidesOf(8)).snap({ thr: 0.6 });
  check(Math.abs(s0.thrL - 0.6) < 1e-9 && Math.abs(s0.thrR - 0.6) < 1e-9, '1 eight engines, no lever touched: both sides on the main throttle');
  check(N.engSideLevers(sidesOf(4)) === null && N.engSideLevers(Array(6).fill({ side: 0 })) === null && N.engSideLevers(Array(6).fill({ side: 1 })) === null && N.engSideLevers(null) === null && N.engSideLevers(sidesOf(20)).length === 20,
    '1 side levers: none up to four engines, none when a side has no engine, twenty engines have them');
  check([[2, '1,0'], [1, '0'], [4, '1,0,3,2']].every(([n, w]) => N.engNumbers(sidesOf(n)).join() === w) && N.engNumbers([{ side: 0 }].concat(sidesOf(2))).join() === '0,2,1' && N.engNumbers([{ side: 0 }, { side: 0 }]).join() === '0,1' && N.engNumbers(null, 3).join() === '0,1,2',
    '1 engines are counted from the left: a pair\'s left one first, the others as they stand');
  { const W = sidesOf(2), nose = no => ({ side: 0, no }), L = [[[nose(2)].concat(W), '2,1,0', '2,1,0'], [[nose(2)].concat(sidesOf(4)), '2,1,0,4,3', '2,1,0,4,3'], [[nose(1), { side: 0 }].concat(W), '1,0,3,2', '1,0,3,2'], [[nose(4)].concat(sidesOf(4)), '4,1,0,3,2', '2,1,4,3,0']];
    const bad = L.filter(([e, n, o]) => N.engNumbers(e).join() !== n || N.engOrder(e).join() !== o || N.engOrder(e).some((i, k) => N.engNumbers(e)[i] !== k)).map(([e]) => N.engNumbers(e).join() + ' / ' + N.engOrder(e).join());
    check(!bad.length, '1 a nose engine added after others keeps the number the garage calls it by, and the order is the numbers turned round', bad.join(' | ')); }
  N.sides = N.engSideLevers; module.exports.N = N;
}

// ---- 2 the input ------------------------------------------------------------------------------------------------
{
  const N = module.exports.N, API = src => { const m = { exports: {} }; new Function('module', 'window', src)(m, undefined); return m.exports; };
  const hand = (src, engines, keys, secs) => { const A = API(src), I = A.make({}), c = { thr: 0.7, de: 0, da: 0, dr: 0, flap: 0, brake: 0, eng: null };
    const num = N.engNumbers(engines); I.aircraft({ nEngines: engines.length, engNum: num, engSides: N.sides(engines) }); I.seed(c); I.update(1 / 60); I.write(c);
    const page = () => { if (I.engTouched && engines.length > 1 && I.engTouched() && !Array.isArray(c.eng)) c.eng = engines.map(() => lev(1, 1)); };
    for (const k of keys) I.press(k, true);
    for (let i = 0; i < secs * 60; i++) { I.update(1 / 60); page(); I.write(c); }
    for (const k of keys) I.press(k, false);
    return { c, I }; };
  const src = now('src/viewer/input.js');
  const two = hand(src, sidesOf(2), ['Digit3'], 0.5), old = hand(base('src/viewer/input.js'), sidesOf(2), ['Digit3'], 0.5);
  check(Array.isArray(two.c.eng) && two.c.eng.length === 2 && two.c.eng[0].thr < 0.95 && two.c.eng[1].thr === 1, '2 a twin, the engines menu never opened: the key of engine 2 moves the RIGHT engine\'s lever alone (the frame\'s first)', JSON.stringify(two.c.eng));
  check(old.c.eng === null, '2 ...and the base\'s did nothing there (the fault this row holds)', JSON.stringify(old.c.eng));
  const idle = hand(src, sidesOf(2), [], 0.5); check(idle.c.eng === null, '2 no lever touched: no record made (the main throttle\'s, as before)');
  const one = hand(src, sidesOf(1), ['Digit1'], 0.5); check(one.c.eng === null, '2 a single engine: no record made');
  const E7 = [{ side: 0 }].concat(sidesOf(6)), L = hand(src, E7, ['Digit1'], 0.5).c.eng, R = hand(src, E7, ['Digit3'], 0.5).c.eng;
  check(L && L.every((e, i) => (E7[i].side > 0 ? e.thr < 0.95 : e.thr === 1)), '2 seven engines: engine 1\'s key moves the left side, the right and the centre engine stay', JSON.stringify(L));
  check(R && R.every((e, i) => (E7[i].side < 0 ? e.thr < 0.95 : e.thr === 1)), '2 ...engine 2\'s key the right side', JSON.stringify(R));
  const I = two.I, name = id => I.ACTIONS.find(a => a.id === id).label, was = name('eng1');
  I.aircraft({ nEngines: 8, engSides: N.sides(sidesOf(8)) }); const many = name('eng1') + ' | ' + name('eng2'), by = [0, 1, 7].map(I.engLeverOf).join();
  const free = (() => { const c = { thr: 1, eng: sidesOf(8).map(() => lev(1, 1)) }; I.seed(c); I.press('Digit1', true); for (let k = 0; k < 20; k++) { I.update(1 / 60); I.write(c); } I.press('Digit1', false);
    const id = I.engLeverOf(1); I.engRelease(id); c.eng[1].thr = 0.9; for (let k = 0; k < 20; k++) { I.update(1 / 60); I.write(c); } return c.eng[1].thr === 0.9 && c.eng[3].thr < 0.95; })();
  check(free, '2 one engine of a side moved by itself: it stays where it was put, the side\'s lever lets go');
  I.aircraft({ nEngines: 2, engSides: null });
  check(/left/.test(many) && /right/.test(many) && name('eng1') === was && by === 'eng2,eng1,eng1' && [0, 3, 4].map(I.engLeverOf).join() === 'eng1,eng4,', '2 the controls panel names the sides on an eight, and engine 1 again on a twin', many + ' / ' + name('eng1'));
}

// ---- 3 the sound ------------------------------------------------------------------------------------------------
{
  const load = src => vm.runInNewContext(src + '\n;AUDIO_PARAMS', { console, module: undefined, Float32Array, Float64Array, Int32Array, Math });
  const N = load(now('src/viewer/audio/audio_params.js')), B = load(base('src/viewer/audio/audio_params.js'));
  const mk = n => { const p = new Float64Array(3 * n); for (let i = 0; i < n; i++) { p[3 * i] = 0; p[3 * i + 1] = 2; p[3 * i + 2] = (i % 2 ? 1 : -1) * (2 + 3 * (i >> 1)); }
    return { def: { params: { nEngines: n, prop: { D: 1.9 } }, spec: { engines: Array.from({ length: n }, () => ({})) }, refs: { engine: Array.from({ length: n }, (_, i) => i), engineOf: Array.from({ length: n }, (_, i) => i) } },
      sim: { p, ctl: { thr: 0.6, eng: Array.from({ length: n }, (_, i) => lev(1, 1 - i / 40)) }, eng: Array.from({ length: n }, () => ({ running: true, key: 'both', crank: 0 })),
        out: { V: 30, rpm: Array.from({ length: n }, (_, i) => 1000 + 10 * i), rpmEng: Array.from({ length: n }, (_, i) => 2000 + 10 * i), thrustPer: Array.from({ length: n }, (_, i) => 100 + i) } } }; };
  let bad = null;
  for (let n = 1; n <= 4; n++) { const A = N.audioParamsBlock(), O = B.audioParamsBlock(), q = mk(n);
    for (let k = 0; k < 120 && !bad; k++) { q.sim.ctl.thr = rnd(); q.sim.out.rpm[n - 1] = 900 + 800 * rnd(); const cam = { mode: k % 2 ? 'cockpit' : 'chase', p: Float64Array.of(20 * rnd(), 3, 60 * rnd() - 30) };
      N.audioParams(q.sim, cam, q.def, A, null, 1 / 30); B.audioParams(q.sim, cam, q.def, O, null, 1 / 30);
      if (A.block.length !== O.block.length || A.block.some((v, i) => !Object.is(v, O.block[i]))) bad = n + ' engines, frame ' + k; } }
  check(!bad, '3 the sound: 1 to 4 engines, the parameter block = the base\'s to the bit, the eye moving', bad);
  const q = mk(8), P = N.audioParamsBlock(), cam = { mode: 'chase', p: Float64Array.of(0, 2, 40) }, run = (z, n) => { cam.p[2] = z; for (let k = 0; k < n; k++) N.audioParams(q.sim, cam, q.def, P, null, 1 / 30); return [...P.slot].sort((a, b) => a - b).join(); };
  const right = run(40, 1), same = [0, 1, 2, 3].every(i => P.rpm[i] === 1000 + 10 * P.slot[i] && Math.abs(P.thr[i] - 0.6 * (1 - P.slot[i] / 40)) < 1e-6 && P.thrustPer[i] === 100 + P.slot[i]);
  check(right === '1,3,5,7' && same, '3 eight engines, heard from the right: the four slots are the right wing\'s four, each with its own engine\'s numbers', right);
  const left = run(-14, 60); check(left === '0,2,4,6', '3 ...the eye crossing to 3 m off the left tip, they move over within two seconds', left);
  const far = run(40, 60); check(far === '0,3,5,7', '3 ...then 40 m off the right: an engine only a tenth nearer takes no slot (engine 0 at 42 m keeps its own against engine 1 at 38 m)', far);
  const s0 = [...P.slot].join(); let moves = 0; for (let k = 0; k < 600; k++) { cam.p[2] = 0.02 * Math.sin(k); const b = [...P.slot].join(); N.audioParams(q.sim, cam, q.def, P, null, 1 / 30); if (k > 120 && [...P.slot].join() !== b) moves++; }
  check(moves === 0, '3 ...the eye on the centreline, trembling: two equal engines never trade places', s0 + ' -> ' + [...P.slot].join() + ', ' + moves + ' moves');
  N.audioResolve(mk(2).def, P); check([...P.slot].join() === '0,1,2,3', '3 a new aeroplane: every slot its own engine again');
}

// ---- 4 the cockpit, drawn ---------------------------------------------------------------------------------------
if (!process.argv.includes('--no-draw')) {
  const FEW = [['nose', { engMount: 0 }], ['back', { engMount: 1 }], ['pylon', Object.assign({ engMount: 2 }, PYL)], ['twin', { engMount: 3 }], ['push-pull', { engMount: 4 }], ['three', { engMount: 5 }], ['four', { engMount: 6 }],
    ['fin', { engMount: 8 }], ['tandem', Object.assign({ engMount: 7 }, PYL)], ['no engine', { engOn: 0 }], ['twin, rods', { engMount: 3, ctlThr: 1 }], ['four, quadrant', { engMount: 6, ctlThr: 2 }], ['three, quadrant', { engMount: 5, ctlThr: 2 }]].map(([name, over]) => ({ name, over }));
  const LOTS = Object.keys(MANY).flatMap(k => [0, 1, 2].map(t => ({ name: k + ' ctlThr ' + t, over: Object.assign({ engOn: 1, engMount: 3, ctlThr: t }, MANY[k]) })));
  const spec = require('./_load_build.js').loadValidated('metal').spec;
  const work = (cases, ov) => { const env = Object.assign({}, process.env); if (ov) env.FLYDIY_LAYER_OVERRIDE = ov; else delete env.FLYDIY_LAYER_OVERRIDE;
    const o = execFileSync(process.execPath, [__filename, '--worker'], { input: JSON.stringify({ spec, cases }), env, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'inherit'] }); return JSON.parse(o.slice(o.lastIndexOf('\u0001') + 1)); };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'engn-'));
  try {
    for (const f of DRAWN) fs.writeFileSync(path.join(dir, f), base('tools/' + f));
    const A = work(FEW.concat(LOTS)), B = work(FEW, dir), by = n => A.find(r => r.name === n);
    const levers = r => (r.crew || []).filter(m => /^edCtl_throttle/.test(m.name)).map(m => m.drive).join();
    if (VERBOSE) for (const r of A) console.log('     ' + r.name + ': levers ' + levers(r) + ', meshes ' + r.meshes + ', selector ' + ((r.panel || []).filter(m => m.law === 'engSel').map(m => m.k.toFixed(3)).join() || 'none') + (r.err ? ' ERR ' + r.err : ''));
    check(A.every(r => !r.err && r.crew.length && r.panel.length && r.meshes > 20), '4 the cockpit is drawn in every case (crew and panel parts found)', A.filter(r => r.err || !(r.crew || []).length || !(r.panel || []).length).map(r => r.name + ': ' + (r.err || 'no part')).slice(0, 2).join(' | '));
    const still = r => JSON.stringify([r.crew.map(m => /^edCtl_throttle/.test(m.name) ? Object.assign({}, m, { drive: 'thr' }) : m), r.panel, r.hash, r.meshes]);   // (which engine a lever moves is the next row's)
    const moved = B.filter(b => b.name !== 'tandem').filter(b => still(by(b.name)) !== still(b)).map(b => b.name);
    check(!moved.length, '4 one to four engines: the levers, the panel and their every vertex = the base\'s (' + (FEW.length - 1) + ' layouts)', moved.join(', '));
    check(levers(by('tandem')).split(',').sort().join() === 'thr0,thr1' && levers(B.find(b => b.name === 'tandem')) === 'thr', '4 the tandem: two engines, two levers (one on the base)', levers(by('tandem')) + ' / ' + levers(B.find(b => b.name === 'tandem')));
    // (the order on the cockpit, left to right, by where each lever stands; a pair is held right engine first)
    const LR = r => (r.crew || []).filter(m => /^edCtl_throttle/.test(m.name)).sort((a, b) => b.pivot[0] - a.pivot[0]).map(m => m.drive).join(), want = { twin: 'thr1,thr0', 'twin, rods': 'thr1,thr0', 'push-pull': 'thr0,thr1', three: 'thr2,thr0,thr1', 'three, quadrant': 'thr2,thr0,thr1', four: 'thr3,thr1,thr0,thr2', 'four, quadrant': 'thr3,thr1,thr0,thr2' };
    check(Object.keys(want).every(k => LR(by(k)) === want[k]), '4 the levers stand as the engines do, from the left', Object.keys(want).map(k => k + ' ' + LR(by(k))).join(' | '));
    for (const [k, n] of [['five', 5], ['eight', 8], ['twenty', 20], ['centre', 6]]) {
      const want = k === 'centre' ? 'thr' : 'thrL,thrR', rs = [0, 1, 2].map(t => by(k + ' ctlThr ' + t)), sel = rs.map(r => r.panel.filter(m => m.law === 'engSel'));
      check(rs.every(r => LR(r) === want), '4 ' + k + (k === 'centre' ? ' (six, none off the centreline): one lever, the main throttle\'s' : ' engines: one lever a side') + ', on the wall, the dash and the console', rs.map(levers).join(' | '));
      check(sel.every(s => s.length === 1 && Math.round(1.5 * Math.PI / s[0].k) + 1 === n), '4 ' + k + ': the engine selector has ' + n + ' positions', sel.map(s => s.length + ':' + (s[0] && s[0].k)).join());
    }
    check(FEW.every(c => !by(c.name).panel.some(m => m.law === 'engSel')), '4 no selector up to four engines');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

// ---- 5 the dials ------------------------------------------------------------------------------------------------
{
  const src = now('src/viewer/cockpit.js'), m = src.match(/const kE = [^\n]+\n\s*raw\.rpmEng = [^\n]+/);
  const read = (n, sel) => new Function('sim', 'o', 'CK', 'E', 'clamp', 'const raw = {};' + m[0] + '; return [iE, raw.rpmEng, EG.id];')({ eng: Array.from({ length: n }, (_, i) => ({ id: i })) }, { rpmEng: Array.from({ length: n }, (_, i) => 2000 + i) }, { sw: { engSel: sel } }, { id: 0 }, (v, a, b) => Math.max(a, Math.min(b, v))).join();
  check(!!m && read(8, 5) === '5,2005,5' && read(8, 99) === '7,2007,7' && read(8, undefined) === '0,2000,0', '5 the dials read the selector\'s engine on an eight, held to the engines there are', m && read(8, 5));
  check(!!m && [1, 2, 3, 4].every(n => read(n, 3) === '0,2000,0'), '5 up to four engines: engine 1, as before');
}
console.log('GATE ENGN: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
