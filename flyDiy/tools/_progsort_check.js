#!/usr/bin/env node
// GATE PROGSORT (* World piers 15 Dec 2026; A0: "the same set of draws, renderOrder never crossed, program changes lower at your two
// pins"). src/viewer/prog_sort.js, ?progsort=1 / PROG_SORT.set(b): three's opaque list gathered by program after three's own sort.
//
//   node tools/_progsort_check.js             -> "GATE PROGSORT: PASS|FAIL"   (the unit rows, then the page in node: Retro, the 172)
//   node tools/_progsort_check.js --pure      -> the unit rows alone, seconds
//   node tools/_progsort_check.js --selftest  -> the faults must turn their unit rows red: 'cross' (renderOrder ignored), 'loose' (the
//                                                materials that must keep their place moved like the rest), 'lose' (a draw dropped)
//
// THE ORACLE is this file's own: the order three left, recorded before the gather (unit), or drawn with the switch off on the same
// paused frame (page). Rows: U the lists made up here, 400 of them; P1/P2 the page at the taxi pin and 120 m up; S the switch.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), argv = process.argv.slice(2);
const rows = [], row = (id, ok, what) => { rows.push([id, !!ok, what]); if (!quiet) console.log('  ' + (ok ? 'ok   ' : 'FAIL ') + id + '  ' + what); };
let quiet = false;
// a material the gather must leave where it stands - written here from the three states that make a draw's turn matter, not read from the file
const holds = m => !m.depthWrite || !m.depthTest || !!m.polygonOffset || !m.colorWrite || m.depthFunc !== 3 || m.blending > 1 || !!m.stencilWrite;
// `was` the order three left, `now` the order drawn; progOf the program; what is wrong, as a list of words
function judge(was, now, progOf) {
  const bad = [], at = new Map(was.map((q, i) => [q, i]));
  if (now.length !== was.length || new Set(now).size !== was.length || now.some(q => !at.has(q))) { bad.push('the set of draws'); return bad; }
  for (let i = 1; i < now.length; i++) { const a = now[i - 1], b = now[i]; if (a.groupOrder > b.groupOrder || (a.groupOrder === b.groupOrder && a.renderOrder > b.renderOrder)) { bad.push('renderOrder crossed'); break; } }
  for (let i = 0; i < now.length; i++) if (holds(was[i].material) && now[i] !== was[i]) { bad.push('a held material moved'); break; }
  { let wall = 0; const seg = new Map(); was.forEach(q => { if (holds(q.material)) wall++; seg.set(q, wall); }); for (let i = 1; i < now.length; i++) if (seg.get(now[i]) < seg.get(now[i - 1])) { bad.push('moved across a held material'); break; } }
  // one program's draws keep today's order; a program stands once in a stretch
  const last = new Map(); for (const q of now) { const p = progOf(q.material) || q.material; if (last.has(p) && last.get(p) > at.get(q)) { bad.push("a program's own order"); break; } last.set(p, at.get(q)); }
  return bad;
}
const changes = (l, progOf) => { let n = 0, p = null; for (const q of l) { const k = progOf(q.material) || q.material; if (k !== p) { n++; p = k; } } return n; };
const least = (l, progOf) => { let n = 0, key = null, S = null; for (const q of l) { const h = holds(q.material); const k = q.groupOrder + '|' + q.renderOrder; if (h) { n++; key = null; continue; } if (k !== key) { key = k; S = new Set(); } const p = progOf(q.material) || q.material; if (!S.has(p)) { S.add(p); n++; } } return n; };

function unit(PS) {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = n => Math.floor(rnd() * n);
  const progs = Array.from({ length: 9 }, (_, i) => ({ id: i })), bad = new Map(); let fewer = 0, more = 0, notLeast = 0, items = 0, heldN = 0, again = 0;
  for (let t = 0; t < 400; t++) {
    const pg = new Map(), M = Array.from({ length: 1 + pick(40) }, (_, i) => { const m = { id: i, depthWrite: true, depthTest: true, polygonOffset: false, colorWrite: true, depthFunc: 3, blending: 1, stencilWrite: false };
      if (rnd() < 0.12) { const k = pick(7); if (k === 0) m.depthWrite = false; else if (k === 1) m.depthTest = false; else if (k === 2) m.polygonOffset = true; else if (k === 3) m.colorWrite = false; else if (k === 4) m.depthFunc = 2; else if (k === 5) m.blending = 2; else m.stencilWrite = true; }
      pg.set(m, rnd() < 0.05 ? undefined : progs[pick(9)]); return m; });
    const l = Array.from({ length: pick(160) }, (_, i) => ({ id: i, groupOrder: pick(8) ? 0 : 1, renderOrder: [-1, -0.2, 0, 0, 0, 2][pick(6)], material: M[pick(M.length)], z: rnd() }));
    l.sort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.material.id - b.material.id || a.z - b.z || a.id - b.id);
    const was = l.slice(), progOf = m => pg.get(m); PS.gather(l, progOf);
    for (const w of judge(was, l, progOf)) bad.set(w, (bad.get(w) || 0) + 1);
    const a = changes(was, progOf), b = changes(l, progOf); if (b < a) fewer++; if (b > a) more++; if (PS.stats.after !== least(was, progOf)) notLeast++;
    items += was.length; heldN += was.filter(q => holds(q.material)).length; const two = l.slice(); PS.gather(l, progOf); if (two.some((q, i) => q !== l[i])) again++;
  }
  row('U1', !bad.size && heldN > 500, '400 lists, ' + items + ' draws, ' + heldN + ' of them held: ' + ([...bad].map(e => e[0] + ' x' + e[1]).join(', ') || 'the same draws, renderOrder kept, held ones where they stood'));
  row('U2', fewer > 250 && !more && !notLeast, 'fewer program changes in ' + fewer + ' lists, more in ' + more + ', a program standing twice in a stretch in ' + notLeast);
  row('U3', !again, 'gathering a gathered list changes nothing (' + again + ' lists changed)');
}
const load = src => { const M = { exports: {} }; new Function('module', 'exports', 'window', 'location', src)(M, M.exports, undefined, undefined); return M.exports.PROG_SORT; };
const SRC = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'prog_sort.js'), 'utf8');

