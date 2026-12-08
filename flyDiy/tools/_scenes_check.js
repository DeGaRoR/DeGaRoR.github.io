// _scenes_check.js - GATE SCENES (WS-258, the Steam art, the user 7 Dec: "loading at a dock, passengers boarding, cargo
// being loaded"). The saved scenes (app.js SCENE_DOCK, ?scene=dock | apron) are coordinates written once: this gate holds
// them to the world they were written for, reading files only (no page, no GPU, ~1 s):
//   1. the float the dock scene moors to is the fixture's (tools/fixtures/island_jolene.json mk_mf_air): its site, its
//      preset with the site's P - length, width, freeboard, the fingers where buildFloat lays them (tools/_marine_gen.js)
//   2. the mooring station lies on the open flank, room for an aeroplane between the float's end and the -z finger
//   3. the cargo stands on the deck, off the passengers' lane; every cargo and luggage key is a prop the page carries
//   4. the mooring is a POSE (simHostPlace `pose`: a reset sim placed by the core's placeAtAerodrome, the worker's CORE),
//      never a live aeroplane turned; the `turn` (kept for the rigs) in placeAtAerodrome's sense; the link passes both on
//   5. the page wires it: the roll-out starts the scene before the crowd, the frame ticks it, the garage clears it
// node tools/_scenes_check.js
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const FLY = path.join(__dirname, '..');
let checks = 0, fails = 0;
const yes = (ok, msg) => { checks++; if (!ok) fails++; console.log((ok ? '  ok   ' : '  FAIL ') + msg); };
const read = f => fs.readFileSync(path.join(FLY, f), 'utf8');
const app = read('src/viewer/app.js');

// the scene's constants, as the page has them
const m0 = app.indexOf('const SCENE_DOCK = '), m1 = m0 >= 0 ? app.indexOf('};', m0) : -1;
let D = null;
try { D = m0 >= 0 && m1 > 0 ? Function('return ' + app.slice(m0 + 'const SCENE_DOCK = '.length, m1 + 1))() : null; } catch (e) { D = null; }
console.log('1. the float is the fixture\'s');
yes(!!D, 'app.js declares SCENE_DOCK (' + (D ? Object.keys(D).join(', ') : 'not found') + ')');
if (!D) { console.log(checks + ' checks, ' + fails + ' failed'); console.log('GATE SCENES: FAIL'); process.exit(1); }
const J = JSON.parse(read('tools/fixtures/island_jolene.json'));
const site = J.layers.sites.find(s => s.id === 'mk_mf_air');
yes(!!site && Math.abs(site.at.x - D.site.x) < 0.01 && Math.abs(site.at.z - D.site.z) < 0.01 && Math.abs((site.at.yaw + ((site.items[0] || {}).yaw || 0)) - D.site.yaw) < 1e-4,
  'the site: mk_mf_air at (' + (site && [site.at.x, site.at.z, site.at.yaw].join(', ')) + ') = the scene\'s (' + [D.site.x, D.site.z, D.site.yaw].join(', ') + ')');
const ctx = { console, Math, JSON, Object, Array, Map, Set, Float32Array, Float64Array, Int32Array, Int16Array, Uint8Array, Uint16Array, isFinite, Number, String, CORE_MATH: Math };
ctx.window = ctx; vm.createContext(ctx);
for (const f of ['tools/_house_kit.js', 'tools/_marine_gen.js']) vm.runInContext(read(f), ctx, { filename: f });
const M = ctx.MARINE_GEN, it = site.items[0];
yes(it.key === 'marine/seaplane float', 'the item is a seaplane float (' + it.key + ')');
const P = Object.assign({}, M.DEF, M.PRESETS[it.key.replace('marine/', '')], it.P || {});
yes(P.kind === 1 && P.floatL === D.L && P.floatW === D.W && P.freeboard === D.freeboard,
  'its float: L ' + P.floatL + ' W ' + P.floatW + ' freeboard ' + P.freeboard + ' = the scene\'s ' + D.L + ' / ' + D.W + ' / ' + D.freeboard);
