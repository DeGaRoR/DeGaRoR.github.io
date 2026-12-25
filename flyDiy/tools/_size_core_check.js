#!/usr/bin/env node
// GATE SIZECORE (draft, WS-524 / WS-585, the user 23 Dec ~19:45-20:08): THE RATING LIST AND THE PASS IN THE CORE.
//   node tools/_size_core_check.js
// A  the rating list: the old four at their indices and values, utility and transport appended, the transport by its
//    weight (14 CFR 25.337(b): 2.1 + 24,000/(W+10,000) lb, 2.5..3.8) and its -1.0 g negative (25.337(c))
// B  the signature carries the rating: the same frame under two ratings signs differently
// C  the pass (genSize, one round): a map, the kg by class, its signature the unsized build's; the map applied by
//    buildGen (parts.sizing.applied); another rating makes it stale (the unsized build flies, parts.sizing.stale)
//    and the map is mirror-symmetric (a member and its mirror take the larger r: the two wings are built alike)
// D  the bench worker's 'size' job and the page's roll-out hold are wired (source)
// E  the stamp is the certificate's design: sound, cooling verdicts, livery, registration, wear keep the map; a spar drops it
// F  one stamp on every path (GEN_SIZE_V 5): joined, def.spec, migrated, preStol, a JSON round trip - and strict (span, chord, strut, engine, material)
// G  the player's loading never drops the map (GEN_SIZE_V 6): every sized card, every path that rebuilds at a loading - and
//    strict: a tank's design capacity or station still moves the stamp
// H  strengthening never makes a plane unstable (A0 25 Dec): the PC-6's map is HELD by the pass, the build flies it as drawn,
//    the garage never starts a job on a held design - and a card whose map keeps it stable is sized as before
// I  a merge never silently unsizes a plane (A0 25 Dec): every listed aeroplane's map stamp against its build's, through the
//    page chain - a card that carries a map must match (or read HELD); a stale one says: node tools/size_cards.js --resign
'use strict';
const fs = require('fs'), path = require('path');
const T = __dirname, ROOT = path.join(T, '..');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

