#!/usr/bin/env node
// GATE MATSHARE (WS-299, * Planes, 15 Dec 2026) - ONE COPY A MATERIAL, AND NOT ONE VALUE MOVED.
// app.js's damage layer wraps every exterior material in a copy (scuffMat); one copy per SECTION undid AEROSKIN's pool
// (sections of one look wear one material), so the flown aeroplane changed material between exact twins in every frame.
// The copies are pooled again, and so are the lamps of one switch. This gate holds both halves:
//   the saving   no two wrapped copies of one look are left, and there are fewer materials than with the dial off;
//   the look     every mesh of the flown aeroplane draws with the same material VALUES as with the dial off
//                (?matshare=0: colour, finish, textures, defines, the hook's uniforms), at the roll-out, at night with
//                every lamp switched on, and after the 30 m/s trunk crash;
//   the un-share (A0, 15 Dec: "a livery edit, damage or dirt that changes one part's material must not change its
//                twins") a section repainted on its own takes its new paint on its own meshes and on no other.
// The page in node (tools/_page_node.js, simw=1&damage=1), one child process an arm:
//   on / off            the card as saved, the dial on / off: roll-out, lamps, crash
//   paint-on/paint-off  the card with ONE section repainted, roll-out only
//   node tools/_matshare_check.js [--card builds/x.json] [--section wingSkin] [--keep dir] [--from dir] [--selftest]   (--from: judge the arms a --keep run left)
// --selftest: three faults must each go red (a twin given another look's material; a shared material written for one
// part; the dial dead, so nothing is shared).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..');
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const CARD = arg('card', 'builds/cessna172r_2026-11-08.json'), SECTION = arg('section', 'wingSkin'), TINT = 0x2255aa;
const r5 = v => +(+v).toPrecision(6);