// the fingers, as buildFloat lays them
const fg = [], x0 = -P.floatL / 2, x1 = P.floatL / 2;
for (let i = 0; i < Math.max(0, Math.round(P.fingers)); i++) {
  const x = x0 + P.pitch * 0.5 + i * P.pitch; if (x > x1 - 0.5) break;
  const s = (i % 2) ? -1 : 1;
  fg.push({ x, z0: s > 0 ? P.floatW / 2 : -P.floatW / 2 - P.fingerL, z1: s > 0 ? P.floatW / 2 + P.fingerL : -P.floatW / 2, w: P.fingerW });
}
const same = (a, b) => a.length === b.length && a.every((f, i) => ['x', 'z0', 'z1', 'w'].every(k => Math.abs(f[k] - b[i][k]) < 0.01));
yes(same(fg, D.fingers), 'its fingers: ' + JSON.stringify(fg) + ' = the scene\'s');

console.log('2. the mooring');
const finM = D.fingers.filter(f => f.z1 <= -D.W / 2 + 1e-6).map(f => f.x - f.w / 2);   // the -z fingers' near edges
const flankEnd = finM.length ? Math.min(...finM.filter(x => x > D.moorX), D.L / 2) : D.L / 2;
yes(D.moorX - (-D.L / 2) >= 4 && flankEnd - D.moorX >= 4,
  'the station ' + D.moorX + ' m lies on the open flank with 4 m each way at least (' + (-D.L / 2) + ' .. ' + flankEnd.toFixed(2) + ')');
yes(D.clear >= 0.2 && D.clear <= 0.8, 'the hull stands ' + D.clear + ' m off the flank (0.2 .. 0.8: touching the fenders, not out at sea)');
// (8 Dec, the first draft: the floatplane broke up at its mooring) THE COLLIDER, NOT THE DRAWING: the float as the game
// registers it (_pier_fixture.js: 1 m cells on the item's lattice) reaches past its drawn flank. The hull's side at the
// station, 5 cm toward the float, must be free of it from the water to the deck, 6 m fore and aft of the station
{
  let OB = null, F = null;
  try {
    const oc = { console, Math, JSON, Object, Array, Map, Set, Float32Array, Float64Array, Int32Array, Int16Array, Uint8Array, Uint16Array, isFinite, Number, String };
    oc.window = oc; vm.createContext(oc);
    vm.runInContext(read('src/core/29_obstacles.js') + '\nwindow.OBSTACLES = OBSTACLES;', oc, { filename: '29_obstacles.js' });
    OB = oc.OBSTACLES; F = require('./_pier_fixture.js')(FLY, OB, 'float');
  } catch (e) { console.log('  (' + (e && e.message) + ')'); F = null; }
  yes(!!F, 'the float\'s collider loads (_pier_fixture.js on src/core/29_obstacles.js)');
  if (F) {
    const s0 = F.site.at, c = Math.cos(D.site.yaw), sn = Math.sin(D.site.yaw), o = [0, 0, 0];
    const inIt = (x, y, z) => !!OB.penetration(F.rec, s0.x + x * c + z * sn, y, s0.z - x * sn + z * c, o);
    const zHull = -D.W / 2 - D.clear, hits = [];
    for (let x = D.moorX - 6; x <= D.moorX + 6 + 1e-9; x += 0.5)
      for (const y of [0.05, 0.2, 0.4]) if (inIt(x, y, zHull + 0.05)) hits.push(x.toFixed(1) + '/' + y);
    let reach = null;
    for (let k = 0; k <= 60 && reach == null; k++) { const z = -D.W / 2 - 1.5 + k * 0.025; if (inIt(D.moorX, 0.05, z)) reach = z; }
    yes(!hits.length, 'the hull\'s side at the station (z ' + zHull.toFixed(2) + ') is clear of the float\'s collider (it starts at z ' +
      (reach != null ? reach.toFixed(2) : 'none') + ')' + (hits.length ? ' - in it at ' + hits.slice(0, 6).join(' ') : ''));
  }
}
console.log('3. the cargo');
const onDeck = (x, z) => Math.abs(x) <= D.L / 2 - 0.3 && Math.abs(z) <= D.W / 2 - 0.25;
const offDeck = D.cargo.filter(([, x, z]) => !onDeck(x, z));
yes(!offDeck.length, 'every cargo piece stands on the main float\'s deck, 0.3 m in (' + (offDeck.map(c => c[0]).join(', ') || 'all ' + D.cargo.length) + ')');
// the passengers walk the lane from walkFrom down to the door (near the station, a few metres either way): nothing on it
const onLane = D.cargo.filter(([, x, z]) => x > D.moorX - 3 && Math.abs(z - D.lane) < 0.6);
yes(!onLane.length && D.walkFrom > D.moorX + 4 && onDeck(D.walkFrom, D.lane),
  'the lane (z ' + D.lane + ', from x ' + D.walkFrom + ' down to the door) is clear and on the deck (' + (onLane.map(c => c[0]).join(', ') || 'clear') + ')');
