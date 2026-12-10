// SCRATCH, never for master. The Super Petrel V4.2 with the rows changed, each against the book (real_check --quick, the maker's LS sheet); then the prototype wing's strength and book figures.
// node tools/_scratch_petrel_book.js <out dir>     (from flyDiy/)
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process'), R = path.join(__dirname, '..'), OUT = path.resolve(process.argv[2]); fs.mkdirSync(OUT, { recursive: true });
const J = JSON.parse(fs.readFileSync(path.join(R, 'builds/candidates/superpetrel_V4_2.json'), 'utf8'));
const V = [['card', {}], ['both_carbon', { wgCons: 1, w2Cons: 1 }], ['lower_carbon', { w2Cons: 1 }], ['upper_carbon', { wgCons: 1 }], ['both_aluspar', { wgCons: 7, w2Cons: 7 }], ['lower_aluspar', { w2Cons: 7 }], ['upper_aluspar', { wgCons: 7 }], ['both_glass', { wgCons: 6, w2Cons: 6 }],
  ['both_13pc', { wgThick: 13, w2Thick: 13 }], ['both_14pc', { wgThick: 14, w2Thick: 14 }], ['lower_14pc', { w2Thick: 14 }], ['strong', { certCat: 2 }], ['carbon_13pc', { wgCons: 1, w2Cons: 1, wgThick: 13, w2Thick: 13 }], ['flying_wires', { bpWires: 2 }],
  ['PROTO_carbonspar_fabric_0.45', { wgCons: 7, w2Cons: 7 }, '0.45'], ['PROTO_carbonspar_fabric_0.6', { wgCons: 7, w2Cons: 7 }, '0.6'], ['PROTO_carbonspar_fabric_0.8', { wgCons: 7, w2Cons: 7 }, '0.8']];
for (const [name, rows, cover] of V) { const j = JSON.parse(JSON.stringify(J)); Object.assign((j.spec || j).cage, rows); const f = path.join(OUT, name + '.build.json'); fs.writeFileSync(f, JSON.stringify(j));
  const env = Object.assign({}, process.env, cover ? { PROTO_COVER: cover, FLYDIY_JOIN_NOCACHE: '1', NODE_OPTIONS: '--require ' + path.join(__dirname, '_scratch_proto.js') } : {}), run = (a, l) => { const r = spawnSync(process.execPath, a, { cwd: R, env, encoding: 'utf8', maxBuffer: 1 << 28, timeout: 1200e3 }); fs.writeFileSync(path.join(OUT, name + l), (r.stdout || '') + '\n' + (r.stderr || '')); return r.status; };
  const t = Date.now(), a = run(['tools/real_check.js', '--build=' + f, '--ref=petrel', '--water', '--land', '--quick', '--json=' + path.join(OUT, name + '.json')], '.book.txt');
  let b = ''; if (cover) b = ' strength exit ' + run(['tools/_scratch_petrel_variants.js', f, '--asis'], '.strength.txt'); console.log(name + ' book exit ' + a + b + ' ' + ((Date.now() - t) / 1000).toFixed(0) + ' s'); }
console.log('JOB END petrel-book');
