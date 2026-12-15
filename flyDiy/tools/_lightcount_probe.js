#!/usr/bin/env node
// _lightcount_probe.js [--query=<extra>] [--town] - a PROBE, never lands (A0 16 Dec): how many LIGHT SETUPS a session links its
// programs for, per scene, and how many characters of shader text. The page in node (tools/_page_node.js), the visit A0 named:
// the garage (the Cessna), the Cub opened, the interior view, a Cessna with its flood lamp alone opened, roll-out, 90 frames of
// flight, back, the Cub opened again, roll-out; then, apart, the world's night lamps armed for 60 frames.
// A program is counted when it is LINKED (a key linked, released and linked again counts twice). Its scene: where it was compiled
// for or first drawn. Its light setup: the light numbers of its key. A REPEAT: another linked program has the same key but for them.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), XQ = (process.argv.find(a => a.startsWith('--query=')) || '').slice(8), TOWN = process.argv.includes('--town');
const LIST = JSON.parse(fs.readFileSync(path.join(ROOT, 'builds/lists/plane_lists.json'), 'utf8')).planes;
const CUB = LIST.find(p => p.n === 1), FLOOD = Object.assign({}, LIST.find(p => p.n === 50), { over: { cage: { li_landFit: 0, li_taxiFit: 0, li_pedalFit: 0 } } });
const at = key => { const a = String(key).split(','); return [a, a.findIndex(x => x === 'highp' || x === 'mediump' || x === 'lowp')]; };
const setup = key => { const [a, p] = at(key); return p < 0 ? 'no light numbers' : a.slice(p + 32, p + 45).join('.'); };
const unlit = key => { const [a, p] = at(key); if (p < 0) return String(key); a.splice(p + 32, 13); return a.join(','); };
const M = n => (n / 1e6).toFixed(2) + ' M';
(async () => {
  const { openPage } = require('./_page_node.js');
  const REC = []; let stage = 'boot', target = null, W = null, R = null;       // REC: { key, chars, stage, scenes:Set }
  const byProg = new Map(), label = s => { if (!s) return 'no scene (shadow pass)'; const FP = W.FLIGHT_PROBE; if (FP && FP.hangarScene && s === FP.hangarScene()) return 'shed'; if (FP && FP.worldScene && s === FP.worldScene()) return 'world'; return 'other: ' + (s.name || s.type); };
  const note = p => { if (byProg.has(p)) return; let chars = 0; const gl = R.getContext(); for (const sh of [p.vertexShader, p.fragmentShader]) try { chars += (gl.getShaderSource(sh) || '').length; } catch (e) {}
    const e = { key: String(p.cacheKey), name: p.name || '', chars, stage, scene: target, where: new Set() }; byProg.set(p, e); REC.push(e); };
  const arm = () => { if (R || !W.FLYDIY_RENDERER) return; R = W.FLYDIY_RENDERER; const PA = R.info.programs, push0 = PA.push; for (const p of PA) note(p);
    PA.push = function (p) { const n = push0.apply(this, arguments); note(p); return n; };
    const c0 = R.compile; R.compile = function (sc, cam, tgt) { const was = target; target = tgt || sc; try { return c0.apply(this, arguments); } finally { target = was; } };
    const d0 = R.renderBufferDirect; R.renderBufferDirect = function (cam, sc, g, m) { const was = target; target = sc || null; let r; try { r = d0.apply(this, arguments); } finally { target = was; }
      const q = R.properties.get(m), cp = q && q.currentProgram; if (cp) { note(cp); byProg.get(cp).where.add(sc || null); } return r; }; };
  const storage = { 'flydiy.wip': fs.readFileSync(path.join(ROOT, 'builds/cessna172r_2026-11-08.json'), 'utf8') };
  const hooks = { afterScript(name, P) { W = P.win; if (/gfx_settings\.js$/.test(name) && W.GFX) W.GFX.set('preset', 'gamer'); arm(); } };
  const P = await openPage({ quiet: true, storage, hooks, query: 'gfx=gamer' + (TOWN ? '' : '&town=0&fleet=0') + (XQ ? '&' + XQ : '') }); W = P.win; arm();
  await P.until(() => W.BOOT && W.BOOT.state === 'gone', 1800000); await P.until(() => !!W.GARAGE_SPEC && !!W.EDITOR_VIEWS, 60000); await P.until(() => false, 12000);
  const report = title => { const S = {}, seen = new Map(); let all = 0, rep = 0, repN = 0;
    for (const e of REC) { all += e.chars; const u = unlit(e.key); if (seen.has(u)) { if (seen.get(u).has(e.key)) e.again = true; rep += e.chars; repN++; seen.get(u).add(e.key); } else seen.set(u, new Set([e.key]));
      const L = e.where.size ? [...e.where].map(label) : [label(e.scene) + ', never drawn']; for (const l of new Set(L)) { const s = S[l] || (S[l] = {}), k = setup(e.key), t = s[k] || (s[k] = { n: 0, chars: 0, first: e.stage }); t.n++; t.chars += e.chars; } }
    console.log('\n## ' + title + ': ' + REC.length + ' programs linked, ' + M(all) + ' characters; repeats but for the light numbers (or let go and linked again): ' + repN + ', ' + M(rep));
    console.log('   (setup = sun.directional.point.spot.spot maps.hemi.area.shadows x4-5.probes as three r186 writes them)');
    for (const l of Object.keys(S).sort()) { const ks = Object.keys(S[l]).sort((a, b) => S[l][b].n - S[l][a].n); console.log('  ' + l + ': ' + ks.length + ' setup(s)'); for (const k of ks) console.log('     ' + k + '   ' + S[l][k].n + ' programs, ' + M(S[l][k].chars) + ', first at: ' + S[l][k].first); } };
  report('after the boot, ' + (XQ || 'as it is'));
  const gone = kind => { const T = W.FLYDIY_TRIPS || [], t = T[T.length - 1]; return !!(t && t.kind === kind && t.done && W.BOOT.state === 'gone'); };
  const trip = async (id, kind) => { const n = (W.FLYDIY_TRIPS || []).length; W.document.getElementById(id).click(); const ok = await P.until(() => (W.FLYDIY_TRIPS || []).length > n && gone(kind), 1200000); await P.frames(90); if (!ok) console.log('  !! ' + kind + ' did not finish'); };
  stage = 'the Cub opened'; W.GARAGE_SPEC.openListed(CUB); await P.until(() => false, 25000);
  stage = 'the interior view'; W.EDITOR_VIEWS.set('interior'); await P.until(() => false, 8000); W.EDITOR_VIEWS.set('cockpit'); await P.until(() => false, 4000); W.EDITOR_VIEWS.set('exterior'); await P.until(() => false, 4000);
  stage = 'the flood-lamp Cessna opened'; W.GARAGE_SPEC.openListed(FLOOD); await P.until(() => false, 25000);
  report('before the first roll-out');
  stage = 'roll-out 1'; await trip('bGo', 'rollout'); stage = 'back'; await trip('bHangar2', 'rollin');
  stage = 'the Cub opened again'; W.GARAGE_SPEC.openListed(CUB); await P.until(() => false, 25000);
  stage = 'roll-out 2'; await trip('bGo', 'rollout');
  report('THE VISIT (garage, two planes, roll-out, back, a plane, roll-out)');
  stage = 'night lamps'; const FP = W.FLIGHT_PROBE, Wd = FP.wf && FP.wf(), LP = Wd && Wd.premises && Wd.premises.lamps;
  if (LP && typeof LP.arm === 'function') { LP.arm(true); await P.frames(60); report('and the world\'s night lamps armed (' + LP.N + ')'); } else console.log('no lamp pool in this page');
  const A = {}; for (const e of REC) if (e.again) { const k = e.stage + ' | ' + e.name; A[k] = (A[k] || 0) + 1; }
  console.log('\n## let go and linked again under the SAME key'); for (const k of Object.keys(A).sort((a, b) => A[b] - A[a]).slice(0, 25)) console.log('   ' + A[k] + ' ' + k);
  const T = {}; for (const e of REC) { const t = T[e.stage] || (T[e.stage] = { n: 0, c: 0 }); t.n++; t.c += e.chars; }
  console.log('\n## by stage'); for (const k in T) console.log('   ' + k + ': ' + T[k].n + ' programs, ' + M(T[k].c));
  console.log('LIGHTCOUNT PROBE: done; page errors ' + P.errors.filter(e => /^(script |timer: |frame: )/.test(e)).length); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
