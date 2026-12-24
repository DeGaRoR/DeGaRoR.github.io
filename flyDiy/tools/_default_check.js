#!/usr/bin/env node
// GATE DEFAULT (G770) — THE PLAYER'S DEFAULT IS THE CUB (row 1's card), AND "THE STOCK BUILD" STILL IS THE OLD STOCK.
//
// The user (2026-09-27): "the default plane should be updated to the cub once and for all". Two halves,
// and a gate for each so neither drifts:
//   1. THE PLAYER. app.js's garage bridge hands garage.js `playerDefaultSpec` as api.defaults(): since the
//      archetypes retired (the user 24 Dec 2026: "only new plane, or pick a plane from the default list") THE
//      DEFAULT LIST'S PIPER CUB - row 1's own card, which tools/build.js inlines in both pages as
//      window.PLAYER_DEFAULT_CARD - read as the load door reads a file, normalised, with a cage (so the boot
//      adopts it and seeds the editor with it); GEN_DEFAULT only on a page without the card. Run here on the
//      ARTIFACT's own text (index.html), its own inlined card. The editor's reset (CAGE_RESET_BUILD) hands back
//      the same aeroplane.
//   2. THE BASELINES. GEN_DEFAULT is still 'Garage Special' (what buildGen() builds, what every node gate
//      and pilot_trace's 'stock' fly), and tools/_stock_pin.js's working build is GEN_DEFAULT with no cage
//      - the envelope the boot does NOT adopt, so a pinned browser rig takes the pre-G770 road (the page's
//      own cage, joined) - and every rig named in that file carries the pin.
//
//   node tools/_default_check.js     -> "GATE DEFAULT: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const T = __dirname;
const C = require(path.join(T, 'flight_core.js'));
const SP = require(path.join(T, '_stock_pin.js'));

const fail = [];
const check = (ok, label, extra) => { if (!ok) fail.push(label + (extra ? ' - ' + extra : '')); return ok; };

// ---- 2. the baselines' stock ---------------------------------------------------------------
check(C.GEN_DEFAULT && C.GEN_DEFAULT.meta && C.GEN_DEFAULT.meta.name === 'Garage Special',
      'GEN_DEFAULT is still the old stock (Garage Special) - the node gates fly it by name', C.GEN_DEFAULT && C.GEN_DEFAULT.meta && C.GEN_DEFAULT.meta.name);
const wip = JSON.parse(SP.stockWip());
check(wip.what === 'flydiy-build' && JSON.stringify(wip.spec) === JSON.stringify(C.GEN_DEFAULT),
      'the pinned working build is GEN_DEFAULT, verbatim');
// app.js's boot adopts a restored build only with a cage; GEN_DEFAULT's null cage takes the old road
check(!(wip.spec.cage && Object.keys(wip.spec.cage).length), 'the pinned build carries no cage (the boot opens the page\'s own cage, as before G770)');
for (const f of ['rollout_perf', 'frame_perf', 'tree_perf', 'met_perf', 'boot_perf', 'program_census', 'sampler_census'])
  check(/_stock_pin\.js/.test(fs.readFileSync(path.join(T, f + '.js'), 'utf8')), 'tools/' + f + '.js carries the stock pin');

// ---- 1. the player's default ----------------------------------------------------------------
const html = fs.readFileSync(path.join(T, '..', 'index.html'), 'utf8');
const dev = fs.readFileSync(path.join(T, '..', 'dev.html'), 'utf8');
const LISTS = JSON.parse(fs.readFileSync(path.join(T, '..', 'builds', 'lists', 'plane_lists.json'), 'utf8'));
const row1 = (LISTS.planes || []).find(p => p && p.n === 1);
check(row1 && row1.file && /cub/i.test(row1.name || ''), "the default list's row 1 is the Piper Cub, with its file", row1 && row1.name);
// the card as the build inlined it, in both pages
const inl = t => { const m = /<script>window\.PLAYER_DEFAULT_CARD=(\{[\s\S]*?\});<\/script>/.exec(t); try { return m ? JSON.parse(m[1]) : null; } catch (e) { return null; } };
const P = inl(html), PD = inl(dev);
const file = row1 && row1.file ? JSON.parse(fs.readFileSync(path.join(T, '..', row1.file), 'utf8')) : null;
check(P && P.n === 1 && row1 && P.file === row1.file, "index.html inlines row 1's card (n 1, its file)", P && (P.n + ' ' + P.file));
check(P && file && JSON.stringify(P.card) === JSON.stringify(file), 'the inlined card is the file, verbatim');
check(PD && P && JSON.stringify(PD) === JSON.stringify(P), 'dev.html inlines the same card');
check(file && file.spec && typeof file.spec.v === 'number', "the card's spec states its version (the load door's cardSpecOf hands back the spec itself)");
const i0 = html.indexOf('function playerDefaultSpec()'), i1 = html.indexOf('if (typeof garageInit === \'function\') garageInit({', i0);
check(i0 > 0 && i1 > i0, 'app.js declares the player\'s default before the garage bridge');
check(/garageInit\(\{\s*defaults: playerDefaultSpec,/.test(html), 'the garage bridge\'s defaults() is playerDefaultSpec');
check(html.indexOf('PLAYER_DEFAULT_ARCH') < 0, 'no archetype key names the default any more');
if (i0 > 0 && i1 > i0 && P && file) {
  const src = html.slice(i0, i1);
  const run = (window) => {
    const box = { window, GEN_DEFAULT: C.GEN_DEFAULT, genNormaliseSpec: C.genNormaliseSpec, console, JSON, Object };
    vm.createContext(box);
    vm.runInContext(src + '\n;this.__f = playerDefaultSpec;', box);
    return box;
  };
  const b = run({ PLAYER_DEFAULT_CARD: P, GARAGE_SPEC: { set: s => { b.__set = s; } } });
  const got = b.__f();
  const want = C.genNormaliseSpec(JSON.parse(JSON.stringify(file.spec)));
  check(got && got.cage && Object.keys(got.cage).length > 0, 'the default carries a cage (the boot adopts it and seeds the editor)');
  check(JSON.stringify(got) === JSON.stringify(want), "the default is row 1's card exactly as the load door reads it");
  check(got && got.meta && /cub/i.test(got.meta.name || ''), 'the default is named as the Cub', got && got.meta && got.meta.name);
  got.cage.__probe = 1;
  check(!('__probe' in b.__f().cage) && !('__probe' in P.card.spec.cage), 'a fresh copy every call (a caller that edits it changes neither the next default nor the inlined card)');
  delete got.cage.__probe;
  b.window.CAGE_RESET_BUILD();
  check(b.__set && JSON.stringify(b.__set) === JSON.stringify(want), "the editor's reset hands back the same Cub, through the shelf");
  const bare = run({});
  check(JSON.stringify(bare.__f()) === JSON.stringify(C.GEN_DEFAULT), 'without the card the default falls back to GEN_DEFAULT');
  // and it builds (the aeroplane the game puts on the stand)
  let ok = false; try { const def = C.buildGen(got); ok = def && def.nodes && def.nodes.length > 0; } catch (e) { ok = false; }
  check(ok, 'the default Cub builds');
}

for (const f of fail) console.log('  FAIL ' + f);
console.log('GATE DEFAULT: ' + (fail.length ? 'FAIL (' + fail.length + ')' : 'PASS'));
process.exit(fail.length ? 1 : 0);