async function child() {
  const arm = arg('arm'), out = arg('out'), fault = arg('fault', ''), on = /^(on|paint-on)$/.test(arm), paint = /^paint/.test(arm);
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, CARD), 'utf8')), sp = raw.spec || raw;
  if (paint) { sp.finish = sp.finish || {}; sp.finish.sections = sp.finish.sections || {}; sp.finish.sections[SECTION] = Object.assign({}, sp.finish.sections[SECTION], { tint: TINT }); }
  const { openPage } = require('./_page_node.js');
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': JSON.stringify(raw) },
    query: 'simw=1&damage=1' + (on && fault !== 'dead' ? '' : '&matshare=0'), workers: /sim_host\.js/ });
  const W = P.win, R = { arm, stages: {}, errors: [] };
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
  const tripN = () => (W.FLYDIY_TRIPS || []).length;
  const tripDone = (k, n0) => { const T = W.FLYDIY_TRIPS || [], t = T[T.length - 1]; return T.length > n0 && !!(t && t.kind === k && t.done && W.BOOT.state === 'gone'); };
  const live = () => { const s = W.FLYDIY_SIMW && W.FLYDIY_SIMW.state(); return !!(s && s.phase === 'live' && s.flight && s.flight.live); };
  { const n0 = tripN(); W.document.getElementById('bGo').click(); await P.until(() => tripDone('rollout', n0), 900000);
    for (let i = 0; i < 600 && !live(); i++) await P.frames(1); }
  await P.frames(10);
  const FP = W.FLIGHT_PROBE, REN = W.FLYDIY_RENDERER, CK = W.FLYDIY_COCKPIT_I;
  // ---- every mesh's material by VALUE. A texture is named by the order the walk first meets it (its uuid is the process's)
  const tex = new Map(), val = v => {
    if (v == null) return null;
    if (v.isTexture) { if (!tex.has(v)) tex.set(v, 't' + tex.size); return tex.get(v); }
    if (v.isColor) return [r5(v.r), r5(v.g), r5(v.b)];
    if (typeof v.toArray === 'function' && (v.isVector2 || v.isVector3 || v.isVector4)) return v.toArray().map(r5);
    if (v.isMatrix3 || v.isMatrix4) return 'mat';                            // (the craft's frame: the flight's, not the material's)
    if (typeof v === 'number') return r5(v);
    if (typeof v === 'boolean' || typeof v === 'string') return v;
    if (Array.isArray(v)) return v.slice(0, 16).map(val);
    if (ArrayBuffer.isView(v)) return Array.from(v.slice(0, 16)).map(r5);
    return typeof v;
  };
  const PLAIN = ['color', 'emissive', 'emissiveIntensity', 'roughness', 'metalness', 'opacity', 'transparent', 'side', 'alphaTest', 'map', 'normalMap', 'normalScale',
    'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'envMapIntensity', 'clearcoat', 'clearcoatRoughness', 'transmission', 'ior', 'thickness', 'flatShading',
    'vertexColors', 'depthWrite', 'depthTest', 'blending', 'blendDst', 'blendSrc', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'colorWrite', 'fog', 'toneMapped', 'visible'];
  const fpOf = mt => { const o = { type: mt.type, owner: String(mt.userData.progOwner || '') };
    for (const k of PLAIN) if (k in mt) o[k] = val(mt[k]);
    for (const k of Object.keys(mt.defines || {})) o['def.' + k] = val(mt.defines[k]);
    for (const k of Object.keys(mt.userData || {})) { const v = mt.userData[k]; if (v == null || typeof v !== 'object' && typeof v !== 'function') o['ud.' + k] = v == null ? null : v; }
    // the hook's uniforms: the compiled material's own (the shared blocks among them carry the flight's clock and frame)
    const pr = REN.properties.get(mt), U = (pr && pr.uniforms) || null;
    if (U) for (const k of Object.keys(U).sort()) { const u = U[k]; if (u && 'value' in u && /^u[A-Z]/.test(k)) o['u.' + k] = val(u.value); }
    return o; };
  const census = () => { const m = FP.model(), grp = m.grp, nameOf = new Map(), rows = {}, ids = new Map(); tex.clear();
    const W0 = (m.wreckBuild && m.wreckBuild.meshes0) || m.meshes || {}; for (const n in W0) if (W0[n]) nameOf.set(W0[n], n);
    const n = {}, mats = new Set(); let order = 0;
    grp.traverse(o => { if (!o.isMesh || o.userData.shadowFoldMesh || !o.material) return;
      const g = o.geometry, base = nameOf.get(o) || ('part:' + (o.name || '') + ':' + (g && g.attributes.position ? g.attributes.position.count : 0)), k = base + '#' + (n[base] = (n[base] || 0) + 1);
      [].concat(o.material).forEach((mt, i) => { if (!mt || !mt.isMaterial) return; mats.add(mt); if (!ids.has(mt)) ids.set(mt, ids.size);
        rows[k + (i ? '/' + i : '')] = { id: ids.get(mt), scuff: (mt.userData && mt.userData.scuff) || '', lamp: (mt.userData && (mt.userData.lampKey || mt.userData.lampCup)) || '',
          name: nameOf.get(o) || '', sec: nameOf.get(o) && m.mats[nameOf.get(o)] ? m.mats[nameOf.get(o)].sec || '' : '', at: order++, fp: fpOf(mt) }; }); });
    return { rows, materials: mats.size, meshes: Object.keys(rows).length }; };
  if (fault === 'swap' || fault === 'write') {
    const A = []; FP.model().grp.traverse(o => { if (o.isMesh && o.material && o.material.userData && o.material.userData.scuff === 'live') A.push(o); });
    const a = A[0], b = A.find(o => o.material !== a.material && o.material.color.getHex() !== a.material.color.getHex());
    if (fault === 'swap') a.material = b.material; else { const by = {}; for (const o of A) (by[o.material.uuid] = by[o.material.uuid] || []).push(o); const g = Object.values(by).find(l => l.length > 1); g[0].material.color.setHex(0xff00ff); }
  }
  R.stages.rollout = census();
  if (!paint) {
    // ---- every lamp on, at night: the cockpit's own law writes the lamps' glow each frame
    FP.world().setDay({ utc: 8 }); await P.frames(2);   // (Jolene is UTC-8/-9: 08 h UTC is its midnight)
    for (const l of CK.lamps || []) { CK.sw['sw_' + l.key] = 1; if (CK.handSw) CK.handSw['sw_' + l.key] = true; }
    CK.lightOn = true; CK.sw.sw_master = 1; if (CK.handSw) CK.handSw.sw_master = true;
    await P.frames(5);
    CK.t = 0; CK.glow(0);                                                              // (the beacon's beat at one instant in both arms)
    R.stages.lamps = census();
    R.lit = (CK.lamps || []).filter(l => l.mesh.material && l.mesh.material.emissiveIntensity > 0).length; R.lamps = (CK.lamps || []).length;
    R.lampRows = (CK.lamps || []).map(l => [l.key, l.kind, l.k, r5(l.mesh.material.emissiveIntensity)]);
    // ---- the crash (GATE DMGUPLOAD's): 4 m up, 30 m/s, a 0.3 m trunk 40 m ahead
    W.FLYDIY_SKINBREAK = true; W.FLYDIY_WRECK = true; FP.setManual(true);
    const sim = FP.sim(), world = FP.world(), [xA] = sim.axes(), hl = Math.hypot(xA[0], xA[2]), fx = -xA[0] / hl, fz = -xA[2] / hl;
    const c = sim.cgPos(), g = world.terrainH(c[0], c[2]); let yMin = Infinity; for (let i = 1; i < sim.p.length; i += 3) yMin = Math.min(yMin, sim.p[i]);
    let placed = false; FP.place({ at: [c[0], g + 4 + (c[1] - yMin), c[2]], zeroV: true, dv: [30 * fx, 0, 30 * fz] }).then(() => { placed = true; });
    await P.until(() => placed, 60000);
    const c2 = sim.cgPos(), tx = c2[0] + fx * 40, tz = c2[2] + fz * 40, gt = world.terrainH(tx, tz);
    world.treeHits.set('fill:matshare', [tx, tz, gt, 0.3, gt + 10]); sim.ctl.thr = 0;
    const tA = sim.t; R.br = 0;
    for (let f = 0; f < 900 && sim.t - tA < 5; f++) { await P.frames(1); const D = W.FLYDIY_DMG_STATE ? W.FLYDIY_DMG_STATE() : null; R.br = Math.max(R.br, D && D.br ? D.br.length : 0); }
    CK.t = 0; CK.glow(0);
    R.stages.crash = census();
  }
  R.errors = P.errors.slice(0, 12).map(e => String(e).slice(0, 200));
  fs.writeFileSync(out, JSON.stringify(R)); P.close(); process.exit(0);
}

