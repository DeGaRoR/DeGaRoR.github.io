#!/usr/bin/env node
// _boxcraft_check.js - GATE BOXCRAFT (B2 BOX-CRAFT, * Garage 28 Dec 2026; A0 for the user's 30 fps on the 3080,
// flydiy-notes/plans/PLANE-DRAWING-LIST-2026-12-28.md): the near map's 60 m box draws the craft only while a receiver can
// read the craft's shadow there - a receiver in the craft's shadow column DEEPER than the cascade's window.
//
// On vendor three r186's own shadow walk (tools/_fake_gl.js, as GATE SHADOWSKY section 5), shadow_near.js as shipped:
//   1. FLAT GROUND at the world's floor (an island field at its lowest ground): boxCheck's walk ends 'out', the box draws
//      the hangar alone, the cascade still draws the craft (and the hangar in its window), the far map unchanged, nothing
//      left hidden.
//   2. A CLIFF in the column (the ground 60 m down past 20 m down-sun): 'receiver' - the box draws the craft, as before.
//   3. A DEEP PIT reached only far down the column (60 m down-sun, 80 m deep, the floor 100 m down): 'receiver' - a ray ends
//      at the floor, not before. (A lake's bed counts as ground: terrainH is the carved bed, seen through the water.)
//   4. A HIGH FIELD under a LOW SUN (10 deg): the column runs ~860 m to the box's far plane, no walk reaches the floor in
//      BC.maxSteps: 'long' - the craft stays in. (Under the gate's 50 deg sun the same field ends 'out' at the box's depth.)
//   5. THE DIAL: S.boxCraftAuto false (?boxcraft=1) - the craft in the box always (why 'dial').
//   6. THE CACHE: a verdict that changes redraws the near map (due: 'boxCraft'); one that holds does not.
//   7. THE WALK IS SLICED and the box keeps the craft until it has finished ('walking'); a finished walk answers while the
//      cascade's target stays within BC.moveM of where it was asked, and a new one is begun at half that.
//   8. render_world hands follow() the island's floor (its far terrain's DEM minimum).
//   9. A CRAFT WIDER THAN THE CASCADE (its radius past S.half: a receiver at the cascade's edge would read the box): 'wide' - kept.
//
//   node tools/_boxcraft_check.js                 -> "GATE BOXCRAFT: PASS|FAIL", exit 1 on FAIL
//   node tools/_boxcraft_check.js --selftest      -> each sabotage of shadow_near.js / render_world.js must turn it red
//   (--src=<dir>: read src/viewer/shadow_near.js and render_world.js from <dir> instead - the selftest's door)
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const SRC = (process.argv.find(a => a.startsWith('--src=')) || '').slice(6) || path.join(ROOT, 'src', 'viewer');

