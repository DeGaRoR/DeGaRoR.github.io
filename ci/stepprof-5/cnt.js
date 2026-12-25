const path = require('path'), fs = require('fs'); const [FDa, card, label] = process.argv.slice(2), FD = path.resolve(FDa), T = path.join(FD, 'tools');
process.env.FLYDIY_CORE = path.join(T, 'flight_core_cnt.js'); const N = globalThis.__CNT = { grade: 0, th: 0 };
const C = require(path.join(T, '_treecrash_lib.js')).core(); { const real = require.resolve(path.join(T, 'flight_core.js')), doc = require.resolve(process.env.FLYDIY_CORE); require.cache[real] = require.cache[doc]; }
const { loadBuild } = require(path.join(T, '_load_build.js')), IN = require(path.join(T, 'island_node.js'));
const WI = IN.islandWorld('jolene', { premises: fs.readFileSync(path.join(T, 'fixtures', 'island_jolene.json'), 'utf8') }); const a = WI.aerodromes.find(q => q.id === 'w15'), site = C.siteOf('w15');
const def = C.buildGen(C.genMigrateSpec(loadBuild(path.resolve(card)).spec)), sim = C.makeSim(def, WI); sim.reset(0); if (sim.stance) sim.stance(); C.placeAtStand(sim, a, site.stand);
for (let i = 0; i < 900; i++) sim.step(1 / 60); const ap = C.makePilot(sim, def, WI, { style: 'normal' }); ap.setRoute(a, a); ap.departFrom(a, a, site);
let n = 0; N.grade = 0; N.th = 0; for (let k = 0; k < 60 * 120; k++) { const ph = ap.phase; if (ph !== 'TAXI' && ph !== 'DEPART' && n > 5) break; ap.update(1 / 60); sim.step(1 / 60); n++; }
const sub = def.params.substeps; console.log(JSON.stringify({ label, taxiSteps: n, substeps: sub, terrainH_5435_perStep: +(N.th / n).toFixed(1), perSubstep: +(N.th / n / sub).toFixed(2), gradeApply_perStep: +(N.grade / n).toFixed(1), gradeApply_perSubstep: +(N.grade / n / sub).toFixed(2), gearNodes: def.nodes.filter(q => /wheel|tyre|gear|skid|tail/i.test(q.tag || '')).length }));
