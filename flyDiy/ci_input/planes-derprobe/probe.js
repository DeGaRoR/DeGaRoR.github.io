#!/usr/bin/env node
// PROBE planes-derprobe-1 (WS-784, GATE DERIVED list:27 at engNacAt 0.15): WHICH SIDE IS WRONG, ON or OFF?
// The plain build is the truth. For each value (0.15 the red, 0.42 the control) three ends of the same aeroplane:
//   ON    the gate's walk with CAGE_CHAIN.derived on   (restore, a plain build, the drag in 3 ticks, the release)
//   OFF   the same walk with derivedOff
//   PLAIN restore, the row set to the walk's end value, one plain build (no drag) - twice, for the noise
// Each end prints: the slider's end value, the crew's runs in the ticks, derivedMoved just before the release, the
// release's record (whole and why, or the layers it ran and why), the crew layer's seq against the chain's, the stick
// (l_stick) local and world matrices, the craft mount's world matrix (the float layer's CG step, _cage_ui.js:2769), and
// the object count that differs from PLAIN (the gate's fingerprint, garage_lag_same.js FP).
// Run from flyDiy/:  node --max-old-space-size=6144 ci_input/planes-derprobe/probe.js [--values 0.15,0.42] [--settle 1500]
// Reads only. Ends with "PROBE DONE".
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..', '..'), T = path.join(ROOT, 'tools');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const VALUES = opt('values', '0.15,0.42').split(',').map(Number), SETTLE = +opt('settle', 1500), ROW = 'engNacAt';
const LISTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes;
const PL = LISTS.find(p => p.n === 27);
const FP = fs.readFileSync(path.join(T, 'perf', 'garage_lag_same.js'), 'utf8').match(/const FP = `([\s\S]*?)`;\n/)[1];
const log = s => console.log(s);
(async () => {
  const { openPage } = require(path.join(T, '_page_node.js'));
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, PL.file), 'utf8') }, query: 'fleet=0' });
  const W = P.win, D = W.document, run = c => vm.runInContext(c, P.ctx);
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  await P.until(() => !!W.CAGE_UI, 60000);
  await P.until(() => false, 6000);
  W.requestAnimationFrame = () => 0;
  const U = W.CAGE_UI, CH = W.CAGE_CHAIN;
  log('== list:27 ' + PL.name + '  ' + PL.file + '  derived keys: ' + Array.from(CH.derivedKeys()).join(' ') + '  loaded ' + ROW + ' ' + U.P[ROW]);
  run('(() => { window.__DCP = JSON.stringify(CAGE_UI.P); return 1; })()');
  const restore = () => run('(() => { const P = CAGE_UI.P, S = JSON.parse(window.__DCP); for (const k of Object.keys(P)) if (!(k in S)) delete P[k]; Object.assign(P, S); CAGE_UI.syncSliders(); return 1; })()');
  const ROTOR = '(() => { const S = window.CAGE_SCENE; if (S) S.traverse(o => { if (/^liRotor/.test(o.name || "")) { o.rotation.set(0, 0, 0); o.updateMatrix(); o.updateMatrixWorld(true); } }); return 1; })()';
  const look = () => run(`(() => { const S = window.CAGE_SCENE, f = a => Array.from(a).map(x => +x.toFixed(6)).join(','); let st = null;
    if (S) S.traverse(o => { if (!st && o.name === 'l_stick') st = o; });
    if (st) st.updateWorldMatrix(true, false);
    const mnt = window.CAGE_JOIN && window.CAGE_JOIN.mount && window.CAGE_JOIN.mount(); if (mnt) mnt.updateWorldMatrix(true, false);
    const L = window.CAGE_CHAIN.layers, cr = L.find(l => l.name === 'crew'), fl = L.find(l => l.name === 'float');
    return JSON.stringify({ stick: st ? f(st.matrix.elements) : 'none', stickW: st ? f(st.matrixWorld.elements) : 'none', mount: mnt ? f(mnt.matrixWorld.elements) : 'none',
      crewSeq: cr ? cr.seq : null, floatSeq: fl ? fl.seq : null, seqNow: window.CAGE_CHAIN.seqNow(), rows: { [${JSON.stringify(ROW)}]: CAGE_UI.P[${JSON.stringify(ROW)}] } }); })()`);
  const fp = () => { run(ROTOR); return JSON.parse(run(FP)); };
  const walk = async (v, off) => {
    const Ev = W.Event, PE = W.PointerEvent || W.Event;
    restore(); CH.derivedOff = !!off; U.build(); await P.until(() => false, SETTLE);
    const el = D.getElementById('p_' + ROW), st = +el.step || 0.001, lo = +el.min, x0 = +el.value;
    let crew = 0, ticks = 0; const tickRan = [];
    U.dragSettleMs = 1e9;
    el.dispatchEvent(new PE('pointerdown'));
    for (let i = 1; i <= 3; i++) {
      const L0 = CH.last;
      el.value = String(lo + Math.round((x0 + (v - x0) * i / 3 - lo) / st) * st); el.dispatchEvent(new Ev('input'));
      if (CH.last !== L0 && CH.last) { ticks++; const r = Array.from(CH.last).filter(l => l.ran).map(l => l.name); tickRan.push(r.join(' ')); if (r.includes('crew')) crew++; }
      await P.until(() => false, 30);
    }
    const dm = CH.derivedMoved ? CH.derivedMoved(U.P) : null, preP = U.P[ROW];
    U.dragSettleMs = 350;
    el.dispatchEvent(new Ev('change')); W.dispatchEvent(new PE('pointerup'));
    if (U.releaseFlush) U.releaseFlush();
    await P.until(() => false, SETTLE);
    const rl = U.release && U.release.last ? JSON.parse(JSON.stringify(U.release.last)) : null;
    const out = { x0, end: +el.value, preP, crew, ticks, tickRan, derivedMoved: dm, release: rl, look: JSON.parse(look()), fp: fp() };
    CH.derivedOff = false;
    return out;
  };
  const plain = async v => {
    restore(); CH.derivedOff = false; U.P[ROW] = v; U.syncSliders(); U.build(); await P.until(() => false, SETTLE);
    return { end: U.P[ROW], look: JSON.parse(look()), fp: fp() };
  };
  const diff = (A, B) => { let n = 0, first = -1; const N = Math.max(A.fp.out.length, B.fp.out.length);
    for (let i = 0; i < N; i++) if (A.fp.out[i] !== B.fp.out[i]) { n++; if (first < 0) first = i; } return n + (first >= 0 ? ' (first @' + first + ')' : ''); };
  for (const v of VALUES) {
    const ON = await walk(v, false), OFF = await walk(v, true);
    const PL1 = await plain(ON.end), PL2 = await plain(ON.end);
    log('');
    log('### ' + ROW + ' -> ' + v + '   (slider end ON ' + ON.end + ', OFF ' + OFF.end + '; plain built at ' + PL1.end + ')');
    for (const [n, R] of [['ON', ON], ['OFF', OFF]]) {
      log('  ' + n + ': from ' + R.x0 + '  P before release ' + R.preP + '  crew in ticks ' + R.crew + '/' + R.ticks + '  derivedMoved ' + JSON.stringify(R.derivedMoved));
      log('      ticks ran: ' + R.tickRan.map((t, i) => '[' + (i + 1) + '] ' + t).join(' | '));
      log('      release: ' + JSON.stringify(R.release));
      log('      crewSeq ' + R.look.crewSeq + ' floatSeq ' + R.look.floatSeq + ' seqNow ' + R.look.seqNow + '  P.' + ROW + ' ' + R.look.rows[ROW]);
      log('      stick ' + R.look.stick);
      log('      stickW ' + R.look.stickW);
      log('      mount ' + R.look.mount);
      log('      objects differing from PLAIN: ' + diff(R, PL1) + '   (of ' + R.fp.out.length + ')');
    }
    for (const [n, R] of [['PLAIN', PL1], ['PLAIN2', PL2]]) {
      log('  ' + n + ': P.' + ROW + ' ' + R.look.rows[ROW] + '  crewSeq ' + R.look.crewSeq + ' floatSeq ' + R.look.floatSeq);
      log('      stick ' + R.look.stick);
      log('      stickW ' + R.look.stickW);
      log('      mount ' + R.look.mount);
    }
    log('  PLAIN vs PLAIN2 (noise): ' + diff(PL1, PL2) + '   ON vs OFF: ' + diff(ON, OFF));
  }
  log('PROBE DONE');
  try { P.close(); } catch (e) {}
  process.exit(0);
})().catch(e => { console.log('PROBE ERROR ' + (e && e.stack || e)); process.exit(1); });