console.log('A. THE RATING LIST');
{ const K = C.GEN_CATEGORY_KEYS;
  ok(K.join() === 'normal,light,sailplane,aerobatic,utility,transport', 'A the keys in the row\'s order: ' + K.join());
  ok(C.GEN_CATEGORY.normal.nz === 3.8 && C.GEN_CATEGORY.light.nz === 3.0 && C.GEN_CATEGORY.sailplane.nz === 5.3 && C.GEN_CATEGORY.aerobatic.nz === 6.0,
     'A the old four keep their g (no saved build moves)');
  ok(C.genCatNz({ category: 'utility' }) === 4.4, 'A utility +4.4 (14 CFR 23.337(a))');
  const lb = kg => kg / 0.45359237, far = kg => Math.max(2.5, Math.min(3.8, 2.1 + 24000 / (lb(kg) + 10000)));
  const t = [1000, 5000, 12000, 30000, 80000].map(kg => [kg, C.genCatNz({ category: 'transport' }, kg)]);
  ok(t.every(([kg, n]) => Math.abs(n - far(kg)) < 1e-9), 'A transport by weight: ' + t.map(([kg, n]) => kg + ' kg ' + n.toFixed(2)).join(', '));
  ok(t[0][1] === 3.8 && t[4][1] === 2.5, 'A transport capped at 3.8 (light) and floored at 2.5 (heavy), 14 CFR 25.337(b)');
  ok(C.GEN_CATEGORY.transport.negG === 1.0, 'A transport negative -1.0 g (14 CFR 25.337(c))');
  ok(Object.keys(C.GEN_CATEGORY).every(k => /\+\d/.test(C.GEN_CATEGORY[k].name)), 'A every label shows its g');
  const page = fs.readFileSync(path.join(T, '_cage_page5.js'), 'utf8');
  ok(/\['certCat',\s*'rating', 0, 5, 1,/.test(page), 'A the garage row is the one list (certCat, 0..5)');
}

const spec0 = LB.loadBuild(path.join(ROOT, 'builds', 'cub_2026-09-20.json')).spec;
const clone = o => JSON.parse(JSON.stringify(o));
console.log('B. THE SIGNATURE CARRIES THE RATING');
{ const d = C.buildGen(clone(spec0));
  const sN = C.genSizeSig(d.beams, spec0, undefined), sU = C.genSizeSig(d.beams, spec0, 'utility');
  ok(sN === C.genSizeSig(d.beams, spec0, 'normal'), 'B absent = normal');
  const sp2 = clone(spec0); sp2.paint = { body: '#123456' }; sp2.aging = { hours: 99 }; sp2._frame = { x: 1 };
  ok(C.genSizeSig(d.beams, sp2, undefined) === sN, 'B the paint, the wear and the build\'s own keepings leave it alone');
  const sp3 = clone(spec0); sp3.cage = Object.assign({}, sp3.cage, { certCat: 4 });
  ok(C.genSizeSig(d.beams, sp3, undefined) !== sN, 'B a design row moves it (the rating row in the spec)');
  ok(sN !== sU, 'B the same frame, normal vs utility: ' + sN + ' / ' + sU);
}

console.log('C. THE PASS (one round, the Cub)');
{ const t0 = Date.now();
  const Z = C.genSize(clone(spec0), { rounds: 1 });
  const s = (Date.now() - t0) / 1000;
  ok(Z && Z.map && typeof Z.kg.total === 'number' && Z.rating === 'normal', `C a map of ${Object.keys(Z.map).length} members, +${Z.kg.total} kg, ${Z.short} short, ${s.toFixed(1)} s`);
  ok(Object.values(Z.map).every(r => r > 1 && r <= Z.pass.cap + 1e-9), 'C every ratio past 1 and under the cap');
  { const dm = C.buildGen(clone(spec0)), prs = C.genCertMirrorAll(dm), K = b => C.genSizeKey(dm.beams[b]);
    const odd = prs.filter(([i, j]) => (Z.map[K(i)] || 1) !== (Z.map[K(j)] || 1));
    ok(prs.length > 0 && !odd.length && Z.pass.sym === 1, `C the two sides built alike: ${prs.length} mirror pairs, ${odd.length} differ`); }
  const d0 = C.buildGen(clone(spec0));
  ok(Z.of === C.genSizeSig(d0.beams, spec0, d0.spec.category), 'C its signature is the unsized build\'s');
  const sp = clone(spec0); sp.sizing = Z;
  const dS = C.buildGen(sp);
  ok(dS.parts.sizing && dS.parts.sizing.applied, 'C buildGen applies it: ' + JSON.stringify(dS.parts.sizing && { applied: dS.parts.sizing.applied, n: dS.parts.sizing.n, kg: dS.parts.sizing.kg }));
  const su = clone(sp); su.cage = Object.assign({}, su.cage, { certCat: 4 });
  const dU = C.buildGen(su);
  ok(dU.spec.category === 'utility' && dU.parts.sizing && dU.parts.sizing.stale, 'C another rating (utility): stale, the unsized build');
  ok(dU.beams.length === d0.beams.length, 'C the stale build has the frame\'s members');
  const sr = clone(sp); sr.paint = { body: '#654321' };
  ok(C.buildGen(sr).parts.sizing.applied, 'C a repaint keeps it applied');
  const sf = clone(sp); sf._frame = dS.spec._frame;
  ok(C.buildGen(sf).parts.sizing.applied, 'C the sized build\'s resolved spec re-fed keeps it applied (its _frame moved with the CG)');
}

console.log('D. THE WIRING');
{ const bw = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'bench_worker.js'), 'utf8');
  const app = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8');
  ok(/job\.kind === 'size'/.test(bw) && /J\.kind === 'size'/.test(bw) && /genSizeSteps: typeof genSizeSteps/.test(bw), 'D the worker runs the core\'s pass');
  // SIZE-BG (A0 25 Dec, the user's standing rules; was 'D the roll-out waits'): the roll-out NEVER waits and kills the job;
  // the job runs only in an idle garage (30 s), dies out of it, never on the phone rung; the shipped index first
  const ro = app.slice(app.indexOf('function rollOut('), app.indexOf('function rollOut(') + 1500);
  ok(!/sizeHold/.test(app) && /\n    sizeKill\(\);/.test(ro), 'D the roll-out never waits, and kills a running sizing job');
  ok(/const SIZE_SETTLE_MS = (\d+);/.test(app) && +app.match(/const SIZE_SETTLE_MS = (\d+);/)[1] >= 30000, 'D the job starts only after 30 s of an idle garage');
  ok(/if \(inGarage\) sizeTick\(\); else if \(SZS\.job\) sizeKill\(\);/.test(app), 'D out of the garage the job dies (never in a flight)');
  ok(/SZS\.job && SZS\.job\.sig !== sig\) sizeKill\(\)/.test(app), 'D an edit kills the running job');
  ok(/sizing_index\.json/.test(app) && /sizeLow\(\)/.test(app) && /window\.SIZE_STATE = /.test(app), 'D the shipped index first; no job on the phone rung; SIZE_STATE');
}
// E  THE STAMP IS THE CERTIFICATE'S DESIGN (GEN_SIZE_V 4, A0 25 Dec; GATE AUDIOENG section 8 found the sound row moving it):
//    what does not withdraw the certificate keeps the map - the engine's sound, the join's cooling verdicts (Brutus-3's
//    ring / band, top level and per unit), the livery (paint, finish: the seat cloth's look is a finish section), the
//    registration (meta), the wear, the load aboard (fuel, cargo kg: the certificate's minor blocks); a design row drops
//    it - a spar, the rating - and so does structure added (a cargo bay's length, a pod's mounts: new members)
console.log('E. THE STAMP IS THE CERTIFICATE\'S DESIGN (the shipped Cub card)');
{ const card = LB.loadBuild(path.join(ROOT, 'builds', 'cub_2026-09-20_corrected.json')).spec;
  const d = C.buildGen(clone(card)), sig = s => C.genSizeSig(d.beams, s, d.spec.category), s0 = sig(card);
  ok(C.GEN_SIZE_V === 6 && card.sizing && card.sizing.v === 6 && card.sizing.of === s0 && d.parts.sizing && d.parts.sizing.applied,
     'E the card\'s v' + (card.sizing && card.sizing.v) + ' map is this design\'s and applied (' + s0 + ')');
  const keep = (what, f) => { const s = clone(card); f(s); ok(sig(s) === s0 && C.buildGen(s).parts.sizing.applied, 'E ' + what + ': the map stays'); };
  keep('the engine\'s sound changed', s => { s.engines[0].sound = Object.assign({}, s.engines[0].sound, { voice: 'test-voice', gain: 0.5 }); });
  keep('the engine\'s sound row removed', s => { delete s.engines[0].sound; });
  keep('the cooling verdicts (ring / band, and per unit)', s => { s.cooling = Object.assign({}, s.cooling, { ring: 'red', band: 'hot', units: [{ ring: 'amber', band: 'warm' }] }); });
  keep('a new livery (paint and finish)', s => { s.paint = Object.assign({}, s.paint, { base: '#123456', trim: '#abcdef' }); s.finish = Object.assign({}, s.finish, { sections: { seat: { tint: '#802020' } } }); });
  keep('a new registration', s => { s.meta = Object.assign({}, s.meta, { reg: 'F-TEST', name: 'another name' }); });
  keep('the wear', s => { s.aging = { years: 40, hours: 1500 }; });
  // the LOAD aboard keeps it, as it keeps the certificate (certStrip's MINOR blocks; Engines 25 Dec: refuelling or loading
  // cargo must never make a sized card fly unsized) - but a cargo bay's length or a belly pod ADDS MEMBERS: the frame's
  // half of the stamp moves and the map drops (re-sized in the garage), the frame read on its own beams
  keep('the fuel aboard (45 -> 20 l)', s => { s.fuel = Object.assign({}, s.fuel, { litres: 20 }); });
  keep('the cargo aboard (15 kg)', s => { s.cargo = Object.assign({}, s.cargo, { kg: 15 }); });
  const dropF = (what, f) => { const s = clone(card); f(s); const b = C.buildGen(s); ok(b.beams.length !== d.beams.length && b.parts.sizing && b.parts.sizing.stale && C.genSizeSig(b.beams, s, b.spec.category) !== s0, 'E ' + what + ': members added (' + d.beams.length + ' -> ' + b.beams.length + '), the map goes'); };
  dropF('a cargo bay (0.4 m long: structure)', s => { s.cargo = Object.assign({}, s.cargo, { kg: 15, len: 0.4 }); });
  dropF('a belly pod fitted (its mounts: structure)', s => { s.pod = { on: 1, loadKg: 20 }; });
  const drop = (what, f) => { const s = clone(card); f(s); const b = C.buildGen(s); ok(sig(s) !== s0 && b.parts.sizing && b.parts.sizing.stale, 'E ' + what + ': the map goes (stale, the unsized build)'); };
  drop('a spar (the root spar cap x 1.5)', s => { s.wings[0].sparCap = 1.5; });
  drop('the rating (utility)', s => { s.cage = Object.assign({}, s.cage, { certCat: 4 }); });
}