if (process.argv.includes('--selftest')) {
  const sn = fs.readFileSync(path.join(ROOT, 'src/viewer/shadow_near.js'), 'utf8'), rw = fs.readFileSync(path.join(ROOT, 'src/viewer/render_world.js'), 'utf8');
  const BREAKS = [
    ['the box draws the craft always (pruneBox ignores the verdict)', s => s.replace('const top = (S.boxCraft && BC.need) ? craftTop() : null;', 'const top = S.boxCraft ? craftTop() : null;'), null],
    ['no receiver test (a ray over the ground passes)', s => s.replace("if (!(y < h - BC.margin)) { W.verdict = 'receiver'; break; }", ''), null],
    ['a ray ends 50 m over the floor', s => s.replace('if (tt >= W.t1 || y < fl)', 'if (tt >= W.t1 || y < fl + 50)'), null],
    ['no step cap (a long walk passes)', s => s.replace("if (++W.steps > BC.maxSteps) { W.verdict = 'long'; break; }", '++W.steps;'), null],
    ['the dial ignored', s => s.replace('if (!S.boxCraftAuto || !AIM.hAt', 'if (!AIM.hAt'), null],
    ['no redraw on a verdict change', s => s.replace("if (!why && BC.need !== CACHE.boxNeed) why = 'boxCraft';", ''), null],
    ['the box craft-free while still walking', s => s.replace("BC.need = !(ok && BC.cur.verdict === 'out');", "BC.need = !!(ok && BC.cur.verdict !== 'out');"), null],
    ['a finished walk trusted past its reach', s => s.replace('const ok = bcHolds(BC.cur, c, M);', 'const ok = !!BC.cur;'), null],
    ['a craft wider than the cascade let out', s => s.replace('if (!(C1.fitR + BC.edgeK * C1.H + BC.edgeM <= C1.H))', 'if (false)'), null],
    ['render_world hands no floor', null, s => s.replace('groundAt, groundFloor);', 'groundAt);')],
  ];
  let red = 0;
  for (const [name, fs1, fr] of BREAKS) {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'boxcraft-'));
    const a = fs1 ? fs1(sn) : sn, b = fr ? fr(rw) : rw;
    if (a === sn && b === rw) { console.log('  FAIL ' + name + ': the sabotage did not apply'); continue; }
    fs.writeFileSync(path.join(d, 'shadow_near.js'), a); fs.writeFileSync(path.join(d, 'render_world.js'), b);
    const r = cp.spawnSync(process.execPath, [__filename, '--src=' + d], { encoding: 'utf8' });
    const isRed = /GATE BOXCRAFT: FAIL/.test(r.stdout);
    console.log((isRed ? '  ok   red: ' : '  FAIL green: ') + name);
    if (isRed) red++;
    fs.rmSync(d, { recursive: true, force: true });
  }
  console.log(red === BREAKS.length ? `GATE BOXCRAFT selftest: PASS (${red}/${BREAKS.length} red)` : `GATE BOXCRAFT selftest: FAIL (${red}/${BREAKS.length} red)`);
  process.exit(red === BREAKS.length ? 0 : 1);
}

