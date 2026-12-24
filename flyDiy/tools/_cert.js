// tools/_cert.js - THE CERTIFICATE ON A NODE FLIGHT, AS THE GAME HAS IT (WS-548, Deform, 23 Dec 2026, A0's yes)
//
// The game flies every drawn build with damage on (GEN_DAMAGE_DEFAULT) and stamps its certificate on the live sim a few
// seconds after the roll-out (app.js certKick: the memory cache, then IndexedDB, then the bench worker; until then the
// members hold D1a's bare material limits). A node flyer that makes its sim without def.cert flies on those bare limits
// for the whole flight: W10's deform-hookcase found Game's glider probe kinking the Archaeopteryx's beam 46 at its
// material 0.35 kN in compression on the car tow, where the game's certificate holds it to 0.61 kN (0.78 with the hook
// cases). Its breaks and its no-breaks were not the game's. The census (23 Dec): 220 tools make a sim, 148 without the
// certificate.
//
//   const { attachCert } = require('./_cert.js');
//   const def = C.buildGen(spec); attachCert(C, def); const sim = C.makeSim(def, world);
//
// attachCert(C, def[, opt]) -> the certificate (also on def.cert), or null when the game would not certify the build
// (damage off: genDamageOn false). One certificate per build: the core's own per-process cache (genCertAttach), and a
// DISK cache beside it, keyed as the page's store is (genCertKey: the spec, GEN_CERT_V, GEN_CERT and PHYSICS_V folded
// in), holding what the page's store holds (bench_worker.js certStorePut: nb, Ft, Fc, limit, ult, neg, m, sink) with
// the same checks on the way back (version, shape, finite values, checksum). A stale or bad record is computed again.
//   the directory: FLYDIY_CERT_CACHE, else <os tmp>/flydiy-cert (per machine, never in the repo); FLYDIY_CERT_CACHE=off
//   turns the disk off (every process certifies its builds once)
//   opt.disk false: no disk; opt.log: a function given one line per build ('cert <key> disk|computed <ms>')
//
// OPT-IN UNTIL EACH GATE IS MIGRATED (A0 23 Dec: the gates move as their own train after the physics release, each with its
// card-vs-master table): the shared flyers (_tour_lib, tour_real_node - libraries and commands of gates) attach it only
// when asked: wantCert(o) = o.cert true, or --cert on the command line, or FLYDIY_CERT=1 in the environment (o.cert false /
// --nocert refuse it whatever the environment); a gate that has been migrated passes cert: true. pilot_trace is * Pilot's
// own (claude/trace-cert-1: on by default for a damage-on build, --nocert, with its 22 gates' table)
//
// THE STRICT SWITCH: FLYDIY_CERT_STRICT=1 (set before the core loads) makes the EXPORTED makeSim (90_node_exports: what
// tools call) throw on a damage-on drawn build flown without its certificate, naming this file; the core's inner sims
// (buildGen's probes, the certificate's flown cases) are not judged. GATE CERTATTACH runs the migrated flyers under it.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');

function certDir() {
  const e = process.env.FLYDIY_CERT_CACHE;
  if (e === 'off' || e === '0') return null;
  return e || path.join(os.tmpdir(), 'flydiy-cert');
}
function certSum(Ft, Fc) {   // bench_worker.js certSum: FNV-1a over the two arrays' bytes
  let h = 0x811c9dc5;
  for (const a of [Ft, Fc]) { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619) >>> 0; }
  return h;
}
const f64 = s => { const b = Buffer.from(s, 'base64'); return new Float64Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');

function certRead(file, key, nb, ver) {
  let r; try { r = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return null; }
  if (!r || r.key !== key || r.v !== ver.cert || r.phys !== ver.phys || r.nb !== nb) return null;
  let Ft, Fc; try { Ft = f64(r.Ft); Fc = f64(r.Fc); } catch (e) { return null; }
  if (Ft.length !== nb || Fc.length !== nb) return null;
  for (const a of [Ft, Fc]) for (let i = 0; i < nb; i++) if (!(a[i] >= 0) || !Number.isFinite(a[i])) return null;
  if (r.sum !== certSum(Ft, Fc)) return null;
  return { v: r.v, nb, Ft, Fc, limit: r.limit, ult: r.ult, neg: r.neg, m: r.m, sink: r.sink, ms: r.ms, how: 'disk' };
}
function certWrite(file, key, C, ver) {
  const rec = { key, v: ver.cert, phys: ver.phys, nb: C.nb, Ft: b64(C.Ft), Fc: b64(C.Fc), limit: C.limit, ult: C.ult, neg: C.neg,
                m: C.m, sink: C.sink, ms: C.ms && C.ms.total != null ? { total: C.ms.total } : null, sum: certSum(C.Ft, C.Fc) };
  try { fs.mkdirSync(path.dirname(file), { recursive: true }); const tmp = file + '.' + process.pid + '.tmp';
        fs.writeFileSync(tmp, JSON.stringify(rec)); fs.renameSync(tmp, file); return true; } catch (e) { return false; }
}

function attachCert(C, def, opt) {
  opt = opt || {};
  if (!def || !def.beams || !def.nodes || typeof C.genCertKey !== 'function') return null;
  if (typeof C.genDamageOn === 'function' && !C.genDamageOn(def)) return null;          // the game would not certify it
  if (def.cert && def.cert.Ft && def.cert.nb === def.beams.length) return def.cert;
  const t0 = Date.now(), key = C.genCertKey(def), ver = { cert: C.GEN_CERT_V, phys: C.PHYSICS_V }, nb = def.beams.length;
  const dir = opt.disk === false ? null : certDir(), file = dir && path.join(dir, key.toString(16) + '_' + nb + '.json');
  let Cc = file ? certRead(file, key, nb, ver) : null;
  if (Cc) def.cert = Cc;
  else { Cc = C.genCertAttach(def); if (Cc && file) certWrite(file, key, Cc, ver); }
  if (opt.log) opt.log('cert ' + key.toString(16) + ' ' + (Cc && Cc.how === 'disk' ? 'disk' : 'computed') + ' ' + (Date.now() - t0) + ' ms');
  return Cc || null;
}

function wantCert(o) {
  if (o && o.cert === false) return false;
  if (o && o.cert === true) return true;
  const a = process.argv || [];
  if (a.includes('--nocert')) return false;
  return a.includes('--cert') || process.env.FLYDIY_CERT === '1';
}

module.exports = { attachCert, wantCert, certDir, certSum };
