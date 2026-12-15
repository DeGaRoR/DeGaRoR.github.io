#!/usr/bin/env node
// _planeload_probe.js <out dir> - a PROBE, never lands: where the JavaScript of "open another aeroplane" goes (garage.js
// loadSpec: 10.5 s and 11.3 s in one task on the user's 1660). The page in node, the Cessna on the stand, then four openings
// from the garage list, each under V8's own sampling profiler: the inclusive tree below loadSpec, the top self times, and
// the number of calls of the editor's build and the flown model's rebuild. Wall times are THIS machine's: read the shares.
const fs = require('fs'), path = require('path'), insp = require('inspector');
const ROOT = path.join(__dirname, '..'), OUT = process.argv[2] || '.';
const LIST = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes;
const ses = new insp.Session(); ses.connect();
const post = (m, p) => new Promise((res, rej) => ses.post(m, p, (e, r) => e ? rej(e) : res(r)));
const short = c => (c.functionName || '(anon)') + ' ' + (c.url || '').replace(/.*[\\/]/, '') + ':' + (c.lineNumber + 1);
function digest(prof) {
  const by = new Map(prof.nodes.map(n => [n.id, Object.assign({ self: 0, kids: [] }, n)]));
  for (const n of by.values()) for (const k of n.children || []) n.kids.push(by.get(k));
  for (let i = 0; i < prof.samples.length; i++) { const n = by.get(prof.samples[i]); if (n) n.self += (prof.timeDeltas[i] || 0) / 1000; }
  const incl = n => { if (n.t !== undefined) return n.t; n.t = n.self; for (const k of n.kids) n.t += incl(k); return n.t; };
  for (const n of by.values()) incl(n);
  const heads = [...by.values()].filter(n => n.callFrame.functionName === 'loadSpec');
  // merge the samples below every loadSpec node by path
  const merge = ns => { const m = new Map(); for (const n of ns) for (const k of n.kids) { const s = short(k.callFrame); let e = m.get(s); if (!e) m.set(s, e = { s, t: 0, self: 0, ns: [] }); e.t += k.t; e.self += k.self; e.ns.push(k); } return [...m.values()].sort((a, b) => b.t - a.t); };
  const total = heads.reduce((a, n) => a + n.t, 0), lines = ['loadSpec total ' + total.toFixed(0) + ' ms'];
  const walk = (ns, d) => { if (d > 14) return; for (const e of merge(ns)) { if (e.t < total * 0.015) continue; lines.push('  '.repeat(d) + e.t.toFixed(0) + ' ms (self ' + e.self.toFixed(0) + ') ' + e.s); walk(e.ns, d + 1); } };
  walk(heads, 1);
  const self = new Map(), add = n => { const s = short(n.callFrame); self.set(s, (self.get(s) || 0) + n.self); for (const k of n.kids) add(k); };
  heads.forEach(add);
  lines.push('-- self, below loadSpec'); for (const [s, t] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 40)) lines.push('  ' + t.toFixed(0) + ' ms ' + s);
  return lines.join('\n');
}
(async () => {
  const { openPage } = require('./_page_node.js');
  const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, 'builds/cessna172r_2026-11-08.json'), 'utf8') };
  const hooks = { afterScript(name, P) { if (/gfx_settings\.js$/.test(name) && P.win.GFX) P.win.GFX.set('preset', 'gamer'); } };
  const P = await openPage({ quiet: true, storage, hooks, query: 'gfx=gamer&town=0&fleet=0' }), W = P.win;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  await P.until(() => !!W.GARAGE_SPEC && !!W.EDITOR_VIEWS, 60000); await P.until(() => false, 8000);
  await post('Profiler.enable'); await post('Profiler.setSamplingInterval', { interval: 500 });
  for (const n of [1, 50, 41, 12]) {                        // the Cub, the Cessna, a floatplane, the DC-3
    const p = LIST.find(x => x.n === n); if (!p) { console.log('no list row', n); continue; }
    let sync = 0, build = 0; const B0 = W.BUILD_SYNC, U = W.CAGE_UI, b0 = U && U.build;
    if (B0) W.BUILD_SYNC = function () { sync++; return B0.apply(this, arguments); };
    if (b0) U.build = function () { build++; return b0.apply(this, arguments); };
    await post('Profiler.start'); const t0 = Date.now();
    W.GARAGE_SPEC.openListed(p); await P.until(() => false, 15000);
    const { profile } = await post('Profiler.stop');
    if (B0) W.BUILD_SYNC = B0; if (b0) U.build = b0;
    const txt = '#### ' + n + ' ' + p.name + ' (wall ' + (Date.now() - t0) + ' ms with its frames; BUILD_SYNC ' + sync + ', CAGE_UI.build ' + build + ')\n' + digest(profile);
    fs.writeFileSync(path.join(OUT, 'planeload_' + n + '.txt'), txt); console.log(txt + '\n');
  }
  console.log('PLANELOAD PROBE: done'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