let fails = 0;
const ok = (c, msg, extra) => { console.log((c ? '  ok   ' : '  FAIL ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails++; };
console.log('GATE BOXCRAFT');
const FG = require(path.join(ROOT, 'tools', '_fake_gl.js'));
const { THREE: T3, renderer, ctx } = FG.boot();
require('vm').runInContext(fs.readFileSync(path.join(SRC, 'shadow_near.js'), 'utf8'), ctx, { filename: 'shadow_near.js' });
const N = require('vm').runInContext('SHADOW_NEAR', ctx);
N.hook(renderer);
const scene = new T3.Scene();
const sunL = new T3.DirectionalLight(0xffffff, 1); sunL.castShadow = true; sunL.shadow.mapSize.set(256, 256);
{ const c = sunL.shadow.camera; c.left = -300; c.right = 300; c.top = 300; c.bottom = -300; c.near = 1; c.far = 3000; c.updateProjectionMatrix(); }
scene.add(sunL); scene.add(sunL.target);
const L = N.make(scene);
sunL.shadow.camera.layers.set(N.FAR_LAYER); N.farLight(sunL);
const mat = new T3.MeshStandardMaterial();
const mk = (name, x, y, z, sz, parent) => { const m = new T3.Mesh(new T3.BoxGeometry(sz, sz, sz), mat); m.name = name; m.position.set(x, y, z); m.castShadow = true; m.layers.enable(N.FAR_LAYER); (parent || scene).add(m); return m; };
const craft = new T3.Group(); scene.add(craft);
mk('craft', 0, 2, 0, 3, craft).layers.disable(N.FAR_LAYER);
N.tagCraft(craft, craft);
const hangar = mk('hangar', 12, 4, 0, 8); hangar.layers.enable(N.NEAR_LAYER);
mk('shed', 150, 2, 0, 3);
const ground = new T3.Mesh(new T3.PlaneGeometry(2000, 2000), mat); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.name = 'ground'; scene.add(ground);
const cam = new T3.PerspectiveCamera(60, 1, 0.5, 5000); cam.position.set(-30, 25, 30); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
const sd = new T3.Vector3(0.5, 0.7, 0.3).normalize();
sunL.position.copy(sd).multiplyScalar(700); scene.updateMatrixWorld(true);
const hs = new T3.Sphere().copy((hangar.geometry.computeBoundingSphere(), hangar.geometry.boundingSphere)).applyMatrix4(hangar.matrixWorld);
const near = [[hs.center.x, hs.center.y, hs.center.z, hs.radius, hangar]];
const log = {}, passOf = sc => sc === sunL.shadow.camera ? 'far' : sc === N.C1.cam ? 'v0' : sc === L.shadow.camera ? 'v1' : '?';
scene.traverse(o => { if (o.isMesh) o.onBeforeShadow = function (r, ob, c, sc) { (log[passOf(sc)] = log[passOf(sc)] || []).push(ob); }; });
const frame = () => { for (const k of Object.keys(log)) delete log[k]; N.setNear(near); sunL.shadow.needsUpdate = true; L.shadow.needsUpdate = true; renderer.render(scene, cam);
  const r = {}; for (const k of Object.keys(log)) r[k] = log[k].map(o => o.name).sort().join(','); return r; };
const hidden = () => { const h = []; scene.traverse(o => { if (!o.visible) h.push(o.name || o.type); }); return h.join(',') || 'none'; };
// one world: its ground, water and floor; `follow` as render_world calls it, as often as asked (each call one slice of the walk)
const fresh = () => { N.BC.cur = N.BC.pend = null; };
// (a new floor is a new world: setFloor begins the walks again)
const at = (y, x) => { craft.position.set(x || 0, y, 0); craft.updateMatrixWorld(true); };   // the drawn craft stands 2 m over its ground: follow aims at it
const run = (hAt, floor, calls, sun) => { let n = 0; do { N.follow(L, [craft.position.x, craft.position.y + 2, 0], sun || sd, 1, null, cam, hAt, floor); n++; } while (n < (calls || 400) && N.BC.pend); return n; };

// the down-sun direction on the ground, for the worlds below
const dh = Math.hypot(sd.x, sd.z), ex = -sd.x / dh, ez = -sd.z / dh, down = (x, z) => x * ex + z * ez;

// ---- 1: flat ground at the floor ----
fresh(); at(0);
const calls1 = run(() => 0, 0);
const f1 = frame();
ok(N.BC.why === 'out' && N.BC.need === false, '1 flat ground at the island\'s floor: the walk ends \'out\' - the box needs no craft', `${N.BC.why} after ${calls1} call(s)`);
ok(f1.v1 === 'hangar' && /craft/.test(f1.v0) && /hangar/.test(f1.v0), '1 the box draws its near caster alone; the cascade still draws the craft and the hangar', `v1 ${f1.v1}; v0 ${f1.v0}`);
ok(!/craft/.test(f1.far || '') && /shed/.test(f1.far || '') && hidden() === 'none', '1 the far map as before (no craft), nothing left hidden', `far ${f1.far}; hidden ${hidden()}`);

// ---- 2: a cliff in the column ----
fresh(); at(0);
run((x, z) => down(x, z) > 20 ? -60 : 0, -100);
const f2 = frame();
ok(N.BC.why === 'receiver' && N.BC.need === true && f2.v1 === 'craft,hangar', '2 a cliff in the column (60 m down past 20 m): \'receiver\' - the box draws the craft, as before', `${N.BC.why}; v1 ${f2.v1}`);

// ---- 3: a deep pit far down the column ----
const G3 = (x, z) => down(x, z) > 60 ? -80 : 0;
fresh(); at(0);
run(G3, -95);
ok(N.BC.why === 'receiver', '3 a pit 80 m deep, 60 m down-sun (the floor at -95, less its pad): \'receiver\' - the ray walks to the floor', N.BC.why);

// ---- 4: a field too high to reach the floor ----
const G900 = () => 900;
fresh(); at(900);
const sdLow = new T3.Vector3(Math.cos(10 * Math.PI / 180), Math.sin(10 * Math.PI / 180), 0);
run(G900, 0, 400, sdLow);
const why4 = N.BC.why, need4 = N.BC.need;
fresh(); run(G900, 0);
ok(why4 === 'long' && need4 === true && N.BC.why === 'out', '4 a field 900 m over the floor: under a 10 deg sun the walk gives up (\'long\') - the craft stays in; under the 50 deg sun it ends at the box\'s depth (\'out\')', why4 + ' / ' + N.BC.why);

// ---- 5: the dial ----
fresh(); at(0); N.S.boxCraftAuto = false;
run(() => 0, 0);
const f5 = frame();
ok(N.BC.why === 'dial' && N.BC.need === true && f5.v1 === 'craft,hangar', '5 ?boxcraft=1 (S.boxCraftAuto false): the craft in the box always', `${N.BC.why}; v1 ${f5.v1}`);
N.S.boxCraftAuto = true;

// ---- 6: the cache redraws on a verdict change ----
fresh(); at(0);
run(() => 0, 0);                         // out
N.CACHE.boxNeed = true; N.CACHE.at = (typeof performance !== 'undefined' ? performance.now() : 0);
N.CACHE.key.set(N.CACHE.cur);
for (let i = 0; i < 3; i++) N.due(L);                    // settle: the first may draw for its own reasons
const st = N.CACHE.stat, w0 = st.whys.boxCraft || 0;
N.CACHE.boxNeed = !N.BC.need; N.due(L);
const w1 = st.whys.boxCraft || 0;
N.due(L);
const w2 = st.whys.boxCraft || 0;
ok(w1 === w0 + 1 && w2 === w1, '6 a verdict that changes redraws the near map once (why \'boxCraft\'); one that holds does not', `boxCraft redraws ${w0} -> ${w1} -> ${w2}`);

// ---- 7: sliced; held while near; renewed at half the reach ----
const G40 = () => 40, G0 = () => 0;
fresh(); at(40); const b0 = N.BC.budget; N.BC.budget = 3;
N.follow(L, [0, 42, 0], sd, 1, null, cam, G40, 0);
const sliced = N.BC.why === 'walking' && N.BC.need === true && !!N.BC.pend;
N.BC.budget = b0;
ok(sliced, '7 a walk not yet finished keeps the craft in the box (\'walking\')', N.BC.why);
fresh(); at(0); run(G0, 0);
const cur0 = N.BC.cur, M = N.BC.moveM;
at(0, M * 0.3); N.follow(L, [M * 0.3, 2, 0], sd, 1, null, cam, G0, 0);
const heldNear = N.BC.cur === cur0 && !N.BC.pend && N.BC.why === 'out';
at(0, M * 0.7); N.follow(L, [M * 0.7, 2, 0], sd, 1, null, cam, G0, 0);
const renewed = N.BC.cur !== cur0 || !!N.BC.pend;
ok(heldNear && renewed, '7 a finished walk answers within BC.moveM; a new one is begun past half of it', `held ${heldNear}, renewed ${renewed}`);
fresh(); at(40); run(G40, 0);
const b1 = N.BC.budget; N.BC.budget = 1;
at(40, 3 * M); N.follow(L, [3 * M, 42, 0], sd, 1, null, cam, G40, 0);
const outrun = N.BC.need === true && N.BC.why === 'walking';
N.BC.budget = b1;
ok(outrun, '7 an aeroplane gone past BC.moveM before the next walk ends: the old verdict no longer answers - the craft is in the box', N.BC.why);
at(0); N.follow(L, [0, 2, 0], sd, 1, null, cam, G0, 0);

// ---- 8: render_world hands the water and the floor ----
const rw = fs.readFileSync(path.join(SRC, 'render_world.js'), 'utf8');
ok(/const groundFloor = \(world\.island && world\.island\.farHeader && Number\.isFinite\(world\.island\.farHeader\.hMin\)\) \? world\.island\.farHeader\.hMin : -Infinity;/.test(rw)
  && /SHADOW_NEAR\.follow\(sunNear, cg, SUN, agl, snapToTexels, camera, groundAt, groundFloor\);/.test(rw), '8 render_world hands follow() the island\'s floor (its far terrain\'s DEM minimum)');

// ---- 9: a craft wider than the cascade ----
{ const r0 = N.S.craftR; fresh(); at(0); N.S.craftR = 40; run(() => 0, 0); const w9 = N.BC.why, n9 = N.BC.need, f9 = frame(); N.S.craftR = r0; fresh(); run(() => 0, 0);
  ok(w9 === 'wide' && n9 === true && /craft/.test(f9.v1) && N.BC.why === 'out', '9 a craft of 40 m radius (past S.half 30): \'wide\' - the box keeps it; back to its own size: \'out\'', w9 + ' / ' + N.BC.why); }

console.log(fails ? `GATE BOXCRAFT: FAIL (${fails})` : 'GATE BOXCRAFT: PASS');
process.exit(fails ? 1 : 0);
