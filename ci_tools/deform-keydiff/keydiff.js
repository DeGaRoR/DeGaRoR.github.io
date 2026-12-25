// [CLOUD] DEFORM deform-keydiff (A0 25 Dec, Planes' sweep): which rows of the size key move when the PLAYER loads the
// aeroplane - a passenger, fuel to 15 %, both, baggage, the balance panel's exact spec (balance.js at()), def.spec - and
// whether the build then applies its card's map (applied / stale) with the same members
const fs = require('fs'), path = require('path'), R = process.cwd();
const C = require(path.join(R, 'tools/flight_core.js')), LB = require(path.join(R, 'tools/_load_build.js'));
const src = fs.readFileSync(path.join(R, 'tools/size_cards.js'), 'utf8'), CARDS = eval(src.match(/const CARDS = (\[[\s\S]*?\]);/)[1]);
const keyObj = s => { const S = C.genSizeCanon(s), c = C.certStrip(S); delete c.sizing; delete c.cooling;
  if (Array.isArray(c.engines)) for (const e of c.engines) if (e && typeof e === 'object') delete e.sound;
  for (const k of ['Vtop', 'Vd', 'etaD', 'V1', 'cs', 'maker', 'Pcap', 'pitchAuto', 'pitchAutoV']) if (c.prop) delete c.prop[k];
  return C.genSizeTidy(c); };
const diff = (a, b, p, out) => {
  if (JSON.stringify(a) === JSON.stringify(b)) return out;
  if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set(Object.keys(a).concat(Object.keys(b)))) diff(a[k], b[k], p + (Array.isArray(a) ? '[' + k + ']' : '.' + k), out); return out; }
  out.push(p + ': ' + JSON.stringify(a) + ' -> ' + JSON.stringify(b)); return out; };
const topo = d => d.beams.map(b => C.genSizeKey(b) + (b.cls || '') + (b.mat || '') + (b.seam || '')).join('|');
const fields = {};
for (const f of CARDS) {
  const spec = LB.loadBuild(path.join(R, f)).spec; if (!spec.sizing || !spec.sizing.map) continue;
  const d0 = C.buildGen(JSON.parse(JSON.stringify(spec))), S = d0.spec, seats = Math.max(1, S.seats | 0), Lf = (S.fuel && S.fuel.litres) || 0;
  const k0 = keyObj(spec), t0 = topo(d0);
  const V = {
    'def.spec': () => JSON.parse(JSON.stringify(S)),
    'a passenger': () => { const c = C.genSpecAtFuel(S, Lf); c.cabin.pilots = 1; c.cabin.pax = Math.max(0, Math.min(seats, 2) - 1); c.cabin.occupied = null; return c; },
    'fuel 15 %': () => C.genSpecAtFuel(S, Math.max(4, 0.15 * Lf)),
    'both': () => { const c = C.genSpecAtFuel(S, Math.max(4, 0.15 * Lf)); c.cabin.pilots = 1; c.cabin.pax = seats - 1; c.cabin.occupied = null; return c; },
    'baggage +20': () => { const c = JSON.parse(JSON.stringify(S)); c.cabin.baggage = ((c.cabin && c.cabin.baggage) || 0) + 20; return c; },
    'balance panel at()': () => { const c = C.genSpecAtFuel(S, 0.5 * Lf); c.cabin.pilots = 1; c.cabin.pax = seats - 1; c.cabin.occupied = null; c.cabin.baggage = ((S.cabin && S.cabin.baggage) || 0) + 10; return c; },
    'raw card, fuel 15 %': () => C.genSpecAtFuel(JSON.parse(JSON.stringify(spec)), Math.max(4, 0.15 * Lf)),
  };
  const row = [];
  for (const [nm, mk] of Object.entries(V)) {
    const s = mk(), dd = diff(k0, keyObj(s), '', []);
    for (const x of dd) { const p = x.split(':')[0]; fields[p] = (fields[p] || 0) + 1; }
    const d = C.buildGen(s), st = d.parts.sizing ? (d.parts.sizing.applied ? 'applied' : d.parts.sizing.stale ? 'STALE' : '?') : 'none';
    row.push(nm + ' ' + st + (topo(d) === t0 ? '' : ' MEMBERS DIFFER') + (dd.length ? ' [' + dd.slice(0, 6).join('; ') + (dd.length > 6 ? ' +' + (dd.length - 6) : '') + ']' : ''));
  }
  console.log(path.basename(f, '.json') + ':\n  ' + row.join('\n  '));
}
console.log('\nKEY ROWS THAT MOVED (count over cards x variants):'); for (const [p, n] of Object.entries(fields).sort((a, b) => b[1] - a[1])) console.log('  ' + n + '  ' + p);
