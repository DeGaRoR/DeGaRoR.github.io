// tm_arch.js - deform-tailmodes (d): the Archaeopteryx's stab-rock mode (base 7.27 Hz) with the stab fittings' k x2 / x4 / x10. Two sets:
// ringk = 535/536/581/582 (exactly the four ring_k.js scaled: fit4 marginal, fit10 dead) and stabfit = every stab fitting (H* to S*/TP*).
// Each variant: tm_modes.js --vec; "the same mode" = the variant's mode with the largest MAC (squared projection of the mass-normalised shapes) on the
// base stab-rock mode; also the variant's lowest tail mode.   node ../ci/deform-tailmodes/tm_arch.js   (from flyDiy/)
'use strict';
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const ME = path.join(__dirname, 'tm_modes.js'), FILE = 'builds/archaeopteryx_2026-11-10.json', TMP = path.join(__dirname, 'arch_vec');
fs.mkdirSync(TMP, { recursive: true });
const run = kx => { const vf = path.join(TMP, (kx || 'base').replace(/[:,]/g, '_') + '.json');
  const out = execFileSync('node', [ME, FILE, '--quiet', '--vec=' + vf, '--watch=535,536,581,582'].concat(kx ? ['--kx=' + kx] : []), { encoding: 'utf8' });
  return { R: JSON.parse(out.split('\n').find(l => l.startsWith('RESULT ')).slice(7)), V: JSON.parse(fs.readFileSync(vf, 'utf8')) }; };
const base = run(''), b0 = base.V.modes.find(m => m.tail >= 0.5 && /stab rock antisym/.test(m.shape)) || base.V.modes.find(m => m.tail >= 0.5);
{ let ring = null; for (const md of base.V.modes) { const w = md.watch, sh = w.reduce((s, x) => s + x[1], 0); if (Math.sign(w[1][2]) === Math.sign(w[3][2])) continue; if (!ring || sh > ring.sh) ring = { k: md.k, hz: md.hz, sh, tail: md.tail, shape: md.shape }; }
  console.log('BASE ring mode (max 535/536/581/582 share, 536/582 opposite): mode ' + ring.k + ' ' + ring.hz.toFixed(2) + ' Hz, share ' + (100 * ring.sh).toFixed(1) + ' %, tail ' + (100 * ring.tail).toFixed(1) + ' %, ' + ring.shape); }
console.log('BASE: stab-rock mode ' + b0.k + ' ' + b0.hz.toFixed(2) + ' Hz (' + b0.shape + ', tail ' + (100 * b0.tail).toFixed(1) + ' %)');
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const rows = [];
for (const set of ['ringk', 'stabfit']) for (const m of [2, 4, 10]) {
  const r = run(set + ':' + m); let best = null;
  for (const md of r.V.modes) { const mac = dot(md.v, b0.v) ** 2 / (dot(md.v, md.v) * dot(b0.v, b0.v)); if (!best || mac > best.mac) best = { k: md.k, hz: md.hz, mac, tail: md.tail, shape: md.shape }; }
  // the ring's mode: the largest strain share in 535/536/581/582 among the modes with 536 and 582 stretching in OPPOSITE senses (ring_k's (F536 - F582)/2)
  let ring = null; for (const md of r.V.modes) { const w = md.watch, sh = w.reduce((s, x) => s + x[1], 0); if (Math.sign(w[1][2]) === Math.sign(w[3][2])) continue; if (!ring || sh > ring.sh) ring = { k: md.k, hz: md.hz, sh, tail: md.tail, shape: md.shape }; }
  r.ring = ring;
  const t1 = r.R.tail1;
  rows.push({ set, m, best, ring, t1 });
  console.log(set.padEnd(8) + ' k x' + String(m).padEnd(3) + ': same mode (MAC ' + best.mac.toFixed(3) + ') = mode ' + best.k + ' ' + best.hz.toFixed(2) + ' Hz, tail ' + (100 * best.tail).toFixed(1) + ' %, ' + best.shape +
    ' | ring mode (max 535/536/581/582 share, 536/582 opposite) ' + (ring ? 'mode ' + ring.k + ' ' + ring.hz.toFixed(2) + ' Hz, share ' + (100 * ring.sh).toFixed(1) + ' %, tail ' + (100 * ring.tail).toFixed(1) + ' %, ' + ring.shape : 'none') + ' | lowest tail mode ' + (t1 ? t1.hz + ' Hz ' + t1.shape + ' (tail ' + (100 * t1.tail).toFixed(1) + ' %)' : 'none <= 40 Hz'));
}
fs.writeFileSync(path.join(__dirname, 'arch_d.json'), JSON.stringify({ base: { k: b0.k, hz: b0.hz, shape: b0.shape }, rows }));
