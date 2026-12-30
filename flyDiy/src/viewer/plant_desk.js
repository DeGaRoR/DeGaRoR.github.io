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
// WS-798 (the user 28 Dec: "The grass now seems a lot darker than the ground it stands on, especially during the day"): the grass's FOOT (how much of
// the ground's colour and light the blade takes at its root, and up to which height - trees.js FOOT_VS) and its DAYLIGHT MATCH (brightness under a
// high sun only, trees.js U_GDAYK), both at today's picture by default; 'Grass vs ground' measures the grass against the bare ground under it in the
// picture (one frame with the grass, one without it, the pixels that changed); places Plateau / Home / Pacific (the page reloads there) and a
// middle sun. Console: PLANTDESK.measure() / .place('pacific') / .sun('front', 'mid').
(function () {
  'use strict';
  let on = false; try { on = new URLSearchParams(location.search).get('plantdesk') === '1'; } catch (e) {}
  if (!on) return;
  const W = window, KEY = 'flydiy.plantdesk', D2R = Math.PI / 180;
  const PLACES = { plateau: { label: 'Plateau', spawn: 'w15' }, home: { label: 'Home', spawn: null }, pacific: { label: 'Pacific', spawn: 'w20' } };   // (WS-798)
  // ---- straight into the Plateau
  try {
    if (localStorage.getItem(KEY + '.route0') === null) localStorage.setItem(KEY + '.route0', localStorage.getItem('flydiy.route') || '');
    const pl = PLACES[localStorage.getItem(KEY + '.place') || 'plateau'] || PLACES.plateau, rt = { v: 2, base: 'HOME', to: 'CIRCUIT' }; if (pl.spawn) rt.spawn = pl.spawn;
    localStorage.setItem('flydiy.route', JSON.stringify(rt));   // (the perf rigs' spawn override, app.js G710; WS-798: the place the desk was asked for)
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
    try { if (W.NEW_PLANE && W.NEW_PLANE.isOpen()) W.NEW_PLANE.close(); } catch (e) {}   // (A0 28 Dec: on a fresh profile the new-aeroplane list stayed open over the flight)
    b.click(); presses++; lastPress = performance.now();
  }, 1500);

  // ---- the dials
  const L = () => W.TREE_LEAF, T = () => W.TREE_LOD;
  const GROUPS = {
    grass: { label: 'GRASS', u: () => ({ spec: L().grassSpec, glow: L().grassSSSK, wrap: L().grassWrapK, ground: L().grassGround, tone: L().grassTone, foot: L().grassFoot, day: L().grassDay }) },
    // WS-876 (the user 30 Dec 12:46: "the controls you gave me, but for all vegetation, including all bushes, flowers and ferns"): one group per kind,
    // each with the dials its material has (trees.js VEG; the cards: brightness, saturation and hue - no shine, the user's own WS-127 took it off them; their light is the trees' wrap and glow)
    reeds: { label: 'REEDS & FERNS', u: () => vegCov('reeds') },
    redbush: { label: 'LOW RED BUSHES', u: () => vegCard('redbush') },
    lowbush: { label: 'OTHER LOW BUSHES (vaccinium, elliottia, cassiope)', u: () => vegCard('lowbush') },
    flowers: { label: 'FLOWERS', u: () => vegCard('flowers') },
    bushes: { label: 'BIG BUSHES (birch, holly, raspberry, sapling)', u: () => { const P = L().plant.shrub; return { spec: P.spec, glow: P.sssK, wrap: P.wrapK, tone: P.tone }; } },
    lawn: { label: 'LAWN (mown grass)', u: () => vegCov('lawn') },
    trees: { label: 'TREES (3D)', u: () => { const P = L().plant.tree; return { spec: P.spec, glow: P.sssK, wrap: P.wrapK, tone: P.tone }; } },
    distant: { label: 'DISTANT TREES', u: () => ({ spec: T().impSpec, glow: T().impWrapK, tone: T().impTone }) },
    trunks: { label: 'TRUNKS (3D trees)', u: () => { const G = L().veg.trunks; return { spec: G.spec, tone: G.tone }; } },
  };
  function vegCov(g) { const G = L().veg[g]; return { spec: G.spec, glow: G.sssK, wrap: G.wrapK, tone: G.tone }; }
  function vegCard(g) { const G = L().veg[g]; return { bri: G.bri, sat: G.sat, hue: G.hue }; }
  // the sliders: [key, label, min, max, step]; 'glow' on the distant cards scales their wrap and glow together (one dial in their shader)
  const FIELDS = [['spec', 'shine', 0, 1, 0.01], ['glow', 'sun through leaves', 0, 1.5, 0.01], ['wrap', 'wrap (soft light)', 0, 1.5, 0.01],
    ['ground', 'ground light share', 0, 1, 0.01], ['foot', 'foot: ground colour + light', 0, 1, 0.01], ['footH', 'foot: up to (x height)', 0.05, 1, 0.01],
    ['day', 'daylight match (high sun)', -0.3, 0.8, 0.01], ['bri', 'brightness', 0.3, 1.7, 0.01], ['warm', 'warmth', -1, 1, 0.01], ['sat', 'saturation', 0, 1.6, 0.01],
    ['hue', 'hue', -0.3, 0.3, 0.005]];   // (hue: the cards' kinds, WS-876)
  // THE GAME's values = the shaders' defaults (the user's look, 26 Dec 21:31: trees.js THE USER'S LOOK; GATE COVER 24 holds the two tables equal)
  const GAME = { grass: { spec: 0.05, glow: 1.05, wrap: 1.15, ground: 0.59, foot: 0, footH: 0.36, day: 0.8, bri: 1.09, warm: 0.51, sat: 1 }, bushes: { spec: 0.17, glow: 0.54, wrap: 1.22, bri: 1.37, warm: 0.59, sat: 0.85 },
    trees: { spec: 0, glow: 0.88, wrap: 1, bri: 1, warm: 0, sat: 1 }, distant: { spec: 0.21, glow: 1, bri: 1.08, warm: 0, sat: 1 } };
  // the look before it (master up to 26 Dec): everything at 1, the grass at its own light
  const BEFORE = { grass: { spec: 1, glow: 1, wrap: 1, ground: 0, foot: 0, footH: 0.35, day: 0, bri: 1, warm: 0, sat: 1 }, bushes: { spec: 1, glow: 1, wrap: 1, bri: 1, warm: 0, sat: 1 },
    trees: { spec: 1, glow: 1, wrap: 1, bri: 1, warm: 0, sat: 1 }, distant: { spec: 1, glow: 1, bri: 1, warm: 0, sat: 1 } };
  const PRESETS = {
    'The game': GAME, 'Before 26 Dec': BEFORE,
    'D: shine off, wrap 0.05': { grass: { spec: 0, glow: 0.05, wrap: 0.05, ground: 0 }, bushes: { spec: 0, glow: 0.05, wrap: 0.05 }, trees: { spec: 0, glow: 0.05, wrap: 0.05 }, distant: { spec: 0 } },
    'Shine off, wrap whole': { grass: { spec: 0, glow: 0, wrap: 1, ground: 0 }, bushes: { spec: 0, glow: 0, wrap: 1 }, trees: { spec: 0, glow: 0, wrap: 1 }, distant: { spec: 0 } },
    'A little shine (0.1)': { grass: { spec: 0.1, glow: 0, wrap: 1, ground: 0 }, bushes: { spec: 0.1, glow: 0, wrap: 1 }, trees: { spec: 0.1, glow: 0, wrap: 1 }, distant: { spec: 0.1 } },
  };
  const clone = o => JSON.parse(JSON.stringify(o));
  let mine = clone(GAME), saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (saved) for (const g in GAME) Object.assign(mine[g], saved[g] || {}); } catch (e) {}
  // WS-876: the kinds' game values are what they read when the panel first sees them (trees.js VEG starts each at today's picture) - never a
  // second copy of a number; 'The game' and the hold then return exactly that
  const VEG_KEYS = { reeds: ['spec', 'glow', 'wrap', 'bri', 'warm', 'sat'], lawn: ['spec', 'glow', 'wrap', 'bri', 'warm', 'sat'], trunks: ['spec', 'bri', 'warm', 'sat'],
    redbush: ['bri', 'sat', 'hue'], lowbush: ['bri', 'sat', 'hue'], flowers: ['bri', 'sat', 'hue'] };
  let snapped = false;
  function snap() {
    if (snapped || !L() || !L().veg) return snapped;
    for (const g in VEG_KEYS) { const u = GROUPS[g].u(), o = {};
      for (const k of VEG_KEYS[g]) o[k] = k === 'bri' && u.tone ? u.tone.value.x : k === 'warm' ? u.tone.value.y : k === 'sat' && u.tone ? u.tone.value.z : u[k].value;
      GAME[g] = o; mine[g] = Object.assign(clone(o), (saved && saved[g]) || {}); }
    return (snapped = true);
  }
  let holding = false;
  const ready = () => !!(L() && L().plant && L().grassTone && L().grassFoot && T() && T().impTone && snap());
  function apply(vals) {
    if (!ready()) return false;
    for (const g in GROUPS) {
      const u = GROUPS[g].u(), v = vals[g];
      if (!v) continue;
      if (u.spec && v.spec !== undefined) u.spec.value = v.spec;
      if (u.glow && v.glow !== undefined) u.glow.value = v.glow;
      if (u.wrap && v.wrap !== undefined) u.wrap.value = v.wrap;
      if (u.ground && v.ground !== undefined) u.ground.value = v.ground;
      if (u.tone) u.tone.value.set(v.bri, v.warm, v.sat, 0);
      if (u.foot && v.foot !== undefined) { u.foot.value.x = v.foot; u.foot.value.y = v.footH; }
      if (u.day && v.day !== undefined) u.day.value = v.day;
      if (u.bri && v.bri !== undefined) u.bri.value = v.bri; if (u.sat && v.sat !== undefined) u.sat.value = v.sat; if (u.hue && v.hue !== undefined) u.hue.value = v.hue;   // (a card kind's own, WS-876)
    }
    if (L().vegSync) L().vegSync();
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
    hours = { low: low === null ? 6 : low, high: high ? high.h : 12.5 }; hours.mid = (hours.low + hours.high) / 2; return hours;
  }
  const REL = { front: 0, beside: 90, behind: 180 };
  let lastRel = 'front', lastView = 'outside';
  // the aeroplane's pose: hdg = the camera's yaw (atan2(dx, -dz), the sun's convention) - 90 deg (measured on the C172 at w15, 26 Dec: yaw(hdg 0) = 1.571, + 1)
  // the aeroplane by hand and still: manual, every throttle 0, the parking brake on (FLIGHT_PROBE.setManual, sim.ctl)
  function still() {
    try { const F = P(); if (F.setManual && !F.manual()) F.setManual(true, 'api'); const c = F.sim().ctl; c.thr = 0; if (Array.isArray(c.eng)) for (const e of c.eng) if (e) e.thr = 0; c.brake = 1;
      // (A0 28 Dec 22:2x: the hand's own lever was seeded at 38 % and wrote it back - the aeroplane rolled into the bushes: the hand takes it as it now is)
      const I = F.input && F.input(); if (I && I.seed) I.seed(Object.assign({}, c, { thr: 0 }), { air: false });
    } catch (e) {}
  }
  async function turnTo(yaw) {
    const s = P().sim(), c = s.cgPos(), x = c[0], z = c[2];
    if (c[1] - P().world().terrainH(x, z) > 6) return false;   // airborne: the clock moves, the aeroplane does not
    still(); await P().place({ pose: { hdg: yaw - Math.PI / 2, x, z, y: P().world().terrainH(x, z) } }); still(); return true;
  }
  async function sun(rel, h) {
    rel = rel || lastRel; lastRel = rel; const C = W.DAY_CLOCK; if (!C) return 'no clock';
    C.rate(0); const H = sunHours(); C.jump({ localHours: h === 'high' ? H.high : h === 'mid' ? H.mid : H.low });
    await new Promise(r => setTimeout(r, 300));
    const V = sunYaw() + (REL[rel] || 0) * D2R;   // the eye looks along V: 0 = into the sun
    await turnTo(V); await new Promise(r => setTimeout(r, 600)); await view(lastView);
    return (h === 'high' ? 'high' : h === 'mid' ? 'middle' : 'low') + ' sun (' + sunEl().toFixed(0) + ' deg), ' + rel;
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

  // ---- WS-798: the grass against the ground under it, in the picture - one frame as it is, one with the grass rings hidden (the scene's
  // 'coverRing' groups: the cover and the field), the pixels that changed; the mean linear brightness of the one over the other there.
  // Only on the button (a readback each time: a stall, never per frame)
  const sunEl = () => { try { return W.DAY_CLOCK.day().sunEl; } catch (e) { return NaN; } };
  function measure() {
    const AA = W.FLYDIY_AA, R = W.FLYDIY_RENDERER; if (!AA || !R || !AA.render) return Promise.resolve({ err: 'no renderer' });
    const gl = R.getContext(), sc = root(), rings = []; sc.traverse(o => { if (/^coverRing/.test(o.name || '')) rings.push(o); });
    if (!rings.length) return Promise.resolve({ err: 'no grass rings' });
    return new Promise(res => {
      const orig = AA.render, shots = []; let k = 0;
      AA.render = function () { const out = orig.apply(this, arguments);
        if (k < 6) { k++; if (k === 2 || k === 5) { const c = R.domElement, w = c.width, h = c.height, px = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); shots.push({ w, h, px }); }
          if (k === 3) for (const o of rings) o.visible = false; }
        if (k >= 6) { AA.render = orig; for (const o of rings) o.visible = true;
          const [A, B] = shots, lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }, LUM = [0.2126, 0.7152, 0.0722];
          let n = 0, sa = 0, sb = 0; for (let i = 0; i < A.px.length; i += 4) { let la = 0, lb = 0; for (let j = 0; j < 3; j++) { la += LUM[j] * lin(A.px[i + j]); lb += LUM[j] * lin(B.px[i + j]); }
            if (Math.abs(la - lb) > 0.01 || Math.abs(A.px[i + 1] - B.px[i + 1]) > 6) { n++; sa += la; sb += lb; } }
          const o = { ratio: n ? +(sa / Math.max(1e-6, sb)).toFixed(3) : null, pixels: n, share: +(100 * n / (A.w * A.h)).toFixed(1), sun: +sunEl().toFixed(1), dayW: L().grassDayW ? +L().grassDayW().toFixed(2) : null };
          console.log('PLANTDESK grass vs ground', o); res(o); }
        return out; };
    });
  }
  function place(name) { if (!PLACES[name]) return 'places: ' + Object.keys(PLACES).join(', ');
    try { localStorage.setItem(KEY + '.place', name); localStorage.setItem(KEY + '.route0', localStorage.getItem(KEY + '.route0') !== null ? localStorage.getItem(KEY + '.route0') : (localStorage.getItem('flydiy.route') || '')); } catch (e) {}
    location.reload(); return 'to ' + PLACES[name].label; }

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
    body.appendChild(el('div', {}, [B('Low in front', () => sun('front', 'low')), B('Beside', () => sun('beside', 'low')), B('Behind', () => sun('behind', 'low')), B('Middle', () => sun(lastRel, 'mid')), B('High', () => sun(lastRel, 'high'))]));
    body.appendChild(el('div', { className: 'lab', textContent: 'Place (the page reloads there)' }));
    body.appendChild(el('div', {}, Object.keys(PLACES).map(n => B(PLACES[n].label, () => place(n)))));
    const rd = el('div', { className: 'val', textContent: 'grass / ground: press Measure' }); rd.style.textAlign = 'left';
    body.appendChild(el('div', { className: 'lab', textContent: 'Grass vs the bare ground under it (in the picture)' }));
    body.appendChild(el('div', {}, [B('Measure', async () => { rd.textContent = 'measuring...'; const o = await measure(); rd.textContent = o.err ? o.err : 'grass / ground ' + o.ratio + '  (' + o.share + ' % of the picture; sun ' + o.sun + ' deg, daylight weight ' + o.dayW + ')'; }), rd]));
    body.appendChild(el('div', { className: 'lab', textContent: 'View' }));
    body.appendChild(el('div', {}, [B('Outside', () => view('outside')), B('Cabin', () => view('cabin')), B('Low flight', () => view('low')), B('Treeline', () => view('treeline'))]));
    const hold = el('button', { textContent: 'Hold: the game  ( ` key )', className: 'hold' });
    hold.onpointerdown = () => setHold(true); hold.onpointerup = hold.onpointerleave = () => { if (holding) setHold(false); };
    body.appendChild(el('div', {}, [hold]));
    body.appendChild(el('div', { className: 'lab', textContent: 'Starting points' }));
    const pr = el('div'); for (const n in PRESETS) pr.appendChild(B(n, () => api.set(PRESETS[n]))); body.appendChild(pr);
    snap();
    for (const g in GROUPS) {
      if (!GAME[g]) continue;
      // WS-876: every group folded until its name is clicked (ten groups; the panel stays readable)
      const sec = el('div'), nm = el('span', { textContent: '+ ' + GROUPS[g].label }); sec.style.display = 'none'; nm.style.cursor = 'pointer';
      nm.onclick = () => { const open = sec.style.display === 'none'; sec.style.display = open ? '' : 'none'; nm.textContent = (open ? '– ' : '+ ') + GROUPS[g].label; };
      const h = el('h4', {}, [nm, B('reset', () => api.reset(g))]); body.appendChild(h); body.appendChild(sec);
      const u = ready() ? GROUPS[g].u() : null;
      for (const [k, lab, mn, mx, st] of FIELDS) {
        if (!(k in GAME[g])) continue;
        const r = el('input', { type: 'range', min: mn, max: mx, step: st, value: mine[g][k] }), v = el('span', { className: 'val', textContent: r2(mine[g][k]).toFixed(2) });
        r.oninput = () => { if (holding) setHold(false); mine[g][k] = +r.value; v.textContent = (+r.value).toFixed(2); apply(mine); save(); };
        r.ondblclick = () => api.reset(g, k);
        inputs[g + '.' + k] = [r, v];
        sec.appendChild(el('div', { className: 'row' }, [el('span', { textContent: lab }), r, v]));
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
    hold: setHold, sun, view, still, apply: () => apply(holding ? GAME : mine), PRESETS, measure, place,
  };
  W.PLANTDESK = api;
  // the panel and the values once the world's dials exist (the cover and the cards are made in the flight's boot)
  const upT = setInterval(() => { if (!document.body) return; build(); if (ready() && apply(holding ? GAME : mine)) { refresh(); clearInterval(upT); } }, 1000);
  // a material made later (a new ring cell, a new species) reads the same uniforms: nothing to re-apply
})();