// F  ONE STAMP ON EVERY PATH (GEN_SIZE_V 5, A0 25 Dec: DMGCERT's page bench thread, TOUR r5 and Planes' STOL proof flew
//    the map STALE - the same aeroplane written down another way): every sized card, built from the joined spec (the
//    game), from its own def.spec (the page's bench thread), migrated, with the tail's nulls taken off (STOL's preStol)
//    and through a JSON round trip of def.spec (the Lab's save, a worker's copy): the same stamp, the map applied, the
//    same node masses to the last digit; no stale map counted on the list planes. And strict the other way: on the Cub,
//    one negative per family the builder reads (span, chord, strut, engine, material) moves the stamp and drops the map
console.log('F. ONE STAMP ON EVERY PATH (GEN_SIZE_V 5)');
{ const src = fs.readFileSync(path.join(T, 'size_cards.js'), 'utf8'), blk = src.slice(src.indexOf('const CARDS = ['), src.indexOf('];', src.indexOf('const CARDS = [')));
  const cards = (blk.match(/'builds\/[^']+\.json'/g) || []).map(s => s.slice(1, -1));
  const stale0 = C.GEN_SIZE_STALE.n;
  const nodeM = d => d.nodes.map(n => n.m).join(',');
  const stamp = d => C.genSizeSig(d.beams, d.spec, d.spec.category);
  let n = 0;
  for (const f of cards) {
    const J = LB.loadBuild(path.join(ROOT, f)).spec;
    if (!J.sizing || !J.sizing.map) continue;
    n++;
    const dJ = C.buildGen(clone(J)), D = dJ.spec;
    const P = clone(J); if (P.tail) for (const q of ['ctl', 'stabUp', 'stabDn']) if (P.tail[q] == null) delete P.tail[q];
    const paths = { 'def.spec': clone(D), migrated: C.genMigrateSpec(clone(D)), preStol: P, 'JSON round trip': JSON.parse(JSON.stringify(D)) };
    const bad0 = [];
    if (!(dJ.parts.sizing && dJ.parts.sizing.applied)) bad0.push('joined: not applied');
    for (const k in paths) {
      const d = C.buildGen(paths[k]);
      if (!(d.parts.sizing && d.parts.sizing.applied)) bad0.push(k + ': ' + (d.parts.sizing && d.parts.sizing.stale ? 'STALE' : 'none'));
      else if (nodeM(d) !== nodeM(dJ)) bad0.push(k + ': node masses differ');
      else if (stamp(d) !== stamp(dJ)) bad0.push(k + ': stamp differs');
    }
    ok(!bad0.length, 'F ' + path.basename(f, '.json') + ': the map applied, one stamp, the same masses on the joined spec, def.spec, migrated, preStol, a JSON round trip' + (bad0.length ? ' - ' + bad0.join('; ') : ''));
  }
  ok(n >= 19, 'F every sized card read (' + n + ')');
  ok(C.GEN_SIZE_STALE.n === stale0, 'F no stale map on any list plane\'s path (' + (C.GEN_SIZE_STALE.n - stale0) + ' new)');
  const card = LB.loadBuild(path.join(ROOT, 'builds', 'cub_2026-09-20_corrected.json')).spec, s0 = C.genSizeSpecKey(card);
  const neg = (what, f) => { const s = clone(card); f(s); const b = C.buildGen(s); ok(C.genSizeSpecKey(s) !== s0 && b.parts.sizing && b.parts.sizing.stale, 'F (strict) ' + what + ': the stamp moves, the map goes'); };
  neg('the span (x 1.05)', s => { s.wings[0].span = +(s.wings[0].span * 1.05).toFixed(3); });
  neg('the chord (x 1.05)', s => { s.wings[0].chord = +(s.wings[0].chord * 1.05).toFixed(3); });
  neg('the struts (2 -> 1)', s => { s.bracing = Object.assign({}, s.bracing, { struts: s.bracing && s.bracing.struts === 1 ? 2 : 1 }); });
  // (the engine: 00_registry names - an unknown type resolves to the default, as the builder reads it)
  neg('the engine (another type)', s => { s.engines[0].type = s.engines[0].type === 'o200_eprops' ? 'a65_sensenich74' : 'o200_eprops'; });
  neg('the fuselage material', s => { s.fuselage = Object.assign({}, s.fuselage, { material: s.fuselage && s.fuselage.material === 'wood' ? 'aluminium' : 'wood' }); });
}

// G  THE PLAYER'S LOADING NEVER DROPS THE MAP (GEN_SIZE_V 6, A0 25 Dec: Planes' W&B sweep - every build at another loading
//    printed SIZING STALE, the envelope's corners and the balance panel read the unsized aeroplane). Every path that REBUILDS
//    at a loading (Game's sweep, 25 Dec: in flight nothing rebuilds - freight, mission passengers and stops, baggage at the
//    roll-out go through sim.setFreight, the burn and the water dump through setNodeMass, and there is no refuel or partial
//    fuel start; what rebuilds is the garage's edit and roll-out (buildGen of the spec), and every chart or corner built
//    through genSpecAtFuel), on every sized card: the map applied, the stamp the card's, the same members with the same
//    sections - only the loading differs. Strict the other way: a tank's design capacity, its station, a water tank's size
//    are structure and mass - the stamp moves and the map goes
console.log('G. THE PLAYER\'S LOADING NEVER DROPS THE MAP (GEN_SIZE_V 6)');
{ const src = fs.readFileSync(path.join(T, 'size_cards.js'), 'utf8'), blk = src.slice(src.indexOf('const CARDS = ['), src.indexOf('];', src.indexOf('const CARDS = [')));
  const cards = (blk.match(/'builds\/[^']+\.json'/g) || []).map(s => s.slice(1, -1)), stale0 = C.GEN_SIZE_STALE.n;
  const topo = d => d.beams.map(b => C.genSizeKey(b) + (b.cls || '') + (b.mat || '') + (b.seam || '')).join('|');
  const sect = d => d.beams.map(b => (+b.A || 0).toPrecision(9)).join(',');
  const stamp = d => C.genSizeSig(d.beams, d.spec, d.spec.category);
  const ROWS = {}; let n = 0;
  for (const f of cards) {
    const J = LB.loadBuild(path.join(ROOT, f)).spec; if (!J.sizing || !J.sizing.map) continue; n++;
    const dJ = C.buildGen(clone(J)), D = dJ.spec, seats = Math.max(1, D.seats | 0), Lf = (D.fuel && D.fuel.litres) || 0, Lres = Lf > 10 ? Math.max(4, 0.15 * Lf) : Lf;   // (the reserves as the game's corners and balance panel take them: a glider's 0 l stays 0)
    const crew = (c, k) => { c.cabin = c.cabin || {}; c.cabin.pilots = 1; c.cabin.pax = Math.max(0, k - 1); c.cabin.occupied = null; return c; };
    const V = {
      'a passenger': () => crew(C.genSpecAtFuel(D, Lf), Math.min(seats, 2)),
      'fuel to 15 %': () => C.genSpecAtFuel(D, Lres),
      'both (full cabin, 15 %)': () => crew(C.genSpecAtFuel(D, Lres), seats),
      'baggage +20 kg': () => { const c = clone(D); c.cabin = Object.assign({}, c.cabin, { baggage: ((D.cabin && D.cabin.baggage) || 0) + 20 }); return c; },
      'a seat toggled in the garage': () => { const c = clone(D); c.cabin = Object.assign({}, c.cabin, { occupied: Array.from({ length: seats }, (x, i) => i !== 1) }); return c; },
      'refuelled (15 % then full)': () => C.genSpecAtFuel(C.genSpecAtFuel(D, Lres), Lf),
      'the balance panel (half fuel, full cabin, +10 kg)': () => { const c = crew(C.genSpecAtFuel(D, 0.5 * Lf), seats); c.cabin.baggage = ((D.cabin && D.cabin.baggage) || 0) + 10; return c; },
      'cargo aboard (+15 kg)': () => { const c = clone(D); c.cargo = Object.assign({}, c.cargo, { kg: ((D.cargo && D.cargo.kg) || 0) + 15 }); return c; },
    };
    if (D.water && Array.isArray(D.water.vessels) && D.water.vessels.length) {
      V['water ballast half'] = () => { const c = clone(D); for (const v of c.water.vessels) v.fill = 0.5; return c; };
      V['water ballast dumped'] = () => { const c = clone(D); for (const v of c.water.vessels) v.fill = 0; return c; };
    }
    const bad0 = [];
    for (const [nm, mk] of Object.entries(V)) {
      const d = C.buildGen(mk()); ROWS[nm] = (ROWS[nm] || 0) + 1;
      if (!(d.parts.sizing && d.parts.sizing.applied)) bad0.push(nm + ': ' + (d.parts.sizing && d.parts.sizing.stale ? 'STALE' : 'none'));
      else if (stamp(d) !== stamp(dJ)) bad0.push(nm + ': stamp differs');
      else if (topo(d) !== topo(dJ)) bad0.push(nm + ': members differ');
      else if (sect(d) !== sect(dJ)) bad0.push(nm + ': sections differ');
    }
    ok(!bad0.length, 'G ' + path.basename(f, '.json') + ': ' + Object.keys(V).length + ' loadings - the map applied, the card\'s stamp, the same members and sections' + (bad0.length ? ' - ' + bad0.join('; ') : ''));
  }
  ok(n >= 19, 'G every sized card read (' + n + '): ' + Object.entries(ROWS).map(([k, v]) => k + ' x' + v).join(', '));
  ok(C.GEN_SIZE_STALE.n === stale0, 'G no stale map at any loading (' + (C.GEN_SIZE_STALE.n - stale0) + ' new)');
  // strict: the tank is structure
  const card = LB.loadBuild(path.join(ROOT, 'builds', 'cub_2026-09-20_corrected.json')).spec, s0 = C.genSizeSpecKey(card);
  const neg = (what, base, f) => { const s = clone(base), k0 = C.genSizeSpecKey(base); f(s); const b = C.buildGen(s); ok(C.genSizeSpecKey(s) !== k0 && b.parts.sizing && b.parts.sizing.stale, 'G (strict) ' + what + ': the stamp moves, the map goes'); };
  neg('the tank bigger (45 -> 54 l design)', card, s => { s.energy.vessels[0].capacity = 54; s.fuel = Object.assign({}, s.fuel, { litres: 54 }); });
  neg('the tank bigger, its design capacity kept beside a drained one (designCap 45 -> 54)', card, s => { const v = s.energy.vessels[0]; v.designCap = 54; v.capacity = 20; });
  neg('the tank moved (nose -> wing root)', card, s => { s.energy.vessels[0].bay = 'wingRoot'; s.fuel = Object.assign({}, s.fuel, { tank: 'wing' }); });
  const ls4 = cards.find(x => /ls4/.test(x));
  if (ls4) { const L4 = LB.loadBuild(path.join(ROOT, ls4)).spec; if (L4.water && L4.water.vessels && L4.water.vessels.length) neg('the LS4\'s water tank bigger (x 1.2)', L4, s => { s.water.vessels[0].capacity = +(s.water.vessels[0].capacity * 1.2).toFixed(1); }); }
}

// H  STRENGTHENING NEVER MAKES A PLANE UNSTABLE (A0 25 Dec): the PC-6's fleet-cut map put 19.7 kg in its tail and took its
//    full-cabin corner from +0.7 % to -1.4 %; a held-out card is no guard (a player's one edit moves the stamp and the garage's
//    idle job sized it again), so the rule sits in the pass itself (66_gen_cert genSizeBalance): a map that takes the worst
//    loading corner from >= 0 to < 0 is never applied - the answer is HELD, written into the design, the structure line says
//    so, and the garage starts no job on it however long it stays idle
console.log('H. STRENGTHENING NEVER MAKES A PLANE UNSTABLE');
{ const P6 = LB.loadBuild(path.join(ROOT, 'builds', 'candidates', 'pc6_drafting_2026-11-11.json')).spec;
  const FX = JSON.parse(fs.readFileSync(path.join(T, 'fixtures', 'pc6_sizing_fleetcut_map.json'), 'utf8'));
  const B = C.genSizeBalance(clone(P6), FX.map);
  ok(!B.ok && B.smDrawn >= 0 && B.smSized < 0, 'H the PC-6 with its fleet-cut map (' + Object.keys(FX.map).length + ' members, +' + FX.kg.total + ' kg): worst corner ' + B.smDrawn + ' as drawn -> ' + B.smSized + ' with the map (' + B.at + '): held');
  const Z = C.genSize(clone(P6), { start: FX.map, rounds: 0 });
  ok(Z && Z.held && !Z.map && Z.held.smSized < 0, 'H the pass itself (genSize from that map) answers HELD, no map (' + JSON.stringify(Z && Z.held) + ')');
  const S = clone(P6); S.sizing = Z; const dH = C.buildGen(S), dU = C.buildGen(clone(P6));
  ok(dH.parts.sizing && dH.parts.sizing.held && dH.beams.every((b, i) => b.A === dU.beams[i].A), 'H the held design builds as drawn (every section the unsized one) and reads held');
  const FP = C.genFicheSizing ? C.genFicheSizing(dH) : null;
  ok(!C.genFicheSizing || (FP && FP.held), 'H the fiche reads held (' + JSON.stringify(FP) + ')');
  const app = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'app.js'), 'utf8'), fp = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'fiche_physics.js'), 'utf8');
  ok(/if \(Z && \(Z\.applied \|\| Z\.held\)\) return null;/.test(app), 'H the garage starts no job on a held design (app.js sizeSigNow: applied or held -> no signature, no job)');
  ok(/strengthening would make it unstable/.test(fp), 'H the structure line says why (fiche_physics sizingRow)');
  const cub = LB.loadBuild(path.join(ROOT, 'builds', 'cub_2026-09-20_corrected.json')).spec, BC = C.genSizeBalance(clone(cub), cub.sizing && cub.sizing.map);
  ok(BC.ok && cub.sizing && cub.sizing.map, 'H the Cub\'s map keeps it stable (' + BC.smDrawn + ' -> ' + BC.smSized + '): sized as before');
}

