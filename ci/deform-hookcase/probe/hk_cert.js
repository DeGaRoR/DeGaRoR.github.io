// node hk_cert.js <build> <out.json> [--destroy]: genCertify on the def (gameSpec + genMigrateSpec + buildGen), timed; the hook
// nodes and weak load as 66_gen_cert.js computes them; per-beam caps Ft/Fc and the governing case names; optional genFicheDestroy
const path = require('path'), fs = require('fs'), T = path.join(process.cwd(), 'tools');
const C = require(path.join(T, 'flight_core.js')), LB = require(path.join(T, '_load_build.js'));
const file = process.argv[2], out = process.argv[3], destroy = process.argv.includes('--destroy');
const spec = C.genMigrateSpec(LB.gameSpec(JSON.parse(fs.readFileSync(file, 'utf8')))); const def = C.buildGen(spec);
const rf = def.refs || {}, h0 = Array.isArray(rf.towHook) ? rf.towHook[0] : rf.towHook, LN = def.params && +def.params.towLineN;
const gearN = new Set([].concat(rf.mains || [], rf.tw != null ? [rf.tw] : [], rf.tw2 != null ? [rf.tw2] : []));
const spread = (C.GEN_CERT && C.GEN_CERT.hookSpread) || 0.3, hk = [];
if (h0 != null && h0 >= 0) { const P0 = def.nodes[h0].p; def.nodes.forEach((nd, i) => { if (!gearN.has(i) && Math.hypot(nd.p[0] - P0[0], nd.p[1] - P0[1], nd.p[2] - P0[2]) <= spread) hk.push(i); }); if (!hk.includes(h0)) hk.push(h0); }
const weakK = (C.GEN_RULES && C.GEN_RULES.towLine && C.GEN_RULES.towLine.weakK) || 2;
const t0 = Date.now(); const cert = C.genCertify(def); const ms = Date.now() - t0;
const r = { file, certV: cert.v, ms, msCert: cert.ms, limit: cert.limit, ult: cert.ult, neg: cert.neg, nb: cert.nb, nN: cert.nN,
  towHook: rf.towHook, towLineN: LN, weakK, weakN: LN * weakK, hookSpread: spread, hookNodes: hk.map(i => i + ':' + (def.nodes[i].tag || '')),
  names: cert.names, unconv: cert.unconv || null, caseKeys: Object.keys(cert.cases || {}),
  beams: def.beams.map((b, i) => ({ i, a: b.a, b: b.b, tags: (def.nodes[b.a].tag || '') + '-' + (def.nodes[b.b].tag || ''), cls: b.cls, seam: b.seam, Ft: cert.Ft[i], Fc: cert.Fc[i], byT: cert.byT[i] >= 0 ? cert.names[cert.byT[i]] : null, byC: cert.byC[i] >= 0 ? cert.names[cert.byC[i]] : null })) };
if (destroy && typeof C.genFicheDestroy === 'function') { const t1 = Date.now(); try { const d = C.genFicheDestroy(def, { cert }); r.destroy = { ms: Date.now() - t1, ok: d.ok, why: d.why, breakG: d.breakG != null ? d.breakG : d.g, keys: Object.keys(d).slice(0, 30), brief: JSON.stringify(d, (k, v) => (v && v.length > 40 && typeof v !== 'string') ? '[' + v.length + ']' : v).slice(0, 1500) }; } catch (e) { r.destroy = { threw: String(e.stack || e).slice(0, 600) }; } }
fs.writeFileSync(out, JSON.stringify(r));
console.log('cert v ' + r.certV + ' ' + ms + ' ms; limit ' + r.limit + ' ult ' + r.ult + '; towHook ' + JSON.stringify(rf.towHook) + ' towLineN ' + LN + ' weak ' + r.weakN + ' N; hook nodes ' + r.hookNodes.join(' ') + '; names ' + (r.names || []).length + '; unconv ' + JSON.stringify(r.unconv) + (r.destroy ? '; destroy ' + JSON.stringify(r.destroy).slice(0, 400) : ''));
