// REDS: the BIT-PINS re-pin pass - re-take each bit-pin gate's pins on the tree in hand (run it on master) and print
// old -> new per row. It never commits; the walk results decide which rows may be re-pinned (each step accepted).
// usage: node repin_bitpins.js <flyDiy root> [ENGCONFIG] [POD] [SKIS] [DMGFABRIC]   (default: all four)
//   ENGCONFIG: tools/_engconfig_check.js --pin -> the PIN rows in the gate file (values replaced in place, comments kept)
//   POD:       tools/_pod_check.js --bless, then --bless-bytes -> tools/_pod_base.json
//   SKIS:      tools/_skis_check.js --bless -> tools/fixtures/skis/base.json
//   DMGFABRIC: the gate run, its "4-5. the base's bytes" hashes -> the BASE object in tools/_dmg_fabric_check.js
//              (BASE[k-nm-off] = the damage-OFF run's bits; BASE[k-nm-on] = damage ON with the ties disabled)
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const ROOT = path.resolve(process.argv[2] || '.'), T = path.join(ROOT, 'tools');
const want = process.argv.slice(3).map(s => s.toUpperCase());
const on = g => !want.length || want.includes(g);
const run = (args, wall) => {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28, timeout: wall * 1000, env: Object.assign({}, process.env, { FLYDIY_STALE_OK: '1' }) });
  console.log('  ran ' + args.join(' ') + ' (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s, exit ' + r.status + ')');
  if (r.status !== 0) console.log((r.stderr || '').slice(-1500));
  return (r.stdout || '') + (r.stderr || '');
};
const rd = f => fs.readFileSync(f, 'utf8');
const flat = (o, p = '', out = {}) => { for (const k in o) { const v = o[k]; if (v && typeof v === 'object' && !Array.isArray(v)) flat(v, p + k + '.', out); else out[p + k] = JSON.stringify(v); } return out; };
const diffJson = (a, b) => { const A = flat(a), B = flat(b); let n = 0;
  for (const k of new Set(Object.keys(A).concat(Object.keys(B)))) if (A[k] !== B[k]) { n++; console.log('    ' + k + ': ' + A[k] + ' -> ' + B[k]); }
  console.log('  ' + n + ' value(s) moved'); return n; };
const summary = {};

if (on('ENGCONFIG')) {
  console.log('== ENGCONFIG');
  const f = path.join(T, '_engconfig_check.js'); let s = rd(f);
  const out = run(['tools/_engconfig_check.js', '--pin'], 600);
  let n = 0, miss = [];
  for (const m of out.matchAll(/^  '([^']+)': '([^']*)',$/gm)) {
    const [, k, v] = m, esc = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp("('" + esc + "': ')([^']*)(')");
    const old = (s.match(re) || [])[2];
    if (old == null) { miss.push(k); continue; }
    if (old !== v) { n++; console.log('    ' + k + ': ' + old + ' -> ' + v); s = s.replace(re, '$1' + v + '$3'); }
  }
  if (miss.length) console.log('  NOT IN PIN (left alone): ' + miss.join(', '));
  fs.writeFileSync(f, s); console.log('  ' + n + ' row(s) moved'); summary.ENGCONFIG = n;
}
if (on('POD')) {
  console.log('== POD');
  const f = path.join(T, '_pod_base.json'), a = JSON.parse(rd(f));
  run(['tools/_pod_check.js', '--bless'], 600); run(['tools/_pod_check.js', '--bless-bytes'], 600);
  summary.POD = diffJson(a, JSON.parse(rd(f)));
}
if (on('SKIS')) {
  console.log('== SKIS');
  const f = path.join(T, 'fixtures', 'skis', 'base.json'), a = JSON.parse(rd(f));
  run(['tools/_skis_check.js', '--bless'], 900);
  summary.SKIS = diffJson(a, JSON.parse(rd(f)));
}
if (on('DMGFABRIC')) {
  console.log('== DMGFABRIC');
  const f = path.join(T, '_dmg_fabric_check.js'); let s = rd(f);
  const out = run(['tools/_dmg_fabric_check.js'], 1800);
  let n = 0, got = 0;
  for (const m of out.matchAll(/(cub|metal) (t25|t0): damage (OFF - the base's bits|ON with the ties disabled \(GEN_COVER\.on = false\) - the base's physics, its bits) \(([0-9a-f]{12})\)/g)) {
    const key = m[1] + '-' + m[2] + (m[3].startsWith('OFF') ? '-off' : '-on'), v = m[4]; got++;
    const re = new RegExp("('" + key + "': ')([0-9a-f]{12})(')"), old = (s.match(re) || [])[2];
    if (old !== v) { n++; console.log('    ' + key + ': ' + old + ' -> ' + v); s = s.replace(re, '$1' + v + '$3'); }
  }
  if (got !== 8) console.log('  ONLY ' + got + ' of 8 base hashes read - BASE left as it was'); else fs.writeFileSync(f, s);
  console.log('  ' + n + ' value(s) moved'); summary.DMGFABRIC = got === 8 ? n : 'INCOMPLETE';
}
console.log('SUMMARY ' + JSON.stringify(summary));
