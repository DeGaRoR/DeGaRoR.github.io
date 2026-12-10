// DIAG (never to land): the certificate key of every plane on the player's list, as the game of ONE tree works it out.
//   node cert_keys.js dump <flyDiy tree> <flyDiy tree holding the plane files> <out.json>
//   node cert_keys.js diff <before.json> <after.json> [label]
// Each plane is joined by the tree's own load door (tools/_load_build.js, one child process per plane: nothing leaks from the
// plane before). key = the bench's fingerprint with no page defaults (the strictest reading: every non-minor row as written),
// and the stripped spec it hashes, so a moved key names its fields.
'use strict';
const fs = require('fs'), path = require('path');
const [, , MODE, A, B, OUT] = process.argv;
const flat = (o, p, r) => { if (o && typeof o === 'object') { for (const k of Object.keys(o)) flat(o[k], p + '.' + k, r); if (!Object.keys(o).length) r[p] = Array.isArray(o) ? '[]' : '{}'; } else r[p] = o; return r; };
if (MODE === 'dump') {
  const T = path.resolve(A), F = path.resolve(B);
  const C = require(path.join(T, 'tools', 'flight_core.js')), LB = require(path.join(T, 'tools', '_load_build.js')), BE = require(path.join(T, 'src', 'viewer', 'bench.js'));
  const L = JSON.parse(fs.readFileSync(path.join(F, 'builds', 'lists', 'plane_lists.json'), 'utf8')).planes
    .filter(r => r.file && ['reproduction', 'original', 'story', 'wip'].includes(r.list));
  const out = { physics: C.PHYSICS_V, cert: C.GEN_CERT_V, planes: {} };
  for (const r of L) {
    const t0 = Date.now(), k = r.n + ' ' + r.name;
    try {
      const J = LB.loadBuild(path.join(F, r.file)).spec, M = C.certMajorOf(C.certStrip(J));
      out.planes[k] = { list: r.list, bench: BE.benchFingerprint(J, null), procure: C.procureFp(J), groups: M.groups, strip: C.certStrip(J) };
    } catch (e) { out.planes[k] = { list: r.list, err: String(e && e.message || e).slice(0, 400) }; }
    console.log(k + ': ' + (out.planes[k].err ? 'ERROR ' + out.planes[k].err : out.planes[k].bench) + ' (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)');
  }
  fs.writeFileSync(OUT, JSON.stringify(out));
  console.log('DUMP ' + Object.keys(out.planes).length + ' planes, ' + Object.values(out.planes).filter(p => p.err).length + ' errors, PHYSICS_V ' + out.physics);
} else if (MODE === 'diff') {
  const a = JSON.parse(fs.readFileSync(A, 'utf8')), b = JSON.parse(fs.readFileSync(B, 'utf8')), lab = OUT || 'diff';
  let same = 0, moved = 0, bad = 0; const fields = {};
  for (const k of Object.keys(a.planes)) {
    const x = a.planes[k], y = b.planes[k];
    if (!y || x.err || y.err) { bad++; console.log('  ?     ' + k + ': ' + ((x.err || (y && y.err)) || 'missing')); continue; }
    if (x.bench === y.bench && x.procure === y.procure) { same++; continue; }
    moved++;
    const fa = flat(x.strip, '', {}), fb = flat(y.strip, '', {}), d = [...new Set([...Object.keys(fa), ...Object.keys(fb)])].filter(q => fa[q] !== fb[q]);
    for (const q of d) { const g = q.replace(/\.\d+(?=\.|$)/g, '[]'); fields[g] = (fields[g] || 0) + 1; }
    console.log('  MOVED ' + k + ' [' + x.list + '] groups ' + Object.keys(x.groups).filter(g => x.groups[g] !== y.groups[g]).join(',') + ': ' + d.length + ' fields: ' + d.slice(0, 12).map(q => q.slice(1) + ' ' + fa[q] + ' -> ' + fb[q]).join('; '));
  }
  console.log('KEYS ' + lab + ': ' + same + ' the same, ' + moved + ' moved, ' + bad + ' unread; PHYSICS_V ' + a.physics + ' -> ' + b.physics + ', GEN_CERT_V ' + a.cert + ' -> ' + b.cert);
  if (moved) console.log('  fields (planes): ' + Object.entries(fields).sort((p, q) => q[1] - p[1]).slice(0, 60).map(e => e[0].slice(1) + ' ' + e[1]).join(', '));
}
