// pc6lock_probe.js - PROBE ONLY (deform-pc6lock): the certificate per build, one side. Writes nothing in the tree.
// Run from a BUILT flyDiy/:  node --max-old-space-size=5000 pc6lock_probe.js <full|hash> <file> [<file> ...]
// Per build (LB.loadBuild + C.buildGen): def.parts.twOleo (as is), C.genCertify(def) (its time, unconv names), the
// stamped limits fu / fc0 of every member on C.makeSim(def + params.damage + cert) (30_solver certStamp), the envelope
// Ft / Fc; sha256 of [Ft, Fc], of [fu, fc0] (Infinity as a string) and of the unconv names; [full] also every member's
// fu, fc0, its governing tension / compression case (cert.names[byT / byC]), tags, class, and genFicheDestroy(def,{cert})
// (verdict, brokeAt, first break). On a def with a sprung twOleo: the piston (tw-ob) and cylinder (oa-ob) members, their k.
'use strict';
const path = require('path'), crypto = require('crypto'), R = process.cwd(), T = path.join(R, 'tools');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const [mode, ...files] = process.argv.slice(2);
const H = a => crypto.createHash('sha256').update(JSON.stringify(a, (k, v) => (typeof v === 'number' && !isFinite(v)) ? String(v) : v)).digest('hex').slice(0, 16);
for (const f of files) {
  const o = { file: f };
  try {
    const def = C.buildGen(LB.loadBuild(f).spec), B = def.beams, tag = i => def.nodes[i].tag || ('#' + i);
    const TO = def.parts && def.parts.twOleo; o.twOleo = TO ? JSON.parse(JSON.stringify(TO)) : null;
    if (TO && TO.tw >= 0 && TO.ob >= 0 && TO.oa >= 0) {
      const same = (b, p, q) => (b.a === p && b.b === q) || (b.a === q && b.b === p);
      const pi = B.findIndex(b => same(b, TO.tw, TO.ob)), ci = B.findIndex(b => same(b, TO.oa, TO.ob));
      o.lockMembers = { piston: pi >= 0 ? [pi, tag(B[pi].a) + '-' + tag(B[pi].b), B[pi].k, B[pi].kTrue != null ? B[pi].kTrue : null] : null,
                        cylinder: ci >= 0 ? [ci, tag(B[ci].a) + '-' + tag(B[ci].b), B[ci].k, B[ci].kTrue != null ? B[ci].kTrue : null] : null, rigid: !!TO.rigid };
    }
    const t0 = Date.now(), cert = C.genCertify(def); o.certS = +((Date.now() - t0) / 1000).toFixed(1);
    o.limit = cert.limit; o.ult = cert.ult; o.unconv = cert.unconv ? Object.keys(cert.unconv) : [];
    const sim = C.makeSim(Object.assign({}, def, { params: Object.assign({}, def.params, { damage: true }), cert }), null);
    const fu = sim.beams.map(s => s.fu), fc = sim.beams.map(s => s.fc0);
    o.nb = B.length; o.hEnv = H([Array.from(cert.Ft), Array.from(cert.Fc)]); o.hLim = H([fu, fc]); o.hUnc = H(o.unconv);
    if (mode === 'full') {
      o.members = B.map((b, bi) => [bi, tag(b.a) + '-' + tag(b.b), b.cls || (b.gear ? 'gear' : 'chassis'), fu[bi], fc[bi], cert.Ft[bi], cert.Fc[bi],
        cert.names[cert.byT[bi]] != null ? cert.names[cert.byT[bi]] : null, cert.names[cert.byC[bi]] != null ? cert.names[cert.byC[bi]] : null]);
      const t1 = Date.now(), FD = C.genFicheDestroy(def, { cert }); o.destroyS = +((Date.now() - t1) / 1000).toFixed(1);
      o.destroy = { ok: FD.ok, verdict: FD.ok ? FD.verdict : 'NOT RUN: ' + FD.why, brokeAt: FD.brokeAt, breakAt: FD.breakAt, firstBreak: FD.firstBreak || null };
      if (FD.firstBreak && FD.firstBreak.beam >= 0) o.destroy.firstBreak.tags = tag(B[FD.firstBreak.beam].a) + '-' + tag(B[FD.firstBreak.beam].b);
    }
  } catch (e) { o.err = String(e && e.message || e).slice(0, 200); }
  console.log(JSON.stringify(o));
}
