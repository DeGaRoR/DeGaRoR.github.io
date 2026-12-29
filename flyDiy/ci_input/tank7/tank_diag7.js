#!/usr/bin/env node
// tank_diag7.js (ci input tank-diag-7, WS-752, not for merging; read only): why does a nose tank's auto-fit settle once
// (camel_2026-10 W 0.586 -> 0.587, pc6_skis lv 0.5268 -> 0.5299; s2 = s1)? The fit reads the cowl, the engine and the
// crew through inv(the energy group's matrixWorld) - the floor is in it. Per session (the card; its save s0 opened; s1 opened):
// the floor, the energy layer's inv, the crew points' and the hit layers' sums through it, the fit's result, the saved vessel.
//   node --max-old-space-size=6144 tank_diag6.js <card.json>   (cwd: flyDiy/)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = process.cwd();
(async () => {
  const { openPage } = require(path.join(ROOT, 'tools', '_page_node.js'));
  let P = null, W = null, run = null;
  const boot = async wip => {
    if (P) { try { P.close(); } catch (e) {} }
    P = await openPage({ quiet: true, storage: { 'flydiy.wip': wip }, query: 'fleet=0' });
    W = P.win; run = c => vm.runInContext(c, P.ctx);
    await P.until(() => W.BOOT && W.BOOT.state === 'gone', 600000);
    await P.until(() => !!W.CAGE_UI, 60000);
    await P.until(() => false, 8000);
  };
  const PROBE = () => JSON.parse(run('JSON.stringify((() => { const E = window.CAGE_ENERGY, L = E && E.last ? E.last() : null; ' +
    'let g = (window.CAGE_WING && window.CAGE_WING.group) || (window.CAGE_GEAR && window.CAGE_GEAR.group); ' +
    'while (g && g.parent && !g.parent.isScene && g.parent.parent && !g.parent.parent.isScene) g = g.parent; const sit = g && g.parent, G = window.CAGE_GEAR; ' +
    'const out = { floor: { sitY: sit ? sit.position.y : null, pitch: G ? G.pitch : null, gy: G ? G.gy : null } }; ' +
    'out.inv = L && L.inv ? Array.from(L.inv.elements) : null; ' +
    'out.chain = []; for (let o = L && L.group; o && !o.isScene; o = o.parent) out.chain.push({ name: o.name || o.type, pos: o.position.toArray(), rot: [o.rotation.x, o.rotation.y, o.rotation.z], sc: o.scale.toArray() }); ' +
    'out.crewSeat = (() => { const C = window.CAGE_CREW; try { return C && C.seats ? JSON.parse(JSON.stringify(C.seats())) : null; } catch (e) { return String(e).slice(0, 80); } })(); ' +
    'const sc = L && L.ctx && L.ctx.scene; const sums = {}; if (sc && L.inv) { const v = new THREE.Vector3(); for (const ch of sc.children) { const nm = ch.name || ""; ' +
    'if (!/cageLayer:(crew|eng|cowl)/.test(nm)) continue; ch.updateMatrixWorld(true); let s = 0, q = 0, n = 0; ' +
    'ch.traverse(o => { if (!o.isMesh || !o.geometry || o.visible === false) return; const p = o.geometry.getAttribute("position"); if (!p) return; ' +
    'for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).applyMatrix4(L.inv); s += v.x + 3 * v.y + 7 * v.z; q += v.y; n++; } }); sums[nm] = { n, s, q }; } } ' +
    'out.sums = sums; ' +
    'const pick = r => r && typeof r === "object" ? JSON.parse(JSON.stringify(r, (k, x) => (x && typeof x === "object" && (x.isObject3D || x.isMatrix4 || ArrayBuffer.isView(x))) ? undefined : x)) : r; ' +
    'out.nose = L ? pick(L.nose) : null; out.noseMs = L ? L.noseMs : null; ' +
    'try { const S = window.GARAGE_SPEC.get(); out.vessels = S && S.energy ? S.energy.vessels : null; } catch (e) { out.vessels = String(e); } ' +
    'return out; })())'));
  const pdiff = (a, b, pre, out) => { if (JSON.stringify(a) === JSON.stringify(b)) return out; if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) pdiff(a[k], b[k], pre + k + '.', out); return out; }
    out.push(pre.slice(0, -1) + ': ' + JSON.stringify(a) + ' / ' + JSON.stringify(b)); return out; };
  const file = process.argv[2];
  let threw = false;
  try {
    const txt = fs.readFileSync(file, 'utf8');
    console.log('== CARD ' + file);
    await boot(txt); const p0 = PROBE(); const s0 = JSON.parse(run('JSON.stringify(window.GARAGE_SPEC.get())'));
    const cdiff = (a, b, pre, out) => { const ks = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
      for (const k of ks) { const x = a ? a[k] : undefined, y = b ? b[k] : undefined;
        if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x)) cdiff(x, y, pre + k + '.', out);
        else if (JSON.stringify(x) !== JSON.stringify(y)) out.push(pre + k + ': ' + js(x) + ' -> ' + js(y)); } return out; };
    const js = v => v === undefined ? 'missing' : String(JSON.stringify(v)).slice(0, 200);
    const cardSpec = JSON.parse(txt).spec;
    console.log('  T7 card spec vs its session save s0: ' + (cdiff(cardSpec, s0, '', []).join(' ; ') || 'SAME').slice(0, 8000));
    console.log('  T7 card session chain: ' + JSON.stringify(p0.chain).slice(0, 2000));
    console.log('  T6 card session: ' + JSON.stringify(p0).slice(0, 4000));
    const c1 = JSON.parse(txt); c1.spec = s0; await boot(JSON.stringify(c1)); const p1 = PROBE(); const s1 = JSON.parse(run('JSON.stringify(window.GARAGE_SPEC.get())'));
    console.log('  T6 s0 opened vs card session: ' + (pdiff(p0, p1, '', []).join(' ; ') || 'SAME').slice(0, 6000));
    const c2 = JSON.parse(txt); c2.spec = s1; await boot(JSON.stringify(c2)); const p2 = PROBE();
    console.log('  T6 s1 opened vs s0 opened: ' + (pdiff(p1, p2, '', []).join(' ; ') || 'SAME').slice(0, 6000));
  } catch (e) { threw = true; console.log('  THREW: ' + String(e && e.stack || e).split('\n').slice(0, 4).join(' | ')); }
  try { if (P) P.close(); } catch (e) {}
  console.log('DIAG-END');
  process.exit(threw ? 1 : 0);
})();