// ============================================================ THE PARENT
const FROM = arg('from', ''), DIR = FROM || arg('keep', '') || fs.mkdtempSync(path.join(os.tmpdir(), 'matshare-'));
const run = (arm, fault) => new Promise(res => { fs.mkdirSync(DIR, { recursive: true });
  const f = path.join(DIR, arm + (fault ? '_' + fault : '') + '.json');
  if (FROM && fs.existsSync(f)) return res(JSON.parse(fs.readFileSync(f, 'utf8')));
  try { fs.unlinkSync(f); } catch (e) {}
  const ch = spawn(process.execPath, ['--max-old-space-size=4096', __filename, '--child', '1', '--arm', arm, '--out', f, '--card', CARD, '--section', SECTION].concat(fault ? ['--fault', fault] : []), { stdio: ['ignore', 'ignore', 'pipe'] });
  let err = ''; ch.stderr.on('data', d => { err = (err + d).slice(-1500); });
  ch.on('exit', (code, sig) => { try { res(JSON.parse(fs.readFileSync(f, 'utf8'))); } catch (e) { res({ arm, thrown: `exit ${code}${sig ? ' (killed, ' + sig + ')' : ''}: ${err.slice(-600)}` }); } }); });
// the keys an identical pair of runs may differ in: whose lamp it is is named by the first of its twins; the clock and the
// flight's own state in the shared blocks (wind, wet, time) belong to the frame, not to the material
const SKIP = /^(u\.(uTime|uT|uClock|uWind|uSun|uDmg|uWet|uGust|uMoon)|ud\.(lampK|scuffClass))/;
const eq = (a, b) => { if (a === b) return true; if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-4 * Math.max(1, Math.abs(a), Math.abs(b));
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => eq(x, b[i])); return JSON.stringify(a) === JSON.stringify(b); };
function diff(A, B) { const d = []; const ks = new Set(Object.keys(A.rows).concat(Object.keys(B.rows)));
  for (const k of ks) { const a = A.rows[k], b = B.rows[k]; if (!a || !b) { d.push([k, 'only in one arm']); continue; }
    for (const q of new Set(Object.keys(a.fp).concat(Object.keys(b.fp)))) if (!SKIP.test(q) && !eq(a.fp[q], b.fp[q])) d.push([k, q + ' ' + JSON.stringify(a.fp[q]).slice(0, 50) + ' | ' + JSON.stringify(b.fp[q]).slice(0, 50)]); }
  return d; }
const twins = S => { const g = {}; for (const r of Object.values(S.rows)) if (r.scuff) { const k = JSON.stringify(Object.keys(r.fp).filter(q => !SKIP.test(q)).sort().map(q => [q, r.fp[q]])); (g[k] = g[k] || new Set()).add(r.id); }
  return Object.values(g).reduce((s, x) => s + x.size - 1, 0); };
