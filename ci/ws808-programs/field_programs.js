#!/usr/bin/env node
// field_programs.js - WS-808 part 2 (Garage·phone, 28 Dec; A0: "which 127 programs does the Lab's field compile, which of them
// draw something a player sees there, which are twins for effects the laptop preset has off"). A READ, not a gate.
//
// The page in node (tools/_page_node.js, the recording WebGL2 - * Garage's pointer, FRAMECOST's harness): the Lab's own
// set-up as GATE PHONETRIP boots it - the phone profile, the in-page trip, garage first, the world HELD for the first Test
// (?phbehind=0: the HP has no parallel compile either), the laptop preset - the Cub (the Lab's default card) on the stand.
//   1. the garage up: every program three holds (renderer.info.programs: name, cacheKey, the GL program's id) = GARAGE
//   2. the Test flight a player sees (#phFly) pressed; the roll-out done, the shed left, the aeroplane moving
//   3. the recorder's progUsed (useProgram: a draw bound it) reset, then 30 s of the flight's own frames (virtual clock) = USED
//   4. every program three holds again = ALL; FIELD = ALL - GARAGE (what the first Test linked); each FIELD program: its name,
//      its cacheKey (the parameters three keyed it on: shadow / fog / lights / defines), used or not in those 30 s
// Usage: node field_programs.js <flyDiy dir> > field_programs.json     (minutes; --max-old-space-size=8192)
'use strict';
const fs = require('fs'), path = require('path');
const FLY = path.resolve(process.argv[2] || '.');
const T = path.join(FLY, 'tools');
const WIP = fs.readFileSync(path.join(FLY, require(path.join(T, '_load_build.js')).VALIDATED.cub.build), 'utf8');
const QUERY = 'profile=phone&phtrip=1&fleet=0&boot=garagefirst&phbehind=0&gfx=laptop&audio=0';
const t00 = Date.now(), log = s => console.error('[+' + Math.round((Date.now() - t00) / 1000) + 's] ' + s);
(async () => {
  const { openPage } = require(path.join(T, '_page_node.js'));
  const P = await openPage({ quiet: true, storage: { 'flydiy.wip': WIP }, query: QUERY });
  const W = P.win, out = { query: QUERY, steps: {} };
  try { W.location.reload = () => { out.reloaded = true; }; W.location.replace = () => { out.reloaded = true; }; } catch (e) {}
  const progs = () => { const R = W.FLYDIY_RENDERER, L = R && R.info && R.info.programs ? R.info.programs : [];
    return L.map(p => ({ id: p.program && p.program.id, name: p.name, type: p.type || null, key: String(p.cacheKey || ''), times: p.usedTimes })); };
  const inShed = () => !!(W.document.body && W.document.body.classList.contains('mode-ws'));
  const simT = () => { try { const s = W.FLIGHT_PROBE && W.FLIGHT_PROBE.sim && W.FLIGHT_PROBE.sim(); return s ? +s.t || 0 : NaN; } catch (e) { return NaN; } };
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  await P.until(() => !!W.CAGE_UI, 60000);
  await P.until(() => false, 3000);
  try { out.gfx = W.GFX && W.GFX.get ? W.GFX.get() : null; } catch (e) {}
  try { out.profile = { trip: W.PROFILE.is('trip', 'page') ? 'page' : 'reload', world: W.FLYDIY_WORLD, preset: W.GFX.get().preset }; } catch (e) {}
  const G0 = progs(); out.steps.garage = { programs: G0.length, links: P.rec.links }; log('garage: ' + G0.length + ' programs, ' + P.rec.links + ' links');
  // 2. the Test flight a player sees
  // (today the tab bar's #phFly; an older release has none - its buttons all call the same ask, PHONE_FLY_UX.ask, as GATE PHONETRIP does)
  const fly = W.document.getElementById('phFly');
  out.steps.phFly = { present: !!fly, hidden: !!(fly && fly.hidden) };
  const n0 = (W.FLYDIY_TRIPS || []).length, links0 = P.rec.links, c0 = Date.now();
  if (fly && !fly.hidden) { fly.click(); out.steps.path = 'phFly'; }
  else if (W.PHONE_FLY_UX && W.PHONE_FLY_UX.ask) { W.PHONE_FLY_UX.ask(); out.steps.path = 'PHONE_FLY_UX.ask'; }
  else throw new Error('no Test flight on this release (no #phFly, no PHONE_FLY_UX)');
  const done = await P.until(() => { const L = W.FLYDIY_TRIPS || [], t = L[L.length - 1]; return L.length > n0 && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone' && !inShed(); }, 1800000);
  out.steps.rollout = { done: !!done, wallS: Math.round((Date.now() - c0) / 1000), links: P.rec.links - links0,
    trips: (W.FLYDIY_TRIPS || []).slice(n0).map(t => ({ kind: t.kind, ms: t.ms, ran: (t.steps || []).filter(s => s.ran).map(s => s.id + ':' + Math.round(s.ms || 0)) })) };
  log('rolled out: ' + JSON.stringify(out.steps.rollout).slice(0, 300));
  // 3. the flight's own frames: 30 s
  P.rec.resetUsed();
  const s0 = simT(); await P.until(() => false, 30000); const s1 = simT();
  const used = new Set(P.rec.progUsed);
  out.steps.flight = { simT: [s0, s1], used: used.size, linksDuring: P.rec.links - links0 - out.steps.rollout.links };
  // 4. the lists
  const A = progs(), gIds = new Set(G0.map(p => p.id));
  // OWNERS (Perf 28 Dec: the 87 unnamed need owners before anyone can cut them): every material in the world's and the shed's
  // scenes, through three's own renderer.properties (its map of programs by key), names the programs it was compiled into:
  // userData.progOwner, else the material's name, else its type plus the object's name. A program no scene material names
  // (the depth / distance variants, a material gone) says so
  const owners = new Map();
  try { const R = W.FLYDIY_RENDERER, FP = W.FLIGHT_PROBE, scs = [];
    for (const k of ['scene', 'hangarScene']) { const v = FP && FP[k]; const sc = typeof v === 'function' ? v() : v; if (sc && sc.traverse && scs.indexOf(sc) < 0) scs.push(sc); }
    for (const sc of scs) sc.traverse(o => { const ms = o.material ? [].concat(o.material) : []; if (o.customDepthMaterial) ms.push(o.customDepthMaterial); if (o.customDistanceMaterial) ms.push(o.customDistanceMaterial);
      for (const m of ms) { let pr; try { pr = R.properties.get(m); } catch (e) { continue; } if (!pr || !pr.programs) continue;
        const who = (m.userData && m.userData.progOwner) || m.name || (m.type + (o.name ? ' on ' + o.name : (o.parent && o.parent.name ? ' under ' + o.parent.name : '')));
        for (const prog of pr.programs.values()) { if (!prog || prog.id == null) continue; const S = owners.get(prog.id) || new Set(); S.add(who); owners.set(prog.id, S); } } });
  } catch (e) { out.ownersErr = String(e.message || e).slice(0, 200); }
  const row = p => ({ id: p.id, name: p.name, used: used.has(p.id), key: p.key, owners: owners.has(p.id) ? [...owners.get(p.id)].slice(0, 6) : ['(no scene material)'] });
  out.field = A.filter(p => !gIds.has(p.id)).map(row);
  out.garageUsedInFlight = A.filter(p => gIds.has(p.id) && used.has(p.id)).map(p => ({ id: p.id, name: p.name }));
  out.counts = { garage: G0.length, all: A.length, field: out.field.length, fieldUsed: out.field.filter(p => p.used).length,
    garageUsedInFlight: out.garageUsedInFlight.length, usedTotal: used.size };
  // by name: how many keys a material family took on the field, how many of them drew
  const fam = {};
  for (const p of out.field) { const f = fam[p.name] || (fam[p.name] = { n: 0, used: 0 }); f.n++; if (p.used) f.used++; }
  out.families = Object.entries(fam).sort((a, b) => b[1].n - a[1].n).map(([name, f]) => ({ name, n: f.n, used: f.used }));
  // by owner: how many field programs each owner took, how many drew in the flight (a program shared by owners counts for each)
  const own = {}; for (const p of out.field) for (const w of p.owners) { const f = own[w] || (own[w] = { n: 0, used: 0 }); f.n++; if (p.used) f.used++; }
  out.byOwner = Object.entries(own).sort((a, b) => b[1].n - a[1].n).map(([owner, f]) => ({ owner, n: f.n, used: f.used }));
  log('counts ' + JSON.stringify(out.counts));
  console.log(JSON.stringify(out, null, 1));
  try { P.close(); } catch (e) {}
  process.exit(0);
})().catch(e => { console.error('field_programs: ' + (e && e.stack || e)); process.exit(1); });
