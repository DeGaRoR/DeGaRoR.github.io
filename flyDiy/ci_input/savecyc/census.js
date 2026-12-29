#!/usr/bin/env node
// ci input savecyc-1 (not for merging; A0 27 Dec): DOES A SAVE GIVE BACK ITS OWN INPUT? For every listed card (master's
// plane_lists.json, C-IYUK excluded: private), the editor page (node, _page_node) boots the card, builds twice, saves (s0);
// opens s0, builds twice, saves (s1); if s1 != s0 once more (s2). Class: STABLE s1 = s0 | SETTLES s2 = s1 != s0 |
// CYCLE2 s2 = s0 != s1 | DRIFT otherwise. The gear group's vertices are compared the same way. Where the nose-leg anchor
// row applies (CAGE_GEAR.noseCowl), the same on the cowl (s2Anchor 1). Read only: it writes nothing in the tree.
//   node --max-old-space-size=6144 ci_input/savecyc/census.js <k> <n> <out.jsonl>     (round-robin shard k of n, 1-based)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..', '..');
const GATE = 'NOSELEG', SETTLE = 1500;
let fails = 0;
const ok = (c, label) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FAIL  ') + label); };
(async () => {
  const { openPage } = require(path.join(ROOT, 'tools', '_page_node.js'));
  let P = null, W = null, run = null;
  const boot = async wip => {
    if (P) { try { P.close(); } catch (e) {} }
    P = await openPage({ quiet: true, storage: { 'flydiy.wip': wip }, query: 'fleet=0' });
    W = P.win; run = c => vm.runInContext(c, P.ctx);
    await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
    await P.until(() => !!W.CAGE_UI, 60000);
    await P.until(() => false, 6000);
    W.requestAnimationFrame = () => 0;
    // the cowl's shells behind a switch: hidden, the gear layer's cowlTable() finds none (the body alone)
    run('(() => { let held = window.CAGE_COWL_SHELLS; window.__noselegHide = false; Object.defineProperty(window, "CAGE_COWL_SHELLS", ' +
      '{ configurable: true, get: () => (window.__noselegHide ? null : held), set: v => { held = v; } }); })()');
  };
  // the gear as drawn: every mesh's vertices in the gear group's frame, the axles, the pose, the nose's mount
  const gearNow = () => JSON.parse(run('JSON.stringify((() => { const G = window.CAGE_GEAR; if (!G || !G.group) return null; ' +
    'G.group.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(G.group.matrixWorld).invert(), M = new THREE.Matrix4(), q = new THREE.Vector3(); ' +
    'const V = []; G.group.traverse(o => { if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return; M.multiplyMatrices(inv, o.matrixWorld); ' +
    'const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i).applyMatrix4(M); V.push(q.x, q.y, q.z); } }); ' +
    'const nose = (G.contacts || []).find(c => c.st && c.st.single); ' +
    'return { V, axles: (G.contacts || []).map(c => c.p.slice()), pitch: G.pitch, gy: G.gy, afZ1: G.AF ? G.AF.z1 : null, ' +
    'noseCowl: !!G.noseCowl, nose: nose ? { z: nose.st.z, kind: nose.st.mountKind || null, axle: nose.p.slice(), R: nose.R } : null }; })())'));
  const anchor = v => run('window.CAGE_UI.P.s2Anchor = ' + v + '; if (!' + v + ') delete window.CAGE_UI.P.s2Anchor');
  const savedSpec = () => JSON.parse(run('JSON.stringify(window.GARAGE_SPEC.get())'));
  const vdiff = (X, Y) => { let d = 0; const n = Math.min(X.V.length, Y.V.length); for (let i = 0; i < n; i++) d = Math.max(d, Math.abs(X.V[i] - Y.V[i])); return X.V.length === Y.V.length ? d : Infinity; };
  const same = (X, Y) => vdiff(X, Y) === 0 && JSON.stringify(X.axles) === JSON.stringify(Y.axles) && X.pitch === Y.pitch && X.gy === Y.gy;
  const build = async hide => { run('window.__noselegHide = ' + (hide ? 'true' : 'false')); W.CAGE_UI.build(); await P.until(() => false, SETTLE); return gearNow(); };
  const f4 = v => (typeof v === 'number' ? v.toFixed(4) : String(v));

  const [K, N, OUTF] = [Number(process.argv[2] || 1), Number(process.argv[3] || 1), process.argv[4] || "savecyc.jsonl"];
  const L = JSON.parse(fs.readFileSync(path.join(ROOT, "builds/lists/plane_lists.json"), "utf8"));
  const ONLY = process.env.SAVECYC_ONLY;   // savecyc-2: one named card (C-IYUK's, row 129: the card only, never the log)
  const files = ONLY ? [ONLY] : [...new Set((L.planes || L).filter(p => p && p.file && !p.deleted && !/c-iyuk/i.test(p.file)).map(p => p.file))].sort();
  const mine = files.filter((f, i) => i % N === K - 1);
  const cdiff = (a, b, pre, out) => { const ks = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
    for (const k of ks) { const x = a ? a[k] : undefined, y = b ? b[k] : undefined;
      if (x && y && typeof x === "object" && typeof y === "object" && !Array.isArray(x)) cdiff(x, y, pre + k + ".", out);
      else if (JSON.stringify(x) !== JSON.stringify(y)) out.push(pre + k + ": " + JSON.stringify(x) + " -> " + JSON.stringify(y)); } return out; };
  const sameJ = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const twice = async () => { await build(false); return build(false); };
  const reopen = async (txt, sp) => { const c = JSON.parse(txt); c.spec = sp; await boot(JSON.stringify(c)); const g = await twice(); return { g, s: savedSpec() }; };
  const chain = async (txt, s0, g0) => {
    const r1 = await reopen(txt, s0), d1 = cdiff(s0, r1.s, "", []);
    const out = { save1: d1.slice(0, 12), nSave1: d1.length, gear1: g0 && r1.g ? vdiff(r1.g, g0) : null };
    if (!d1.length) { out.cls = "STABLE"; return out; }
    const r2 = await reopen(txt, r1.s), d2 = cdiff(r1.s, r2.s, "", []);
    out.save2 = d2.slice(0, 12); out.nSave2 = d2.length; out.gear2 = g0 && r2.g ? vdiff(r2.g, g0) : null;
    out.cls = !d2.length ? "SETTLES" : sameJ(r2.s, s0) ? "CYCLE2" : "DRIFT"; return out;
  };
  console.log("shard " + K + "/" + N + ": " + mine.length + " of " + files.length + " cards");
  for (const file of mine) {
    const t0 = Date.now(), rec = { file };
    try {
      if (!fs.existsSync(path.join(ROOT, file))) { rec.err = "no file"; throw 0; }
      const txt = fs.readFileSync(path.join(ROOT, file), "utf8");
      await boot(txt);
      const g0 = await twice(), s0 = savedSpec();
      if (!s0) { rec.err = "no spec saved"; throw 0; }
      const cowl = !!(W.CAGE_GEAR && W.CAGE_GEAR.noseCowl);
      rec.fus = await chain(txt, s0, g0);
      if (cowl) {
        await boot(txt); await twice(); anchor(1); const c0 = await twice(), a0 = savedSpec();
        rec.cowl = await chain(txt, a0, c0);
      }
    } catch (e) { if (e !== 0) rec.err = String(e && e.stack || e).split("\n").slice(0, 3).join(" | "); }
    rec.s = Math.round((Date.now() - t0) / 1000);
    fs.appendFileSync(OUTF, JSON.stringify(rec) + "\n");
    console.log(file + " | fus " + (rec.fus ? rec.fus.cls + " (" + rec.fus.nSave1 + "/" + (rec.fus.nSave2 == null ? "-" : rec.fus.nSave2) + ")" : "-") +
      " | cowl " + (rec.cowl ? rec.cowl.cls + " (" + rec.cowl.nSave1 + "/" + (rec.cowl.nSave2 == null ? "-" : rec.cowl.nSave2) + ")" : "-") + (rec.err ? " | ERR " + rec.err : "") + " | " + rec.s + " s");
  }
  try { if (P) P.close(); } catch (e) {}
  console.log("CENSUS-END");
  process.exit(0);
})();