let fails = 0; const say = (ok, name, note, quiet) => { if (!ok) fails++; if (!quiet) console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${note ? ' - ' + note : ''}`); return ok; };
function judge(on, off, pOn, pOff, q) { fails = 0;
  for (const r of [on, off, pOn, pOff]) if (r && r.thrown) { say(false, 'the arm ' + r.arm + ' ran', r.thrown, q); return fails; }
  const a0 = on.stages.rollout, b0 = off.stages.rollout;
  say(twins(a0) === 0, '1 no two wrapped copies of one look are left', `${twins(a0)} twins with the dial on, ${twins(b0)} with it off`, q);
  say(a0.materials <= b0.materials - 5, '2 fewer materials on the flown aeroplane', `${b0.materials} -> ${a0.materials} over ${a0.meshes} meshes`, q);
  for (const s of ['rollout', 'lamps', 'crash']) { if (!on.stages[s]) continue; const d = diff(on.stages[s], off.stages[s]);
    say(d.length === 0, `3 ${s}: every mesh draws with the dial off's values`, d.length ? `${d.length} differ: ${d.slice(0, 6).map(x => x.join(': ')).join(' ; ')}` : `${on.stages[s].meshes} meshes`, q); }
  if (on.stages.lamps) { say(on.lit >= on.lamps * 0.5 && on.lit === off.lit, '4 the lamps are lit in the night stage (else it tests nothing)', `${on.lit} of ${on.lamps} on, ${off.lit} off`, q);
    say(eq(on.lampRows, off.lampRows), '5 every lamp glows as with the dial off', '', q);
    say(on.br > 0 && off.br > 0, '6 the crash broke members in both arms (else it tests nothing)', `${on.br} / ${off.br}`, q); }
  // (a bucket's name carries its colour, so a repainted mesh can go out under one name and come back under another: both
  // sides count those the same way)
  if (pOn) { const rows = new Set(diff(pOn.stages.rollout, a0).map(x => x[0])), want = new Set(diff(pOff.stages.rollout, b0).map(x => x[0]));
    say(want.size > 0, `7 repainting ${SECTION} alone changes its meshes (else it tests nothing)`, `${want.size} mesh names with the dial off`, q);
    const extra = [...rows].filter(k => !want.has(k)), miss = [...want].filter(k => !rows.has(k));
    say(!extra.length && !miss.length, `8 ...and, shared, the very same ones: no twin takes the paint, none misses it`, extra.length || miss.length ? `extra ${extra.slice(0, 5).join(', ')} missing ${miss.slice(0, 5).join(', ')}` : `${rows.size} meshes`, q);
    const d = diff(pOn.stages.rollout, pOff.stages.rollout); say(d.length === 0, '9 the repainted aeroplane draws with the dial off\'s values', d.length ? d.slice(0, 5).map(x => x.join(': ')).join(' ; ') : '', q); }
  return fails; }
if (arg('child', '')) child().catch(e => { console.error(e && e.stack || e); process.exit(2); });
else (async () => {
  // one page at a time: a page in node holds 5 GB and more, and two at once on a 15 GB worker had both dial-off arms killed (16 Dec)
  const on = await run('on'), off = await run('off'), pOn = await run('paint-on'), pOff = await run('paint-off');
  let bad = judge(on, off, pOn, pOff);
  for (const r of [on, off]) if (r.errors && r.errors.length) console.log(`     (${r.arm}: page errors ${r.errors.length}, e.g. ${r.errors[0]})`);
  // (a fault is red only against a reference that ran: a missing arm reads red by itself and proves nothing)
  if (argv.includes('--selftest')) for (const f of ['swap', 'write', 'dead']) { if (pOff.thrown) { console.log(`FAIL selftest ${f}: the arm paint-off did not run`); bad++; continue; }
    const r = await run('paint-on', f); if (r.thrown) { console.log(`FAIL selftest ${f}: the arm did not run - ${r.thrown}`); bad++; continue; }
    const n = judge(Object.assign({}, r, { arm: f }), pOff, null, null, true);
    console.log(`${n ? 'ok  ' : 'FAIL'} selftest ${f}: ${n} row(s) red`); if (!n) bad++; }
  console.log(`GATE MATSHARE: ${bad ? 'FAIL (' + bad + ')' : 'PASS'}`); process.exit(bad ? 1 : 0);
})();
