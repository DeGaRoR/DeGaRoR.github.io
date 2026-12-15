// rollout_probe.js <flyDiy dir> [extra query] - names every program linked during the roll-out shot (FRAMECOST's rollout:click)
// the default Cub (no working build), town=0 as FRAMECOST; prints scene / pass / target / object / material / key diff
const path = require('path');
const ROOT = path.resolve(process.argv[2]); const extra = process.argv[3] || '';
process.chdir(ROOT);
(async () => {
  const { openPage } = require(path.join(ROOT, 'tools/_page_node.js'));
  const P = await openPage({ quiet: true, storage: {}, query: 'town=0' + (extra ? '&' + extra : '') }), W = P.win, rec = P.rec;
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 900000);
  const FP = W.FLIGHT_PROBE, R = FP.renderer(), SC = FP.hangarScene(), WS = FP.worldScene ? FP.worldScene() : null;
  const lab = sc => sc === SC ? 'shed' : sc === WS ? 'world' : sc ? (sc.name || sc.type) + '#' + sc.id : 'none';
  const lights = S => { if (!S) return '-'; let p = 0, s = 0; S.traverseVisible(o => { if (o.isPointLight) p++; else if (o.isSpotLight) s++; }); return p + ',' + s; };
  let on = false, inR = 0, scl = ''; const who = {}, keys = []; let total = 0, frames = 0;
  const r0 = R.render; R.render = function (sc) { if (inR) return r0.apply(this, arguments); inR++; scl = lab(sc); if (on) frames++; try { return r0.apply(this, arguments); } finally { inR--; } };
  const rbd = R.renderBufferDirect;
  R.renderBufferDirect = function (camera, scene, geometry, material, object) {
    const pm = R.properties.get(material), k0 = pm && pm.programs ? [...pm.programs.keys()] : [];
    const l0 = rec.links; const r = rbd.apply(this, arguments);
    if (on && rec.links > l0) {
      const t = R.getRenderTarget(); const k = scl + (scene ? '' : ' [shadow]') + ' ' + (t ? (t.texture && t.texture.name || 'rt') + ' ' + t.width + 'x' + t.height : 'canvas') + ' | ' + (object && (object.name || object.type)) + '/' + (material && (material.name || material.type));
      who[k] = (who[k] || 0) + rec.links - l0; total += rec.links - l0;
      if (pm && pm.programs && keys.length < 12) for (const nk of [...pm.programs.keys()].filter(x => k0.indexOf(x) < 0)) { const nb = String(nk).split(','); let best = null;
        for (const ok of k0) { const ob = String(ok).split(','); const d = []; for (let i = 0; i < Math.max(nb.length, ob.length); i++) if (nb[i] !== ob[i]) d.push(i + ':' + (ob[i] || '') + '>' + (nb[i] || '')); if (!best || d.length < best.length) best = d; }
        keys.push({ k, olds: k0.length, diff: best ? best.slice(0, 10) : 'no old key' }); }
    }
    return r; };
  // links outside render: by caller (compile / compileAsync / other), with the first viewer frame of the stack
  const by = {}; const where = () => { const st = (new Error().stack || '').split('\n').slice(2).map(x => x.trim()).filter(x => /viewer|shader_warm|garage|app\.js/.test(x)).slice(0, 3).map(x => x.replace(/^at /, '').replace(/\(.*[\\/]/, '(').slice(0, 110)); return st.join(' < '); };
  for (const fn of ['compile', 'compileAsync']) { const f0 = R[fn]; if (!f0) continue; R[fn] = function () { const l0 = rec.links; const r = f0.apply(this, arguments); const d = rec.links - l0; if (on && d > 0) { const k = fn + ' @ ' + where(); by[k] = (by[k] || 0) + d; } if (r && r.then && on) { const l1 = rec.links; } return r; }; }
  let lastL = 0; P.onFrame && P.onFrame(ph => { if (!on) { lastL = rec.links; return; } if (ph === 'end') { const d = rec.links - lastL; lastL = rec.links; if (d > 0) { const k = 'frame#' + (P.frameNo || '?'); by['per-frame'] = (by['per-frame'] || []); if (by['per-frame'].length < 20) by['per-frame'].push(k + ':' + d); } } });
  const LF = () => W.FLYDIY_LINKFRAME ? JSON.stringify(W.FLYDIY_LINKFRAME.state && W.FLYDIY_LINKFRAME.state()) : 'none';
  console.log('before: shed', lights(SC), 'world', lights(WS), 'lf', LF());
  const progs0 = new Set(R.info.programs.map(p => p.cacheKey)); const usedIds = new Set(); const addU = () => { for (const x of rec.progUsed) usedIds.add(x); }; P.onFrame && P.onFrame(ph => { if (on) addU(); }); const l0 = rec.links; on = true; W.document.getElementById('bGo').click();
  const tripDone = () => { const T = W.FLYDIY_TRIPS; const t = T && T[T.length - 1]; return !!(t && t.kind === 'rollout' && t.done && W.BOOT.state === 'gone'); };
  await P.until(() => W.FLYDIY_TRIPS ? tripDone() : (W.BOOT.state === 'gone' && W.BOOT.set === 'rollout'), 900000);
  on = false;
  console.log('after: shed', lights(SC), 'world', lights(WS), 'frames', frames, 'links in rollout', rec.links - l0, 'in renders', total);
  console.log(JSON.stringify(who, null, 1)); for (const k of keys) console.log(JSON.stringify(k)); console.log('BY', JSON.stringify(by, null, 1));
  addU(); const all = R.info.programs; const fresh = all.filter(p => !progs0.has(p.cacheKey));
  for (const p of fresh) { const nb = String(p.cacheKey).split(','); let best = null, bk = null;
    for (const q of all) { if (q === p) continue; const ob = String(q.cacheKey).split(','); if (ob[0] !== nb[0]) continue; const d = []; for (let i = 0; i < Math.max(nb.length, ob.length); i++) if (nb[i] !== ob[i]) d.push(i + ':' + (ob[i] || '') + '>' + (nb[i] || '')); if (!best || d.length < best.length) { best = d; bk = q.name; } }
    console.log('NEW', 'usedInRollout=' + usedIds.has(p.program && p.program.id), p.name, nb[0], 'len', nb.length, 'nearest', bk, JSON.stringify(best ? best.slice(0, 12) : null)); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
