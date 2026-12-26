#!/usr/bin/env node
// ci input truex-1 (not for merging): A0's first question on the user's T-RUEX (26 Dec) - does TODAY's garage, opening the
// listed card (builds/cessna172r_2026-11-08.json) and saving it, re-derive the numbers the user's card differs by (seats,
// tail.Sv, cabin.h, cooling.face, gear.twY, the fuselage profile, the engine's height)? Then those are not the user's change.
// Also: the user's card opened and saved again - does it stand to itself? From flyDiy/: node ci_input/truex/rederive.js
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..', '..');
const OLD = 'builds/cessna172r_2026-11-08.json', NEW = 'builds/cessna172r_2026-12-26.json';
const flat = (o, p, out) => { if (o && typeof o === 'object') { for (const k of Object.keys(o)) flat(o[k], p ? p + '.' + k : k, out); } else out[p] = o; return out; };
const diff = (a, b, tol) => { const A = flat(a, '', {}), B = flat(b, '', {}), ks = new Set([...Object.keys(A), ...Object.keys(B)]), out = [];
  for (const k of ks) { const x = A[k], y = B[k];
    if (typeof x === 'number' && typeof y === 'number' ? Math.abs(x - y) > (tol || 0) : JSON.stringify(x) !== JSON.stringify(y)) out.push([k, x, y]); }
  return out; };
(async () => {
  const { openPage } = require(path.join(ROOT, 'tools', '_page_node.js'));
  let P = null;
  const saveOf = async file => {
    if (P) { try { P.close(); } catch (e) {} }
    P = await openPage({ quiet: true, storage: { 'flydiy.wip': fs.readFileSync(path.join(ROOT, file), 'utf8') }, query: 'fleet=0' });
    const W = P.win, run = c => vm.runInContext(c, P.ctx);
    await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
    await P.until(() => !!W.CAGE_UI, 60000);
    await P.until(() => false, 6000);
    W.requestAnimationFrame = () => 0;
    for (let i = 0; i < 3; i++) { W.CAGE_UI.build(); await P.until(() => false, 1500); }
    return JSON.parse(run('JSON.stringify(window.GARAGE_SPEC.get())'));
  };
  const O = JSON.parse(fs.readFileSync(path.join(ROOT, OLD), 'utf8')).spec, U = JSON.parse(fs.readFileSync(path.join(ROOT, NEW), 'utf8')).spec;
  const Os = await saveOf(OLD), Us = await saveOf(NEW);
  const show = (t, L) => { console.log('\n== ' + t + ': ' + L.length + ' paths'); for (const [k, x, y] of L) console.log('  ' + k + ': ' + JSON.stringify(x) + ' -> ' + JSON.stringify(y)); };
  const WATCH = /^(cabin\.(h|halfW|seatsX|seatsKg|glazedM2)|tail\.(Sv|vChord)|cooling\.|gear\.(y|twY)|fuselage\.(profile|tailBot|tailTop|cowlDeck)|engines\.0\.(x|y)|wings\.0\.yRoot|controls\.rudder\.chord|finish\.decals\.regW)/;
  show('the listed card as filed -> opened and saved in today\'s garage (the derived rows only)', diff(O, Os, 1e-9).filter(r => WATCH.test(r[0])));
  show('today\'s save of the listed card -> the user\'s card (the derived rows only; what is left is the user\'s change, or a cowl/nose row\'s effect)', diff(Os, U, 1e-9).filter(r => WATCH.test(r[0])));
  show('the listed card as filed -> today\'s save (every row)', diff(O, Os, 1e-9));
  show('the user\'s card as filed -> opened and saved again (every row; empty = it stands to itself)', diff(U, Us, 1e-9));
  console.log('\nDONE');
  process.exit(0);
})().catch(e => { console.log('ERROR ' + (e && e.stack || e)); process.exit(1); });
