#!/usr/bin/env node
// WS-505 probe (never to land): the baked fiches' Integrity verdicts, before (git <ref>) vs after (the working tree's rebake).
// node fichediff.js [ref=HEAD]   from flyDiy/
'use strict';
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ref = process.argv[2] || 'HEAD', OUT = 'media/fiches';
const show = p => { try { return execSync(`git show ${ref}:flyDiy/${p}`, { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch (e) { return null; } };
const IXn = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8')).fiches || {};
const IXo = (JSON.parse(show(OUT + '/index.json') || '{}').fiches) || {};
const fileOf = (e, old) => { const at = e.physicsAt || (((e.pics && e.pics.side) || '').split('/')[0] + '/physics.json'); return OUT + '/' + at; };
const tagOf = (M, i) => M.tags ? M.tags[M.nodes[i][4]] : '?';
const name = (M, f) => { if (!f) return '-'; if (f.bi < 0) return 'the wing (no member)'; const b = M.beams[f.bi]; if (!b) return '#' + f.bi;
  return '#' + f.bi + ' ' + (M.CLS ? M.CLS[b[2]] : f.cls) + ' ' + tagOf(M, b[0]) + '-' + tagOf(M, b[1]) + ' ' + f.how; };
let changed = 0;
const rows = [];
for (const [k, e] of Object.entries(IXn)) {
  const pn = fileOf(e), po = IXo[k] ? fileOf(IXo[k]) : null;
  const Dn = fs.existsSync(pn) ? JSON.parse(fs.readFileSync(pn, 'utf8')) : null, so = po && show(po), Do = so ? JSON.parse(so) : null;
  const Ln = Dn && Dn.load, Lo = Do && Do.load;
  const vo = Lo ? Lo.verdict : '-', vn = Ln ? Ln.verdict : '-', ch = vo !== vn;
  if (ch) changed++;
  rows.push([ch ? 'CHANGED' : 'same', k, vo, vn, Ln && Ln.breakAt != null ? Ln.breakAt.toFixed(2) + ' g' : '', Ln && Dn ? name(Dn.model, Ln.breakFirst) : '',
    Dn && Dn.destroy && Dn.destroy.brokeAt != null ? 'destroy ' + Dn.destroy.brokeAt.toFixed(2) + ' g' : '', Dn ? 'v' + Dn.v : 'no file']);
}
rows.sort((a, b) => (a[0] === b[0] ? 0 : a[0] === 'CHANGED' ? -1 : 1));
for (const r of rows) console.log(r.join(' | '));
console.log(`### ${rows.length} fiches, ${changed} verdicts changed`);