// every key a prop the page carries: a registry pack names it
const packs = [];
for (const d of ['src/props', 'src/pier', 'src/loads']) for (const f of fs.readdirSync(path.join(FLY, d))) if (/\.js$/.test(f)) packs.push(read(d + '/' + f));
const apron = (/const ap = \[([\s\S]*?)\];/.exec(app) || [])[1] || '';
const keys = new Set(D.cargo.map(c => c[0]).concat(D.luggage.map(c => c[0]), (apron.match(/'([a-z_0-9]+)'/g) || []).map(s => s.slice(1, -1))));
const missing = [...keys].filter(k => !packs.some(t => t.includes('"' + k + '"') || t.includes("'" + k + "'")));
yes(!missing.length, 'every cargo and luggage key is in a prop pack the page carries (' + (missing.join(', ') || keys.size + ' keys') + ')');

console.log('4. the placement: a pose for the mooring (the turn kept for the rigs)');
const SH = read('src/viewer/sim_host.js'), a = SH.indexOf('function simHostPlace('), b = SH.indexOf('\n}\n', a);
const place = Function(SH.slice(a, b + 2) + '\nreturn simHostPlace;')();
const fake = () => { const p = new Float64Array([1, 0, 0, -1, 0, 0, 0, 0, 2]), v = new Float64Array([1, 0, 0, 1, 0, 0, 1, 0, 0]);
  return { p, v, n: 3, cgPos: () => [(p[0] + p[3] + p[6]) / 3, (p[1] + p[4] + p[7]) / 3, (p[2] + p[5] + p[8]) / 3] }; };
const s1 = fake(), c1 = s1.cgPos(), th = 0.7;
place(s1, { turn: th });
const c2 = s1.cgPos();
// placeAtAerodrome's sense: x' = x c + z s, z' = -x s + z c (about the CG here)
const rx = 1 - c1[0], rz = 0 - c1[2], ex = c1[0] + rx * Math.cos(th) + rz * Math.sin(th), ez = c1[2] - rx * Math.sin(th) + rz * Math.cos(th);
yes(Math.hypot(c2[0] - c1[0], c2[2] - c1[2]) < 1e-9 && Math.abs(s1.p[0] - ex) < 1e-9 && Math.abs(s1.p[2] - ez) < 1e-9,
  'simHostPlace turns about the CG in placeAtAerodrome\'s sense (the CG kept to 1e-9; node 0 at ' + s1.p[0].toFixed(4) + ', ' + s1.p[2].toFixed(4) + ')');
