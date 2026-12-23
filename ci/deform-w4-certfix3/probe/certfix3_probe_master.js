// ci/deform-w4-certfix3/certfix3_probe.js - helper 23's certfix_probe.js (ci/deform-w4-certfix/table/) with ONE addition:
// row.certKey = genCertKey(def) (the certificate store's key) and the key in the envelope file; and (round 3) a second in-memory
// edit: genCertForces records out.stepsKept = whether the five load steps did better (out.steps = 5 is the core's own mark
// that a case was retried in load steps); the put record carries steps and stepsKept. Otherwise unchanged.
// certfix3_probe_master.js = certfix3_probe_RP.js (what R and P ran) with one change: the stepsKept edit is skipped when the
// core has no load steps (master 8dec759d6); every other line the same.
// (original header) a node PROBE (no gate): the certificate and the bench to destruction on one
// side (the card claude/deform-certconv-wip 575b38134 or master 8dec759d6), for the builds named in a keys file.
// Run from flyDiy/ of that side's built worktree:  node <path>/certfix_probe.js <side> <keys.txt> <shard> <nShards> <out.jsonl> <envDir>
// keys.txt: lines "<i> <key>" (certconv's list index and key; a key "file#patchKey" is the validated table's patched twin).
// The core: tools/flight_core.js compiled IN MEMORY with ONE instrumentation edit (nothing on disk is changed): put(name, Fb)
// in genCertifySteps reports each static case's solve (conv, res when the core has it, iters) to globalThis.__PUT before
// its own test. The certificate's own unconv list (card only) is copied as it is.
// envDir/<i>.json gets the final envelopes: names, Ft, Fc, byT, byC (N), and each member's end tags.
'use strict';
const path = require('path'), fs = require('fs'), Module = require('module');
const ROOT = process.cwd(), T = path.join(ROOT, 'tools');
const LB = require(path.join(T, '_load_build.js'));
const [side, KEYS, shard, nSh, OUT, ENV] = [process.argv[2], process.argv[3], +process.argv[4], +process.argv[5], process.argv[6], process.argv[7]];
const KL = fs.readFileSync(KEYS, 'utf8').trim().split('\n').map(l => { const s = l.indexOf(' '); return { i: +l.slice(0, s), key: l.slice(s + 1) }; });
let src = fs.readFileSync(path.join(T, 'flight_core.js'), 'utf8');
const EDITS = [['const put = (name, Fb) => { if (!Fb) return;', 'const put = (name, Fb) => { if (globalThis.__PUT) globalThis.__PUT(name, Fb); if (!Fb) return;'],
  ['    if (!(rn < rn0)) { u.set(u0);', '    out.stepsKept = (rn < rn0); if (!(rn < rn0)) { u.set(u0);']];
for (const [o, n] of EDITS) { const k = src.split(o).length - 1; if (k === 0 && o.indexOf('rn0') >= 0) { console.log('(no load steps in this core: the stepsKept edit skipped)'); continue; } if (k !== 1) throw new Error('anchor found ' + k + ' times: ' + o); src = src.replace(o, () => n); }
const fn = path.join(T, 'flight_core_certfix');   // (no .js: the core's freshness check skips it)
const m = new Module(fn, module); m.filename = fn; m.paths = Module._nodeModulePaths(T); m._compile(src, fn);
const C = m.exports;
fs.mkdirSync(ENV, { recursive: true });
const tagOf = (def, b) => b.a + '(' + (def.nodes[b.a].tag || '-') + ')-' + b.b + '(' + (def.nodes[b.b].tag || '-') + ')';
for (let q = 0; q < KL.length; q++) {
  if (q % nSh !== shard) continue;
  const { i, key } = KL[q], h = key.indexOf('#'), file = h >= 0 ? key.slice(0, h) : key, patchKey = h >= 0 ? key.slice(h + 1) : null;
  const row = { side, i, key };
  const t0 = Date.now();
  try {
    const lb = LB.loadBuild(file, patchKey ? { patch: LB.VALIDATED[patchKey].patch } : undefined);
    if (lb.errors && lb.errors.length) row.loadErrors = lb.errors;
    const def = C.buildGen(C.genMigrateSpec(lb.spec));
    row.name = lb.name; row.nb = def.beams.length;
    row.certKey = typeof C.genCertKey === 'function' ? C.genCertKey(def) : 'genCertKey not exported';
    const puts = [];
    globalThis.__PUT = (name, Fb) => puts.push(Fb ? { name, conv: Fb.conv, res: Fb.res, iters: Fb.iters, steps: Fb.steps || 0, stepsKept: Fb.stepsKept === undefined ? null : Fb.stepsKept } : { name, nul: true });
    const t1 = Date.now();
    const cert = C.genCertify(def);
    row.certMs = Date.now() - t1;
    delete globalThis.__PUT;
    row.v = cert.v; row.limit = cert.limit; row.ult = cert.ult; row.nCases = cert.names.length; row.nPut = puts.length;
    row.puts = puts; row.unconv = cert.unconv || null;
    const t2 = Date.now();
    const FD = C.genFicheDestroy(def, { cert });
    row.destroyMs = Date.now() - t2;
    row.verdict = FD.ok ? FD.verdict : 'NOT RUN: ' + FD.why; row.brokeAt = FD.brokeAt; row.breakAt = FD.breakAt; row.yieldAt = FD.yieldAt; row.brokeKey = FD.brokeKey || null;
    row.firstBreak = FD.firstBreak || null;
    if (FD.firstBreak && FD.firstBreak.beam >= 0) row.firstBreak.tags = tagOf(def, def.beams[FD.firstBreak.beam]);
    fs.writeFileSync(path.join(ENV, i + '.json'), JSON.stringify({ certKey: row.certKey, names: cert.names, Ft: Array.from(cert.Ft), Fc: Array.from(cert.Fc), byT: Array.from(cert.byT), byC: Array.from(cert.byC), tags: def.beams.map(b => tagOf(def, b)) }));
  } catch (err) { row.error = String(err && err.stack || err).slice(0, 600); delete globalThis.__PUT; }
  row.ms = Date.now() - t0;
  fs.appendFileSync(OUT, JSON.stringify(row) + '\n');
  console.log(new Date().toISOString() + ' ' + side + ' ' + i + ' ' + key + ' ' + (row.error ? 'ERROR ' + row.error.split('\n')[0] : 'limit ' + row.limit + ' unconv ' + (row.unconv ? Object.keys(row.unconv).length : 0) + ' cert ' + row.certMs + ' ms verdict ' + row.verdict) + ' (' + row.ms + ' ms)');
}
console.log('SHARD-END ' + side + ' ' + shard + '/' + nSh);