async function page() {
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, 'builds', 'cessna172r_2026-11-08.json'), 'utf8') }, query: '', width: 1920, height: 1080,
    hooks: { afterScript(name, P) { if (name === 'src/viewer/gfx_settings.js' && P.win.GFX) P.win.GFX.set('preset', 'retro'); } } });
  const W = P.win; await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  const PS = W.PROG_SORT, R = W.FLYDIY_RENDERER, get0 = R.renderLists.get;
  row('S1', PS && PS.on === false && !Object.prototype.hasOwnProperty.call(get0, 'ps') && !/gather|wrapList/.test(String(get0)), 'without ?progsort=1 the switch is off and three\'s list is its own');
  W.document.getElementById('bGo').click();
  await P.until(() => { const T = W.FLYDIY_TRIPS, t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); }, 900000);
  const FP = W.FLIGHT_PROBE, pause = W.document.getElementById('bPause'); if (pause) pause.click(); await P.frames(900);
  const progOf = m => R.properties.get(m).currentProgram, ownerOf = m => String([].concat((m.userData && m.userData.progOwner) || m.type)[0]);
  // the largest opaque list of a frame, in the order three is about to draw it: read at the first opaque draw after the sort
  const lists = async n => { const rb = R.renderBufferDirect, all = []; let cur = null;
    const get = R.renderLists.get; R.renderLists.get = function (s, d) { const l = get.apply(R.renderLists, arguments); cur = { l, got: false }; return l; };
    R.renderBufferDirect = function (cam, sc, geo, m, o) { if (cur && !cur.got && cur.l.opaque.length) { cur.got = true; all.push(cur.l.opaque.map(q => ({ id: q.id, object: q.object, geometry: q.geometry, material: q.material, groupOrder: q.groupOrder, renderOrder: q.renderOrder, group: q.group, z: q.z }))); } return rb.apply(this, arguments); };
    const out = []; for (let i = 0; i < n; i++) { all.length = 0; cur = null; await P.frames(1); let b = []; for (const l of all) if (l.length > b.length) b = l; out.push(b); }
    R.renderBufferDirect = rb; R.renderLists.get = get; return out; };
  const key = q => q.id + '|' + q.material.id + '|' + q.geometry.id + '|' + (q.group ? q.group.start : '');
  const pin = async (id, name) => {
    PS.set(false); await P.frames(60); const off = (await lists(6)).pop(); PS.set(true); await P.frames(30); const n0 = PS.stats.lists, on = await lists(6), last = on[on.length - 1], ran = PS.stats.lists - n0; const st = Object.assign({}, PS.stats); PS.set(false); const n1 = PS.stats.lists; await P.frames(10); const back = (await lists(4)).pop();
    row(id + 'r', ran >= 6 && PS.stats.lists === n1, name + ': the switch really ran - ' + ran + ' lists gathered in 6 frames on, ' + (PS.stats.lists - n1) + ' after it went off');
    const at = new Map(off.map(q => [key(q), q])), now = last.map(q => at.get(key(q))), miss = now.filter(q => !q).length;
    // the page is paused; what still moves (an animal at the edge of the view, a LOD's step) may come or go: those draws are left out of both, and few
    const kn = new Set(last.map(key)), A = off.filter(q => kn.has(key(q))), B = now.filter(Boolean), strays = miss + off.length - A.length, bad = judge(A, B, progOf);
    const a = changes(off, progOf), b = changes(last, progOf), same = on.slice(-3).every(l => l.map(key).join() === last.map(key).join());
    row(id, off.length > 200 && strays <= 0.02 * off.length && !bad.length, name + ': ' + off.length + ' opaque draws off, ' + last.length + ' on, ' + strays + ' in one only; ' + (bad.join(', ') || 'the same draws, renderOrder never crossed, held ones kept'));
    row(id + 'b', b <= 0.8 * a, name + ': program changes ' + a + ' -> ' + b + ' (the lists of the last scene drawn: ' + JSON.stringify(st) + ')');
    row(id + 'c', back.filter(q => kn.has(key(q))).map(key).join() === A.filter(q => new Set(back.map(key)).has(key(q))).map(key).join(), name + ': switched off again, three\'s own order is back; the order the same on three frames running: ' + same);
    const H = new Map(); off.forEach((q, i) => { const m = q.material; if (!holds(m)) return; const why = [['no depth write', !m.depthWrite], ['no depth test', !m.depthTest], ['polygon offset ' + m.polygonOffsetFactor + '/' + m.polygonOffsetUnits, m.polygonOffset], ['no colour write', !m.colorWrite], ['depth func ' + m.depthFunc, m.depthFunc !== 3], ['blending ' + m.blending, m.blending > 1], ['stencil', m.stencilWrite]].filter(e => e[1]).map(e => e[0]).join(' + ');
      const k = ownerOf(m) + ' | ' + (m.name || '-') + ' | order ' + q.renderOrder + ' | ' + why, e = H.get(k) || H.set(k, [0, new Set()]).get(k); e[0]++; e[1].add(m.id); });
    console.log('  HELD at ' + name + ' (opaque draws that keep their place): ' + [...H.values()].reduce((n, e) => n + e[0], 0) + ' draws'); for (const [k, e] of [...H].sort((x, y) => y[1][0] - x[1][0])) console.log('    ' + String(e[0]).padStart(4) + ' draws ' + String(e[1].size).padStart(3) + ' materials  ' + k);
    // two opaque surfaces at one depth: only where a program passed another of the same renderOrder; who passed whom, by owner
    const ia = new Map(A.map((q, i) => [q, i])), X = new Map(); for (let i = 1; i < B.length; i++) for (let j = Math.max(0, i - 400); j < i; j++) if (ia.get(B[j]) > ia.get(B[i])) { const k = 'order ' + B[i].renderOrder + ': ' + ownerOf(B[j].material) + '  now before  ' + ownerOf(B[i].material); X.set(k, (X.get(k) || 0) + 1); }
    console.log('  PASSED at ' + name + ' (pairs of draws whose order changed, by owner): ' + X.size + ' kinds'); for (const [k, n] of [...X].sort((x, y) => y[1] - x[1]).slice(0, 60)) console.log('    ' + String(n).padStart(5) + '  ' + k);
  };
  const c = FP.sim().cgPos(), g = FP.world().terrainH(c[0], c[2]);
  await FP.place({ pose: { x: c[0], z: c[2], y: g, hdg: 0.716 } }); await P.frames(300); await pin('P1', 'the taxi pin');
  await FP.place({ at: [c[0], g + 120, c[2]], zeroV: true }); await P.frames(300); await pin('P2', '120 m up');
  { PS.set(true); await P.frames(3); const E = P.errors.filter(e => !/impostor bake/.test(e)); row('S2', !E.length, 'page errors: ' + (E.slice(0, 4).join(' | ').slice(0, 300) || 'none')); }
  P.close();
}
(async () => {
  if (argv.includes('--selftest')) {
    const F = { cross: [/if \(q\.groupOrder !== go \|\| q\.renderOrder !== ro\) break;/, ''], loose: [/const ordered = S\.ordered = m => [^;]+;/, 'const ordered = S.ordered = () => false;'], lose: [/e\[k\] = tmp\[k - i\];/, 'e[k] = tmp[Math.max(0, k - i - 1)] || e[k];'] };
    let ok = true; for (const f in F) { const s = SRC.replace(F[f][0], F[f][1]); if (s === SRC) { console.log('  FAIL ' + f + ': the fault found nothing to break'); ok = false; continue; } quiet = true; rows.length = 0; unit(load(s)); quiet = false; const red = rows.some(r => !r[1]); console.log('  ' + (red ? 'ok   ' : 'FAIL ') + f + ': ' + (rows.filter(r => !r[1]).map(r => r[0] + ' ' + r[2]).join(' | ').slice(0, 220) || 'no row turned red')); ok = ok && red; }
    console.log('GATE PROGSORT-SELFTEST: ' + (ok ? 'PASS' : 'FAIL')); process.exit(ok ? 0 : 1);
  }
  console.log('GATE PROGSORT - ?progsort=1: the opaque draws gathered by program, the picture\'s order kept where it matters');
  unit(load(SRC));
  { const B = fs.readFileSync(path.join(ROOT, 'tools', 'build.js'), 'utf8'), A = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8'); row('S0', B.includes("'prog_sort.js'") && /PROG_SORT\.attach\(renderer\)/.test(A), 'the page ships the file and app.js hands it the renderer'); }
  if (!argv.includes('--pure')) { try { await page(); } catch (e) { row('page', false, String(e && e.stack || e).slice(0, 600)); } }
  const bad = rows.filter(r => !r[1]); for (const r of bad) console.log('  FAIL  ' + r[0] + ' ' + r[2]);
  console.log('GATE PROGSORT: ' + (bad.length ? 'FAIL' : 'PASS')); process.exit(bad.length ? 1 : 0);
})();
