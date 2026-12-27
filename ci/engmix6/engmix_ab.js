#!/usr/bin/env node
// engmix_ab.js - ENGINE-MIX E4-1's A/B (cloud job): every card the game lists (builds/lists/plane_lists.json) and every
// test copy, through two cores, the spec the game flies (from THIS tree's load door, once) handed to both.
//   node engmix_ab.js specs <flyDiy dir> <out specs.json>        the joined specs (this tree's page chain)
//   node engmix_ab.js dump <flight_core.js> <specs.json> <out.txt> one line per card: sha1 of the resolved spec, of the
//                                                                  built nodes (mass + position), of the cost ledger
//   node engmix_ab.js diff <a.txt> <b.txt>                         "AB: n of N identical" and every card that differs
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const [mode, a1, a2, a3] = process.argv.slice(2);
const sha = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 16);
if (mode === 'specs') {
  const ROOT = path.resolve(a1), LB = require(path.join(ROOT, 'tools', '_load_build.js'));
  const LIST = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds', 'lists', 'plane_lists.json'), 'utf8')).planes;
  const files = LIST.map(p => p.file).filter(Boolean);
  const TC = path.join(ROOT, 'tools', 'fixtures', 'test_copies');
  for (const f of fs.readdirSync(TC)) if (f.endsWith('.json')) files.push('tools/fixtures/test_copies/' + f);
  const out = [];
  for (const f of [...new Set(files)]) {
    try { out.push({ file: f, spec: LB.loadBuild(f).spec }); } catch (e) { out.push({ file: f, err: String(e.message).slice(0, 200) }); }
  }
  fs.writeFileSync(a2, JSON.stringify(out));
  console.log('specs: ' + out.filter(o => o.spec).length + ' joined, ' + out.filter(o => o.err).length + ' failed');
} else if (mode === 'dump') {
  const C = require(path.resolve(a1)), L = JSON.parse(fs.readFileSync(a2, 'utf8')), lines = [];
  for (const o of L) {
    if (!o.spec) { lines.push(o.file + ' JOINFAIL'); continue; }
    try {
      const S = C.resolveSpec(JSON.parse(JSON.stringify(o.spec)));
      const d = C.buildGen(JSON.parse(JSON.stringify(o.spec)));
      const nodes = d.nodes.map(n => [n.m, n.p[0], n.p[1], n.p[2]].map(v => +v.toPrecision(15)).join(',')).join(';');
      // (E4-2: the solver too - standing and climbing thrust, then one second at full throttle: the burn and every node)
      let fly = '-';
      try { const sim = C.makeSim(d, null), t = [sim.thrustAt(0, 0, 0), sim.thrustAt(40, 0, 1500)];
        sim.ctl.thr = 1; for (let i = 0; i < 60; i++) sim.step(1 / 60);
        fly = sha(t.concat([sim.fuel.burnKgH, sim.fuel.drawKW || 0], Array.from(sim.p), Array.from(sim.out.rpmEng || [])).map(v => String(+(+v).toPrecision(15))).join(','));
      } catch (e) { fly = 'SIMERR_' + String(e.message).slice(0, 60).replace(/\s+/g, '_'); }
      lines.push(o.file + ' ' + sha(JSON.stringify(S)) + ' ' + sha(nodes) + ' ' + sha(JSON.stringify((d.parts && d.parts.ledger) || {})) + ' ' + d.nodes.length + ' fly ' + fly);
    } catch (e) { lines.push(o.file + ' ERROR ' + String(e.message).slice(0, 120).replace(/\s+/g, '_')); }
  }
  fs.writeFileSync(a3, lines.join('\n') + '\n');
  console.log('dump: ' + lines.length + ' cards');
} else if (mode === 'diff') {
  const A = fs.readFileSync(a1, 'utf8').trim().split('\n'), B = fs.readFileSync(a2, 'utf8').trim().split('\n');
  const bad = A.filter((l, i) => l !== B[i]);
  console.log('AB: ' + (A.length - bad.length) + ' of ' + A.length + ' identical (resolved spec, nodes, ledger, one second of flight)' + (A.length === B.length ? '' : ' - LENGTHS DIFFER ' + B.length));
  for (const l of bad) console.log('  DIFF ' + l + '\n       ' + (B[A.indexOf(l)] || ''));
  process.exit(bad.length || A.length !== B.length ? 1 : 0);
} else { console.log('usage: see the header'); process.exit(2); }
