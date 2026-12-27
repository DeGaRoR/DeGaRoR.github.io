// plant_desk.js - PLANT-DESK (the user 26 Dec, after the grass-shine finding: "control the shine of all of these individually plus the color ... you
// launch the game with a couple of buttons and actions, and then I can tune live ... while not touching to the existing settings, but just exposing
// some of them"). ONLY with ?plantdesk=1: nothing else runs, nothing else changes.
//
// A small movable, foldable panel over the real game, four groups - GRASS (the cover), BUSHES (shrubs), TREES (3D leaves), DISTANT TREES (the
// impostor cards) - each with: shine (the specular, direct + environment), sun through the leaves (the glow), wrap (the soft light round the
// leaf), brightness, warmth, saturation; grass also its share of the ground's light (GRASS-GROUND). Every one a live uniform the shaders already
// read (trees.js TREE_LEAF.grassSpec/grassSSSK/grassWrapK/grassGround/grassTone, TREE_LEAF.plant.shrub|tree.spec/sssK/wrapK/tone; render_world.js
// TREE_LOD.impSpec/impWrapK/impTone): no rebuild, no relink. The bark keeps its own (the dials ride the leaf parts only).
// Buttons: the sun low in front / beside / behind / high (the aeroplane turned on the ground, the clock stopped); views outside / cabin / low
// flight / a treeline at the hand-over; hold ` (backquote) or the button = the game's defaults (the user's look of 26 Dec), let go = yours; reset per group; starting points.
// "Copy my values": a short text (also on the clipboard); yours stay in localStorage 'flydiy.plantdesk' across reloads.
// Console: PLANTDESK.get() / .set({ grass: { spec: 0 } }) / .copy() / .game() / .reset('grass') / .sun('front') / .view('cabin').
// Straight into the scene: the route is set to the Plateau (w15) and Go pressed once the shed is ready (the player's own route put back once flying).
(function () {
  'use strict';
  let on = false; try { on = new URLSearchParams(location.search).get('plantdesk') === '1'; } catch (e) {}
  if (!on) return;
  const W = window, KEY = 'flydiy.plantdesk', D2R = Math.PI / 180;
  // ---- straight into the Plateau
  try {
    if (localStorage.getItem(KEY + '.route0') === null) localStorage.setItem(KEY + '.route0', localStorage.getItem('flydiy.route') || '');
    localStorage.setItem('flydiy.route', JSON.stringify({ v: 2, base: 'HOME', to: 'CIRCUIT', spawn: 'w15' }));   // (the perf rigs' spawn override, app.js G710)
  } catch (e) {}
  const flying = () => document.body.classList.contains('mode-fly') && !document.body.classList.contains('mode-ws');
  let presses = 0, lastPress = 0;
  const goT = setInterval(() => {
    if (flying()) {
      clearInterval(goT);
      try { const r0 = localStorage.getItem(KEY + '.route0'); if (r0 !== null) { if (r0) localStorage.setItem('flydiy.route', r0); else localStorage.removeItem('flydiy.route'); localStorage.removeItem(KEY + '.route0'); } } catch (e) {}
      setTimeout(() => { still(); sun('front', 'low'); }, 4000);   // (A0 26 Dec: the autopilot taxied off - by hand, throttle 0, the parking brake on)
      return;
    }
    const B = W.BOOT, b = document.getElementById('bGo');
    if (!b || b.disabled || (B && (B.state !== 'gone' || (B.busy && B.busy())))) return;
    if (presses >= 8 || performance.now() - lastPress < 9000) return;
    b.click(); presses++; lastPress = performance.now();
  }, 1500);

  // ---- the dials
  const L = () => W.TREE_LEAF, T = () => W.TREE_LOD;
  const GROUPS = {
    grass: { label: 'GRASS', u: () => ({ spec: L().grassSpec, glow: L().grassSSSK, wrap: L().grassWrapK, ground: L().grassGround, tone: L().grassTone }) },
    bushes: { label: 'BUSHES', u: () => { const P = L().plant.shrub; return { spec: P.spec, glow: P.sssK, wrap: P.wrapK, tone: P.tone }; } },
    trees: { label: 'TREES (3D)', u: () => { const P = L().plant.tree; return { spec: P.spec, glow: P.sssK, wrap: P.wrapK, tone: P.tone }; } },
    distant: { label: 'DISTANT TREES', u: () => ({ spec: T().impSpec, glow: T().impWrapK, tone: T().impTone }) },
  };
  // the sliders: [key, label, min, max, step]; 'glow' on the distant cards scales their wrap and glow together (one dial in their shader)
  const FIELDS = [['spec', 'shine', 0, 1, 0.01], ['glow', 'sun through leaves', 0, 1.5, 0.01], ['wrap', 'wrap (soft light)', 0, 1.5, 0.01],
    ['ground', 'ground light share', 0, 1, 0.01], ['bri', 'brightness', 0.3, 1.7, 0.01], ['warm', 'warmth', -1, 1, 0.01], ['sat', 'saturation', 0, 1.6, 0.01]];
  // THE GAME's values = the shaders' defaults (the user's look, 26 Dec 21:31: trees.js THE USER'S LOOK; GATE COVER 24 holds the two tables equal)
  const GAME = { grass: { spec: 0, glow: 1.05, wrap: 1.15, ground: 0, bri: 0.99, warm: 0.01, sat: 1 }, bushes: { spec: 0, glow: 0.69, wrap: 1.24, bri: 1.06, warm: 0, sat: 1 },
    trees: { spec: 0, glow: 0.88, wrap: 1, bri: 1, warm: 0, sat: 1 }, distant: { spec: 0, glow: 0.68, bri: 0.98, warm: 0, sat: 1 } };   // (PLANT-LOOK-2: the shine compiled out in the game, 0 here)
  // the user's tuned look with its shine (26 Dec 21:31, Brutus-4)
  const TUNED = { grass: { spec: 0.05, glow: 1.05, wrap: 1.15, ground: 0, bri: 0.99, warm: 0.01, sat: 1 }, bushes: { spec: 0.17, glow: 0.69, wrap: 1.24, bri: 1.06, warm: 0, sat: 1 },
    trees: { spec: 0, glow: 0.88, wrap: 1, bri: 1, warm: 0, sat: 1 }, distant: { spec: 0.21, glow: 0.68, bri: 0.98, warm: 0, sat: 1 } };
  // the look before it (master up to 26 Dec): everything at 1, the grass at its own light
  const BEFORE = { grass: { spec: 1, glow: 1, wrap: 1, ground: 0, bri: 1, warm: 0, sat: 1 }, bushes: { spec: 1, glow: 1, wrap: 1, bri: 1, warm: 0, sat: 1 },
    trees: { spec: 1, glow: 1, wrap: 1, bri: 1, warm: 0, sat: 1 }, distant: { spec: 1, glow: 1, bri: 1, warm: 0, sat: 1 } };
  const PRESETS = {
    'The game': GAME, 'Tuned 26 Dec (with shine)': TUNED, 'Before 26 Dec': BEFORE,
    'D: shine off, wrap 0.05': { grass: { spec: 0, glow: 0.05, wrap: 0.05, ground: 0 }, bushes: { spec: 0, glow: 0.05, wrap: 0.05 }, trees: { spec: 0, glow: 0.05, wrap: 0.05 }, distant: { spec: 0 } },
    'Shine off, wrap whole': { grass: { spec: 0, glow: 0, wrap: 1, ground: 0 }, bushes: { spec: 0, glow: 0, wrap: 1 }, trees: { spec: 0, glow: 0, wrap: 1 }, distant: { spec: 0 } },
    'A little shine (0.1)': { grass: { spec: 0.1, glow: 0, wrap: 1, ground: 0 }, bushes: { spec: 0.1, glow: 0, wrap: 1 }, trees: { spec: 0.1, glow: 0, wrap: 1 }, distant: { spec: 0.1 } },
  };
  const clone = o => JSON.parse(JSON.stringify(o));
  let mine = clone(GAME);
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) for (const g in GAME) Object.assign(mine[g], s[g] || {}); } catch (e) {}
  let holding = false;
  const ready = () => !!(L() && L().plant && L().grassTone && T() && T().impTone);
  function apply(vals) {
    if (!ready()) return false;
    for (const g in GROUPS) {
      const u = GROUPS[g].u(), v = vals[g];
      if (u.spec) u.spec.value = v.spec;
      if (u.glow) u.glow.value = v.glow;
      if (u.wrap && v.wrap !== undefined) u.wrap.value = v.wrap;
      if (u.ground && v.ground !== undefined) u.ground.value = v.ground;
      if (u.tone) u.tone.value.set(v.bri, v.warm, v.sat, 0);
    }
    return true;
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch (e) {} };
  const r2 = x => Math.round(x * 100) / 100;
  function text(vals) {
    vals = vals || mine; const out = [];
    for (const g in GAME) out.push(g + ': ' + Object.keys(GAME[g]).map(k => k + ' ' + r2(vals[g][k])).join(', '));
    return 'PLANT-DESK ' + new Date().toISOString().slice(0, 16) + '\n' + out.join('\n');
  }

  // ---- the sun and the views
  const P = () => W.FLIGHT_PROBE;
  const root = () => { let r = P().craft().parent; while (r && r.parent) r = r.parent; return r; };
  function sunYaw() {
    let Lt = null; root().traverse(o => { if (o.isDirectionalLight && o.castShadow && !Lt) Lt = o; }); if (!Lt) return 0;
    Lt.updateMatrixWorld(); Lt.target.updateMatrixWorld();
    const p = new Lt.position.constructor().setFromMatrixPosition(Lt.matrixWorld), t = new Lt.position.constructor().setFromMatrixPosition(Lt.target.matrixWorld);
    return Math.atan2(p.x - t.x, -(p.z - t.z));
  }
  let hours = null;
  function sunHours() {
    if (hours) return hours; const C = W.DAY_CLOCK; let low = null, high = null;
    for (let h = 4; h <= 13; h += 0.25) { C.jump({ localHours: h }); const d = C.day(); if (low === null && d.sunEl >= 8.5) low = h; if (!high || d.sunEl > high.el) high = { h, el: d.sunEl }; }
    hours = { low: low === null ? 6 : low, high: high ? high.h : 12.5 }; return hours;
  }
  const REL = { front: 0, beside: 90, behind: 180 };
  let lastRel = 'front', lastView = 'outside';
  // the aeroplane's pose: hdg = the camera's yaw (atan2(dx, -dz), the sun's convention) - 90 deg (measured on the C172 at w15, 26 Dec: yaw(hdg 0) = 1.571, + 1)
  // the aeroplane by hand and still: manual, every throttle 0, the parking brake on (FLIGHT_PROBE.setManual, sim.ctl)
  function still() {
    try { const F = P(); if (F.setManual && !F.manual()) F.setManual(true, 'api'); const c = F.sim().ctl; c.thr = 0; if (Array.isArray(c.eng)) for (const e of c.eng) if (e) e.thr = 0; c.brake = 1; } catch (e) {}
  }
  async function turnTo(yaw) {
    const s = P().sim(), c = s.cgPos(), x = c[0], z = c[2];
    if (c[1] - P().world().terrainH(x, z) > 6) return false;   // airborne: the clock moves, the aeroplane does not
    still(); await P().place({ pose: { hdg: yaw - Math.PI / 2, x, z, y: P().world().terrainH(x, z) } }); still(); return true;
  }
  async function sun(rel, h) {
    rel = rel || lastRel; lastRel = rel; const C = W.DAY_CLOCK; if (!C) return 'no clock';
    C.rate(0); const H = sunHours(); C.jump({ localHours: h === 'high' ? H.high : H.low });
    await new Promise(r => setTimeout(r, 300));
    const V = sunYaw() + (REL[rel] || 0) * D2R;   // the eye looks along V: 0 = into the sun
    await turnTo(V); await new Promise(r => setTimeout(r, 600)); await view(lastView);
    return (h === 'high' ? 'high' : 'low') + ' sun, ' + rel;
  }
  let stand = null;
  function findStand() {
    if (stand) return stand; const c = P().sim().cgPos(); let best = null;
    for (let dz = -1600; dz <= 1600; dz += 80) for (let dx = -1600; dx <= 1600; dx += 80) {
      const d = Math.hypot(dx, dz); if (d < 400 || d > 1600) continue;
      const x = c[0] + dx, z = c[2] + dz, n = T().drawn(x, z, 30).length / 4; if (!best || n > best.n) best = { x, z, n };
    }
    if (best) best.y = P().world().terrainH(best.x, best.z); stand = best; return best;
  }
  async function view(v) {
    v = v || lastView; lastView = v; const F = P(); if (!F) return;
    if (v === 'outside') { F.camMode('chase'); return v; }
    if (v === 'cabin') { F.camMode('cockpit'); return v; }
    const V = sunYaw() + (REL[lastRel] || 0) * D2R;
    if (v === 'low') {   // 40 m up, 60 m behind the aeroplane, along V, a little down
      const c = F.sim().cgPos(), x = c[0] - Math.sin(V) * 60, z = c[2] + Math.cos(V) * 60, y = F.world().terrainH(x, z) + 40;
      F.devFree(x, y, z, V, -0.18); return v;
    }
    if (v === 'treeline') {   // the densest stand 400-1600 m out, seen from the hand-over distance along V
      const S = findStand(); if (!S) return 'no stand'; const near = +(T().get()[2]) || 120;
      const x = S.x - Math.sin(V) * near, z = S.z + Math.cos(V) * near, y = F.world().terrainH(x, z) + 12;
      F.devFree(x, y, z, V, Math.atan2(S.y + 8 - y, near)); return v;
    }
  }

  // ---- the panel
  const css = `#plantDesk{position:fixed;right:12px;top:70px;z-index:99999;width:300px;max-height:86vh;overflow:auto;background:rgba(20,22,20,.88);color:#e8e4d8;
    font:12px/1.3 system-ui,sans-serif;border:1px solid #6a6450;border-radius:6px;box-shadow:0 4px 18px rgba(0,0,0,.5);user-select:none}
    #plantDesk .pdH{cursor:move;padding:6px 8px;background:#3a3628;font-weight:600;display:flex;justify-content:space-between;align-items:center}
    #plantDesk .pdB{padding:6px 8px}#plantDesk.fold .pdB{display:none}
    #plantDesk h4{margin:8px 0 3px;font-size:12px;color:#f2d27a;display:flex;justify-content:space-between}
    #plantDesk .row{display:grid;grid-template-columns:96px 1fr 36px;gap:4px;align-items:center;margin:1px 0}
    #plantDesk input[type=range]{width:100%;margin:0}#plantDesk .val{text-align:right;font-variant-numeric:tabular-nums}
    #plantDesk button{background:#4a4534;color:#eee;border:1px solid #777055;border-radius:3px;padding:2px 6px;margin:2px 2px 0 0;font-size:11px;cursor:pointer}
    #plantDesk button:hover{background:#5d5740}#plantDesk .hold{background:#6b3b2b}#plantDesk.holding{outline:2px solid #e07b4f}
    #plantDesk textarea{width:100%;height:84px;font:11px monospace;background:#111;color:#ddd;border:1px solid #555;margin-top:4px}
    #plantDesk .lab{color:#aaa;margin-top:6px}`;
  const el = (tag, attrs, kids) => { const e = document.createElement(tag); Object.assign(e, attrs || {}); (kids || []).forEach(k => e.appendChild(typeof k === 'string' ? document.createTextNode(k) : k)); return e; };
  const inputs = {};
  function refresh() { for (const id in inputs) { const [g, k] = id.split('.'), v = (holding ? GAME : mine)[g][k]; inputs[id][0].value = v; inputs[id][1].textContent = r2(v).toFixed(2); } }
  function setHold(h) { holding = h; apply(h ? GAME : mine); const d = document.getElementById('plantDesk'); if (d) d.classList.toggle('holding', h); refresh(); }
  function build() {
    if (document.getElementById('plantDesk')) return;
    document.head.appendChild(el('style', { textContent: css }));
    const body = el('div', { className: 'pdB' });
    const fold = el('button', { textContent: '–', title: 'fold' });
    const head = el('div', { className: 'pdH' }, [el('span', { textContent: 'Plant desk (live)' }), fold]);
    const box = el('div', { id: 'plantDesk' }, [head, body]);
    fold.onclick = () => { box.classList.toggle('fold'); fold.textContent = box.classList.contains('fold') ? '+' : '–'; };
    // drag by the title
    head.onpointerdown = e => { if (e.target === fold) return; const r = box.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top; head.setPointerCapture(e.pointerId);
      head.onpointermove = m => { box.style.left = Math.max(0, m.clientX - ox) + 'px'; box.style.top = Math.max(0, m.clientY - oy) + 'px'; box.style.right = 'auto'; };
      head.onpointerup = () => { head.onpointermove = null; head.onpointerup = null; }; };
    // the sun, the views, the comparison
    const B = (t, f, cls) => { const b = el('button', { textContent: t }); if (cls) b.className = cls; b.onclick = () => { Promise.resolve(f()).catch(err => console.warn('PLANTDESK', err)); }; return b; };
    body.appendChild(el('div', { className: 'lab', textContent: 'Sun (turns the aeroplane on the ground)' }));
    body.appendChild(el('div', {}, [B('Low in front', () => sun('front', 'low')), B('Beside', () => sun('beside', 'low')), B('Behind', () => sun('behind', 'low')), B('High', () => sun(lastRel, 'high'))]));
    body.appendChild(el('div', { className: 'lab', textContent: 'View' }));
    body.appendChild(el('div', {}, [B('Outside', () => view('outside')), B('Cabin', () => view('cabin')), B('Low flight', () => view('low')), B('Treeline', () => view('treeline'))]));
    const hold = el('button', { textContent: 'Hold: the game  ( ` key )', className: 'hold' });
    hold.onpointerdown = () => setHold(true); hold.onpointerup = hold.onpointerleave = () => { if (holding) setHold(false); };
    body.appendChild(el('div', {}, [hold]));
    body.appendChild(el('div', { className: 'lab', textContent: 'Starting points' }));
    const pr = el('div'); for (const n in PRESETS) pr.appendChild(B(n, () => api.set(PRESETS[n]))); body.appendChild(pr);
    for (const g in GROUPS) {
      const h = el('h4', {}, [el('span', { textContent: GROUPS[g].label }), B('reset', () => api.reset(g))]); body.appendChild(h);
      const u = ready() ? GROUPS[g].u() : null;
      for (const [k, lab, mn, mx, st] of FIELDS) {
        if (!(k in GAME[g])) continue;
        const r = el('input', { type: 'range', min: mn, max: mx, step: st, value: mine[g][k] }), v = el('span', { className: 'val', textContent: r2(mine[g][k]).toFixed(2) });
        r.oninput = () => { if (holding) setHold(false); mine[g][k] = +r.value; v.textContent = (+r.value).toFixed(2); apply(mine); save(); };
        r.ondblclick = () => api.reset(g, k);
        inputs[g + '.' + k] = [r, v];
        body.appendChild(el('div', { className: 'row' }, [el('span', { textContent: lab }), r, v]));
      }
      void u;
    }
    const ta = el('textarea', { readOnly: true });
    body.appendChild(el('div', {}, [B('Copy my values', () => { ta.value = api.copy(); })]));
    body.appendChild(ta);
    // keep the game's keys out of the panel (a slider's arrows are not the aeroplane's)
    box.addEventListener('keydown', e => e.stopPropagation()); box.addEventListener('keyup', e => e.stopPropagation());
    document.body.appendChild(box);
  }
  addEventListener('keydown', e => { if (e.key === '`' && !e.repeat && !holding) { setHold(true); e.preventDefault(); } }, true);
  addEventListener('keyup', e => { if (e.key === '`' && holding) { setHold(false); e.preventDefault(); } }, true);

  const api = {
    get: () => clone(mine), game: () => clone(GAME), text: () => text(mine),
    set(o) { for (const g in o || {}) if (mine[g]) for (const k in o[g]) if (k in GAME[g]) mine[g][k] = +o[g][k]; if (holding) holding = false; apply(mine); save(); refresh(); return clone(mine); },
    reset(g, k) { for (const gg of g ? [g] : Object.keys(GAME)) { if (k) mine[gg][k] = GAME[gg][k]; else mine[gg] = clone(GAME[gg]); } apply(mine); save(); refresh(); return clone(mine); },
    copy() { const t = text(mine); try { navigator.clipboard && navigator.clipboard.writeText(t); } catch (e) {} console.log(t); return t; },
    hold: setHold, sun, view, still, apply: () => apply(holding ? GAME : mine), PRESETS,
  };
  W.PLANTDESK = api;
  // the panel and the values once the world's dials exist (the cover and the cards are made in the flight's boot)
  const upT = setInterval(() => { if (!document.body) return; build(); if (ready() && apply(holding ? GAME : mine)) { refresh(); clearInterval(upT); } }, 1000);
  // a material made later (a new ring cell, a new species) reads the same uniforms: nothing to re-apply
})();