yes(Math.abs(s1.v[0] - Math.cos(th)) < 1e-9 && Math.abs(s1.v[2] + Math.sin(th)) < 1e-9, 'the velocities turn with it');
const s3 = fake(); place(s3, { at: [5, null, 5] }); const c3 = s3.cgPos();
yes(Math.abs(c3[0] - 5) < 1e-9 && Math.abs(c3[2] - 5) < 1e-9 && Math.abs(s3.p[0] - 1 - (5 - c1[0])) < 1e-9, 'with no turn it moves as before (the CG to (5, ., 5))');
yes(/cmd: 'place'[^\n]*turn: \+o\.turn/.test(read('src/viewer/sim_link.js')), 'the worker\'s link passes `turn` on');
// (8 Dec) THE MOORING IS A POSE, NOT A TURN: a whole-airframe rotation of a settled sim broke the floatplane up (the first
// two drafts; headless, the Twin busher turned 2.6 rad: 560 members in 2 s). `pose` resets the sim and places it by the
// game's own start (placeAtAerodrome: heading hdg - the nose along (cos hdg, sin hdg), read off the core 8 Dec - the
// design origin at x, z, y up); the worker hands its CORE in, the page has the function
{
  const calls = [], s4 = fake(); let resets = 0;
  s4.reset = () => { resets++; };
  const cg4 = place(s4, { pose: { hdg: 0.4, x: 7, z: -3, y: 0.25 } }, { placeAtAerodrome: (sim, a) => calls.push(a) });
  yes(resets === 1 && calls.length === 1 && calls[0].hdg === 0.4 && calls[0].spawn[0] === 7 && calls[0].spawn[1] === -3 && calls[0].elev === 0.25 && Array.isArray(cg4),
    'simHostPlace { pose } resets the sim and places it by the core\'s placeAtAerodrome (hdg, spawn x z, elev y): ' + JSON.stringify(calls[0] || null));
  yes(/case 'place': \{ const cg = H \? SH\.simHostPlace\(H\.sim, m, CORE\)/.test(SH), 'the worker hands its CORE to the placement');
  yes(/cmd: 'place'[^\n]*pose: o\.pose \|\| null/.test(read('src/viewer/sim_link.js')), 'the worker\'s link passes `pose` on');
  const m0 = app.indexOf('function sceneMoor()'), m1 = app.indexOf('\n  }\n', m0), moor = m0 >= 0 ? app.slice(m0, m1) : '';
  yes(moor && /scenePlace\(\{ pose: P0, withP: true \}\)/.test(moor) && /scenePlace\(\{ pose: \{ hdg/.test(moor) && !/\bturn\b/.test(moor.replace(/\/\/[^\n]*/g, '')),
    'the dock scene moors by pose twice (to measure the reach, then alongside) and never turns a live aeroplane');
  // (drafts 3-4) the page's mirror of a worker sim is no reading of a placement: the old pose at once (draft 3), 2.44 m
  // off three frames on (draft 4). The worker's reply carries the nodes as placed, and the mooring reads those
  yes(/post\(\{ kind: 'placed', id: m\.id, cg, p: m\.withP && H \? Array\.from\(H\.sim\.p\)/.test(SH), 'the worker\'s placed reply carries the nodes as placed when asked (withP)');
  const LK = read('src/viewer/sim_link.js');
  yes(/cmd: 'place'[^\n]*withP: !!o\.withP/.test(LK) && /if \(r\) r\(m\.p \? \{ cg: m\.cg, p: m\.p \} : m\.cg\)/.test(LK), 'the link asks for them and hands them to the caller with the CG');
  yes(/const G = got\(r\), p = G\.p, N = sim\.n, c = G\.cg/.test(moor) && !/sceneFrames/.test(app), 'the reach and the CG are read from the placement\'s reply, never from the page\'s mirror a few frames on');
  const pb = app.slice(app.indexOf('++SCN.waitN === 6'), app.indexOf('++SCN.waitN === 6') + 400);
  yes(/scenePlace\(\{ at: \[m\.at\[0\], null, m\.at\[2\]\], zeroV: true \}\)/.test(pb) && !/sim\.cgPos\(\)/.test(pb.split('\n')[0] + pb.split('\n')[1]), 'the put-back before the walk is made by the owning sim on its own CG, not on a test of the mirror');
}

console.log('5. the page');
yes(/if \(!sceneStart\(\)\) crowdStart\(\);/.test(app), 'the roll-out starts the scene, the crowd only without one');
yes(/if \(SCN\.phase && !inGarage\) sceneTick\(fdt\);/.test(app) && /sceneCrowdDt\(fdt\)/.test(app), 'the frame ticks the scene, the walkers on its clock (&freeze)');
yes(/function enterGarage\(\) \{[\s\S]{0,200}sceneClear\(\);/.test(app), 'the garage clears the scene\'s cargo');
yes(/\[\?&\]scene=\(dock\|apron\)/.test(app), 'only ?scene=dock | apron wakes it (no scene: no path taken)');

console.log(checks + ' checks, ' + fails + ' failed');
console.log('GATE SCENES: ' + (fails ? 'FAIL' : 'PASS'));
process.exit(fails ? 1 : 0);