// I  A MERGE NEVER SILENTLY UNSIZES A PLANE (A0 25 Dec: trial-4 merged Brutus-3's list and REDS asked whether any listed plane
//    lost its map). One line per listed aeroplane (official_planes.json's rows, each to its plane_lists file): the card's map
//    stamp, the build's stamp through the page chain, match / HELD / no map / STALE - no STALE allowed: the cure is
//    node tools/size_cards.js --resign (it proves the map still holds on the new frame), then --index
console.log('I. A MERGE NEVER SILENTLY UNSIZES A PLANE (every listed aeroplane: map stamp vs build stamp)');
{ const LS = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'plane_lists.json'), 'utf8')).planes || [], byN = {}, seen = new Set(), st = { match: 0, held: 0, none: 0, stale: 0 };
  for (const p of LS) byN[p.n] = p;
  for (const row of JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'official_planes.json'), 'utf8')).rows || []) {   // (the official list: what a player can pick)
    const p = byN[row] || {};
    const f = p.file; if (!f || seen.has(f) || !fs.existsSync(path.join(ROOT, f))) continue; seen.add(f);
    const raw = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')), Z = (raw.spec || raw).sizing;
    if (!Z || !(Z.map || Z.held)) { st.none++; continue; }
    let line, okk;
    try { const spec = LB.loadBuild(path.join(ROOT, f)).spec, d = C.buildGen(clone(spec)), P = d.parts.sizing || {}, sig = C.genSizeSig(d.beams, spec, d.spec.category);
      const k = P.applied ? 'match' : P.held ? 'held' : 'stale'; st[k]++; okk = k !== 'stale';
      line = String(p.n).padStart(3) + ' ' + String(p.name || '').slice(0, 26).padEnd(26) + ' map ' + Z.of + ' build ' + sig + '  ' + k.toUpperCase();
    } catch (e) { st.stale++; okk = false; line = String(p.n).padStart(3) + ' ' + f + ' ERR ' + e.message.slice(0, 100); }
    console.log('    ' + line);
    if (!okk) ok(false, 'I row ' + p.n + ' (' + f + '): its map does not match its build - node tools/size_cards.js --resign, then --index');
  }
  ok(st.stale === 0 && st.match > 0, 'I every listed aeroplane that carries a map flies it: ' + JSON.stringify(st));
}

console.log(bad ? `GATE SIZECORE: FAIL (${bad})` : 'GATE SIZECORE: PASS');
process.exit(bad ? 1 : 0);
