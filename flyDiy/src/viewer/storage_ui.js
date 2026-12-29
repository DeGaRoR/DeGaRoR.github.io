// storage_ui.js - G2690 HANGAR-STORAGE: WHERE YOUR AEROPLANES ARE KEPT (futureDesigns/game/HANGAR-STORAGE-2026-10-10.md,
// the user's OK of 10 Oct with one correction: NO in-world click - clicking a plane in the world does nothing; rolling
// out and flying a stored plane happens ONLY here, in the garage).
//
// The garage's own look (editor.css: the --ed-* tokens declared once on its roots, #hsStore among them; IBM Plex Sans
// upright; the fleet popup's scrim, box, pills and cards). The garage of `here` (the building the garage is open in):
//   THE FLOOR      the stand - drop a card here = "Work on" (the slot loaded onto the stand; the aeroplane there before
//                  takes the newcomer's place: a swap)
//   INSIDE n/N     the building's inside slots (the residents beside the stand), numbered
//   OUTSIDE m/M    the aerodrome's apron slots (the fleet's tie-down spots), numbered
//   LONG-TERM      kept, never drawn, unlimited; no Fly (load it first)
// Drag and drop between the columns (onto a numbered slot, or anywhere in a column: its first free one); a phone - and
// any pointer - taps a card, then a column or a slot. Every move is the core's ONE move (71_player_bases.js playerMove,
// through app.js window.FLYDIY_STORE.move): free and instant in sandbox and career; a refusal says why, here.
// FLY: each shown card (floor / inside / outside) - a small confirmation in the garage's look, then the existing roll-out
// (FLYDIY_STORE.fly: inside -> lined up on the runway by the wind, outside -> the apron's stand, the floor -> today's).
// Nothing here touches the world, its input path or a bake: the drawn residents / apron props follow the document.
// G3260 (ROUTES, the career only: the doors exist when app.js published FLYDIY_STORE.route*): "assign to a route" on a
// card (where it stands -> an aerodrome its gear can use, a free hired pilot; the terms said before signing), and ON A
// ROUTE - the planes flying a route from this field, "on route A – B", not movable, with End route (free, no penalty).
(function () {
  'use strict';
  const W = window;
  // PARKED (WS-551, 23 Dec 2026): the user, "Get rid of storage for now (that functionality is dead) and export all". The
  // menu's #gStore is gone (body.html); while this is true nothing binds a button and STORAGE_UI.open() refuses. The file
  // stays in the tree and the build. NOT parked: the core's one move (71_player_bases.js playerMove) and the hangar
  // placement the game itself uses; the tutorial's swap goes through the Load screen (79_story.js STORY_STORAGE_PARKED)
  const STORAGE_PARKED = true;
  const ST = { el: null, sel: null, msg: '', confirm: null, drag: null, renders: 0, rt: null, rsAsk: false };
  const API = () => W.FLYDIY_STORE || null;
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const WORDS = {
    floor: 'on the floor', inside: 'inside', outside: 'outside', long: 'long-term',
    start: { door: 'rolls out of the hangar door, then taxis out', lineup: 'starts lined up on the runway, into the wind',
             stand: 'starts on the apron stand, then taxis out' },
  };
  const CSS = `
#hsStore { position:fixed; inset:0; z-index:61; background:rgba(12,11,10,.78); display:flex; align-items:center;
  justify-content:center; font:400 12px/1.35 'IBM Plex Sans'; font-style:normal; color:var(--ed-ink); }
#hsStore[hidden] { display:none; }
#hsStore * { font-style:normal; box-sizing:border-box; }
#hsStore .hsBox { width:min(980px, 96vw); max-height:88vh; overflow:auto; background:var(--ed-panel);
  border:1px solid var(--ed-hair); border-radius:10px; padding:18px 20px 16px; position:relative; }
#hsStore .hsH { display:flex; align-items:center; justify-content:space-between; gap:10px; }
#hsStore .hsH > span { font:500 13px/1 'IBM Plex Sans'; letter-spacing:.14em; color:var(--ed-ink); }
#hsStore .hsSub { font:400 11px/1.4 'IBM Plex Sans'; color:var(--ed-dim); margin:6px 0 10px; }
#hsStore .hsMsg { font:500 11px/1.4 'IBM Plex Sans'; color:var(--ed-warn); min-height:16px; margin:0 0 8px; }
#hsStore .hsMsg.ok { color:var(--ed-acc); }
#hsStore .hsRestore { display:flex; flex-wrap:wrap; align-items:center; gap:8px 12px; margin:0 0 10px; padding:9px 12px; border:1px solid var(--ed-border); border-radius:8px; background:var(--ed-btn-bg); font:400 12px/1.4 'IBM Plex Sans'; color:var(--ed-dim); }
#hsStore .hsRestore b { color:var(--ed-ink); font-weight:600; }
#hsStore .hsRestore .hsRsWhat { flex:1 1 220px; min-width:0; }
#hsStore .hsRestore .hsRsWorks { color:var(--ed-acc); }
#hsStore .hsFloor { border:1px dashed var(--ed-border); border-radius:8px; padding:8px 10px; margin-bottom:12px;
  background:var(--ed-board); display:flex; align-items:center; gap:12px; min-height:64px; }
#hsStore .hsFloor .hsColH { margin:0; border:0; padding:0; flex:0 0 auto; }
#hsStore .hsCols { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:12px; }
#hsStore .hsCol { background:var(--ed-board); border:1px solid var(--ed-hair); border-radius:8px; padding:8px;
  display:flex; flex-direction:column; gap:6px; min-height:120px; }
#hsStore .hsColH { font:500 10px/1 'IBM Plex Sans'; letter-spacing:.12em; text-transform:uppercase; color:var(--ed-dim);
  padding-bottom:6px; border-bottom:1px solid var(--ed-hair); margin-bottom:2px; display:flex; justify-content:space-between; }
#hsStore .hsColH b { font-weight:600; color:var(--ed-ink); letter-spacing:.06em; }
#hsStore .hsSlot { border:1px dashed var(--ed-hair); border-radius:8px; min-height:58px; display:flex; align-items:stretch; }
#hsStore .hsSlot.empty { align-items:center; justify-content:center; color:var(--ed-faint); font:400 10.5px/1 'IBM Plex Sans'; }
#hsStore .hsDrop { outline:2px solid var(--ed-acc); outline-offset:-2px; background:var(--ed-acc-soft); }
#hsStore .hsTarget .hsSlot.empty, #hsStore .hsTarget.hsFloor { border-color:var(--ed-acc); cursor:pointer; }
#hsStore .hsTarget .hsColH { color:var(--ed-acc); cursor:pointer; }
#hsStore .hsCard { flex:1; min-width:0; display:flex; flex-wrap:wrap; align-items:center; gap:9px; padding:6px 8px; background:var(--ed-btn-bg);
  border:1px solid var(--ed-btn-bd); border-radius:8px; cursor:grab; user-select:none; touch-action:manipulation; }
#hsStore .hsCard.sel { border-color:var(--ed-acc); background:var(--ed-acc-soft); }
#hsStore .hsCard.stand { border-color:var(--ed-acc); }
#hsStore .hsCard.hsDragging { opacity:.45; border-style:dashed; border-color:var(--ed-acc); }
#hsStore .hsThumb { flex:0 0 auto; width:56px; height:38px; border-radius:5px; background:var(--ed-track);
  border:1px solid var(--ed-hair); display:block; object-fit:cover; }
#hsStore img.hsThumb { width:76px; object-fit:contain; background:#14110f; }   /* G3800: the 2:1 side profile, whole */
#hsStore .hsTxt { flex:1 1 110px; min-width:0; display:flex; flex-direction:column; gap:2px; }
#hsStore .hsName { font:600 12px/1.2 'IBM Plex Sans'; color:var(--ed-ink); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
#hsStore .hsMeta { font:400 10.5px/1.3 'IBM Plex Sans'; color:var(--ed-dim); }
#hsStore .hsTag { font:500 9.5px/1.3 'IBM Plex Sans'; letter-spacing:.04em; color:var(--ed-acc); border:1px solid var(--ed-acc);
  border-radius:6px; padding:0 5px; margin-left:4px; }
/* (a narrow column: the buttons wrap under the name instead of covering it - g4s 28 Oct, the OUTSIDE card) */
#hsStore .hsBtns { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:4px; flex:0 1 auto; margin-left:auto; }
#hsStore .dfPill, #hsStore .hsPill { font:500 10px/1 'IBM Plex Sans'; letter-spacing:.08em; color:var(--ed-ink);
  background:var(--ed-btn-bg); border:1px solid var(--ed-btn-bd); border-radius:999px; padding:6px 10px; cursor:pointer; }
#hsStore .hsPill:hover, #hsStore .dfPill:hover { border-color:rgba(255,255,255,.3); }
#hsStore .hsPill.go { background:var(--ed-acc); color:var(--ed-acc-ink); border-color:var(--ed-acc); }
#hsStore .hsPill[disabled] { opacity:.4; cursor:default; }
#hsStore .hsLong { display:flex; flex-direction:column; gap:6px; }
#hsStore .hsEmpty { color:var(--ed-faint); font:400 10.5px/1.4 'IBM Plex Sans'; padding:6px 2px; }
#hsStore .hsAsk { position:absolute; inset:0; background:rgba(12,11,10,.72); display:flex; align-items:center; justify-content:center; border-radius:10px; }
#hsStore .hsAsk[hidden] { display:none; }
#hsStore .hsAskBox { width:min(380px, 90%); background:var(--ed-panel); border:1px solid var(--ed-border); border-radius:10px; padding:16px; }
#hsStore .hsAskBox p { margin:0 0 6px; font:400 12px/1.45 'IBM Plex Sans'; color:var(--ed-dim); }
#hsStore .hsAskBox p b { color:var(--ed-ink); font-weight:600; }
#hsStore .hsAskBtns { display:flex; justify-content:flex-end; gap:6px; margin-top:12px; }
#hsStore .hsRoutes { margin-top:12px; background:var(--ed-board); border:1px solid var(--ed-hair); border-radius:8px; padding:8px;
  display:flex; flex-direction:column; gap:6px; }
#hsStore .hsRtCard { cursor:default; }
#hsStore .hsAskBox label { display:flex; flex-direction:column; gap:4px; margin:8px 0 0; font:500 10px/1.2 'IBM Plex Sans';
  letter-spacing:.08em; text-transform:uppercase; color:var(--ed-dim); }
#hsStore .hsAskBox select { font:400 12px/1.3 'IBM Plex Sans'; color:var(--ed-ink); background:var(--ed-btn-bg);
  border:1px solid var(--ed-btn-bd); border-radius:6px; padding:6px 8px; min-height:32px; }
@media (max-width: 760px), (pointer: coarse) {
  #hsStore .hsBox { width:100vw; max-height:100vh; max-height:100dvh; height:100%; border-radius:0; padding:14px 12px; }
  #hsStore .hsCols { grid-template-columns:1fr; }
  #hsStore .hsSlot { min-height:56px; }
  #hsStore .hsCard { min-height:52px; }
  #hsStore .hsPill, #hsStore .dfPill { min-height:48px; min-width:48px; padding:0 14px; }
  #hsStore .hsColH { min-height:48px; align-items:center; }
  #hsStore .hsAskBox select { min-height:48px; }
}`;
  function style() {
    if (document.getElementById('hsStoreCss')) return;
    const s = mk('style'); s.id = 'hsStoreCss'; s.textContent = CSS; document.head.appendChild(s);
  }
  // the card's picture: the side profile when one is drawn (G3800 PLANE_THUMB, via app.js storeCard), else a
  // plan-view glyph drawn by gear (a float pair, skis, a wheel track)
  function thumb(c) {
    if (c.thumb && (c.thumb.tagName === 'IMG' || c.thumb.tagName === 'CANVAS')) { c.thumb.className = 'hsThumb'; return c.thumb; }
    if (typeof c.thumb === 'string') { const im = mk('img', 'hsThumb'); im.alt = ''; im.src = c.thumb; return im; }
    const cv = mk('canvas', 'hsThumb'); cv.width = 112; cv.height = 76;
    try {
      const g = cv.getContext('2d');
      if (g) {
        const st = getComputedStyle(ST.el || document.body), ink = (st.getPropertyValue('--ed-dim') || '#c0b8ac').trim();
        g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 4; g.lineCap = 'round';
        g.beginPath(); g.moveTo(12, 30); g.lineTo(100, 30); g.stroke();            // the wing
        g.beginPath(); g.moveTo(56, 14); g.lineTo(56, 66); g.stroke();             // the fuselage
        g.beginPath(); g.moveTo(42, 64); g.lineTo(70, 64); g.stroke();             // the tail
        if (c.gear === 'floats' || c.gear === 'amphibian') { g.lineWidth = 3; g.strokeRect(36, 18, 8, 34); g.strokeRect(68, 18, 8, 34); }
        else if (c.gear === 'skis') { g.lineWidth = 3; g.beginPath(); g.moveTo(40, 22); g.lineTo(40, 44); g.moveTo(72, 22); g.lineTo(72, 44); g.stroke(); }
        else { g.beginPath(); g.arc(42, 34, 4, 0, 7); g.arc(70, 34, 4, 0, 7); g.fill(); }
      }
    } catch (e) {}
    return cv;
  }
  function card(name, kind) {
    const A = API(); if (!A) return mk('div');
    const c = A.card(name) || { name, gear: 'wheels', seats: 0 };
    const el = mk('div', 'hsCard' + (ST.sel === name ? ' sel' : '') + (c.onStand ? ' stand' : ''));
    el.dataset.name = name; el.dataset.kind = kind;
    el.setAttribute('draggable', 'true');
    el.setAttribute('role', 'button'); el.tabIndex = 0;
    el.title = name + ' - drag it to another column (or onto the floor to work on it); or tap it, then a column';
    el.appendChild(thumb(c));
    const t = mk('div', 'hsTxt');
    const nm = mk('div', 'hsName', name);
    if (c.onStand) nm.appendChild(mk('span', 'hsTag', 'on the stand'));
    t.appendChild(nm);
    const bits = [c.gear || 'wheels', (c.seats || 0) + (c.seats === 1 ? ' seat' : ' seats')];
    if (c.wear >= 0.05) bits.push('weathered ' + Math.round(c.wear * 100) + ' %');
    t.appendChild(mk('div', 'hsMeta', bits.join(' · ')));
    el.appendChild(t);
    const b = mk('div', 'hsBtns');
    if (kind !== 'floor') {
      const wo = mk('button', 'hsPill hsWork', 'work on'); wo.type = 'button';
      wo.title = 'Onto the stand (the floor): the aeroplane there takes its place';
      wo.addEventListener('click', ev => { ev.stopPropagation(); move(name, { kind: 'floor' }); });
      b.appendChild(wo);
    }
      // G2744 SEND TO: a plain select of the other hangars you hold (the garage's own select look); free and instant
      const T = A.sendTargets ? A.sendTargets(name) : [];
      if (T.length) {
        const se = mk('select', 'hsSend'); se.setAttribute('aria-label', 'send ' + name + ' to');
        const o0 = mk('option', null, 'send to…'); o0.value = ''; se.appendChild(o0);
        for (const t of T) { const o = mk('option', null, t.words || ((t.main ? 'the main hangar' : 'the hangar') + ' at ' + t.base)); o.value = t.id; se.appendChild(o); }   // (WS-232: t.words, the hangar's name)
        se.addEventListener('click', ev => ev.stopPropagation());
        se.addEventListener('change', () => { if (!se.value) return; const r = A.sendTo(name, se.value);
          if (!r.ok) { se.value = ''; b.appendChild(mk('small', 'hsWhy', r.why)); } });
        b.appendChild(se);
      }
    // G3260 (ROUTES): assign it to a route (the career's door; the terms asked first)
    if (A.routeTargets) {
      const ra = mk('button', 'hsPill hsRoute', 'route…'); ra.type = 'button';
      ra.setAttribute('aria-label', 'assign ' + name + ' to a route');
      ra.addEventListener('click', ev => { ev.stopPropagation(); routeAsk(name); });
      b.appendChild(ra);
    }
    if (kind !== 'long') {
      const fl = mk('button', 'hsPill go hsFly', 'fly'); fl.type = 'button';
      const can = A.canFly ? A.canFly() : true;
      fl.disabled = !can;
      fl.title = can ? 'Fly it from where it stands' : 'the garage on its own has no world to fly in';
      fl.addEventListener('click', ev => { ev.stopPropagation(); ask(name); });
      b.appendChild(fl);
    }
    el.appendChild(b);
    el.addEventListener('click', () => { ST.sel = ST.sel === name ? null : name; ST.msg = ST.sel ? 'now tap a column or a slot for ' + name : ''; render(); });
    el.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); el.click(); } });
    // G2702: the card being dragged stays marked in its slot (the browser's drag image is the OS's; the panel shows the move)
    el.addEventListener('dragstart', ev => {
      ST.drag = name; el.classList.add('hsDragging');
      try { ev.dataTransfer.setData('text/plain', name); ev.dataTransfer.effectAllowed = 'move'; } catch (e) {}
    });
    el.addEventListener('dragend', () => { ST.drag = null; el.classList.remove('hsDragging'); clearDrop(); });
    return el;
  }
  function clearDrop() { if (ST.el) for (const d of ST.el.querySelectorAll('.hsDrop')) d.classList.remove('hsDrop'); }
  // a drop target: { kind, slot? } - drag over / drop, and the tap after a selection
  function target(el, to) {
    el.dataset.to = JSON.stringify(to);
    // (G2702: the innermost target lights - a slot's dragover no longer bubbles to its column, which took the light)
    el.addEventListener('dragover', ev => { ev.preventDefault(); ev.stopPropagation(); try { ev.dataTransfer.dropEffect = 'move'; } catch (e) {} clearDrop(); el.classList.add('hsDrop'); });
    el.addEventListener('dragleave', () => el.classList.remove('hsDrop'));
    el.addEventListener('drop', ev => {
      ev.preventDefault(); ev.stopPropagation(); clearDrop();
      let n = ST.drag; try { n = ev.dataTransfer.getData('text/plain') || n; } catch (e) {}
      ST.drag = null;
      if (n) move(n, to);
    });
    el.addEventListener('click', ev => {
      if (!ST.sel) return;
      if (ev.target.closest && ev.target.closest('.hsCard') && ev.target.closest('.hsCard').dataset.name === ST.sel) return;
      ev.stopPropagation();
      const n = ST.sel; ST.sel = null;
      move(n, to);
    });
  }
  function move(name, to) {
    const A = API(); if (!A) return null;
    // "Work on" over an unsaved build on the stand replaces it: asked first (garage.js's own honesty)
    if (to.kind === 'floor' && A.onStand && !A.onStand() && typeof confirm === 'function' && W.GARAGE_SPEC && W.GARAGE_SPEC.name && !W.GARAGE_SPEC.name()
        && !confirm('The build on the stand has not been saved, and loading “' + name + '” replaces it. Work on it anyway?')) return null;
    // WS-255 (9 Dec): a "work on" loads in the next frames (LOAD-WAIT) - the panel hears its end: a refusal then is said,
    // a landing just redrawn (the floor has followed); only while this move is still the panel's last
    const r = A.move(name, to, r2 => {
      if (!ST.last || ST.last.name !== name || ST.last.to !== to) return;
      if (!r2 || !r2.ok) ST.msg = (r2 && r2.why) || 'that move was refused';
      render();
    });
    ST.sel = null;
    if (!r || !r.ok) ST.msg = (r && r.why) || 'that move was refused';
    else if (r.why === 'already there') ST.msg = name + ' is there already';
    else {
      const where = r.where ? WORDS[r.where.kind] + (r.where.slot != null ? ' ' + (r.where.slot + 1) : '') : to.kind;
      ST.msg = '✓ ' + name + ' ' + where + (r.swapped ? ' · ' + r.swapped.name + ' ' + WORDS[r.swapped.where.kind] + (r.swapped.where.slot != null ? ' ' + (r.swapped.where.slot + 1) : '') : '');
    }
    ST.last = { name, to, r };
    render();
    return r;
  }
  // THE FLY CONFIRMATION (the garage's look): where it starts, said plainly; Fly rolls it out through the garage's own path
  function ask(name) {
    const A = API(); if (!A) return;
    const S = A.flyStart ? A.flyStart(name) : null;
    if (!S || !S.ok) { ST.msg = (S && S.why) || 'it cannot fly from there'; render(); return; }
    ST.confirm = { name, start: S.start, kind: S.kind }; ST.msg = '';
    render();
  }
  function fly() {
    const A = API(), c = ST.confirm; if (!A || !c) return;
    ST.confirm = null;
    const r = A.fly(c.name);
    if (!r || !r.ok) { ST.msg = (r && r.why) || 'it could not roll out'; render(); return; }
    close();
  }
  // ---- G3260 (ROUTES) -------------------------------------------------------------------------------------------------
  // the confirmation in the garage's look: the destination and the pilot picked, the terms in words, then Sign
  function routeAsk(name) {
    const A = API(); if (!A || !A.routeTargets) return;
    const T = A.routeTargets(name);
    if (!T.ok || !T.ends.length) { ST.msg = T.why || ('no aerodrome ' + name + ' can fly a route to from here'); render(); return; }
    ST.rt = { name, T, b: T.ends[0].id, pilot: T.pilots[0].id }; ST.confirm = null; ST.msg = '';
    render();
  }
  function routeSign() {
    const A = API(), R = ST.rt; if (!A || !R) return;
    const r = A.routeSign(R.name, R.b, R.pilot);
    ST.rt = null;
    ST.msg = r && r.ok ? '✓ ' + R.name + ' is on its route: the down payment is in the wallet' : ((r && r.why) || 'the route was not signed');
    render();
  }
  function routeEnd(name) {
    const A = API(); if (!A || !A.routeEnd) return;
    const r = A.routeEnd(name);
    ST.msg = r && r.ok ? '✓ ' + name + ' is back ' + (r.where ? WORDS[r.where.kind] || r.where.kind : '') + ' (the route ended, free)' : ((r && r.why) || 'the route did not end');
    render();
  }
  // a card on a route: where it flies, who flies it, what it earns; End route (not movable, no Fly, until it ends)
  function routeCard(name) {
    const A = API(), c = (A && A.card(name)) || { name, gear: 'wheels', seats: 0 }, R = A && A.routeOf ? A.routeOf(name) : null;
    const el = mk('div', 'hsCard hsRtCard'); el.dataset.name = name; el.dataset.kind = 'route';
    el.appendChild(thumb(c));
    const t = mk('div', 'hsTxt'), nm = mk('div', 'hsName', name);
    nm.appendChild(mk('span', 'hsTag', 'on route ' + (R ? R.words : '')));
    t.appendChild(nm);
    t.appendChild(mk('div', 'hsMeta', R ? R.pilot + ' flies it · ' + R.trips + ' round trip' + (R.trips === 1 ? '' : 's') + ' paid · ' + Math.round(R.pay) + ' a round trip' : 'on a route'));
    el.appendChild(t);
    const b = mk('div', 'hsBtns'), e = mk('button', 'hsPill hsEndRoute', 'end route'); e.type = 'button';
    e.setAttribute('aria-label', 'end the route of ' + name + ': it comes back free, no penalty');
    e.addEventListener('click', ev => { ev.stopPropagation(); routeEnd(name); });
    b.appendChild(e); el.appendChild(b);
    return el;
  }
  function routeAskBox() {
    const A = API(), R = ST.rt, b = mk('div', 'hsAskBox');
    const p1 = mk('p'); p1.appendChild(document.createTextNode('Assign ')); p1.appendChild(mk('b', null, R.name)); p1.appendChild(document.createTextNode(' to a route from ' + (R.T.aName || R.T.a) + '?'));
    b.appendChild(p1);
    const pick = (label, cls, opts, val, on) => {
      const l = mk('label', null, label), se = mk('select', cls);
      for (const o of opts) { const op = mk('option', null, o[1]); op.value = o[0]; se.appendChild(op); }
      se.value = val; se.addEventListener('change', () => on(se.value)); l.appendChild(se); b.appendChild(l);
    };
    pick('to', 'hsRtTo', R.T.ends.map(e => [e.id, e.name + ' · ' + e.km.toFixed(1) + ' km']), R.b, v => { R.b = v; render(); });
    pick('flown by', 'hsRtPilot', R.T.pilots.map(p => [p.id, p.name]), R.pilot, v => { R.pilot = v; render(); });
    const Q = A.routeAsk(R.name, R.b, R.pilot);
    b.appendChild(mk('p', 'hsRtTerms', Q.ok ? Q.words + '. The plane and the pilot stay on it until you end it (free, no penalty).' : Q.why));
    const bt = mk('div', 'hsAskBtns');
    const no = mk('button', 'hsPill hsNo', 'cancel'); no.type = 'button'; no.addEventListener('click', () => { ST.rt = null; render(); });
    const go = mk('button', 'hsPill go hsRtSign', 'sign'); go.type = 'button'; go.disabled = !Q.ok; go.addEventListener('click', routeSign);
    bt.appendChild(no); bt.appendChild(go); b.appendChild(bt);
    return b;
  }
  const money = v => Math.round(+v || 0).toLocaleString('en-GB').replace(/,/g, ' ');
  const daysLeft = s => (s >= 86400 ? Math.ceil(s / 86400) + (s > 86400 ? ' days' : ' day') : Math.max(1, Math.ceil(s / 3600)) + ' h');
  function restoreStrip(RS) {
    const A = API(), r = mk('div', 'hsRestore');
    const st = mk('span'); st.appendChild(document.createTextNode('This building: ')); st.appendChild(mk('b', null, RS.word)); st.appendChild(document.createTextNode(' · stage ' + RS.stage + ' of ' + RS.max));
    r.appendChild(st);
    if (RS.works) { r.appendChild(mk('span', 'hsRsWorks', 'Works under way: ' + RS.works.word + ', ready in ' + daysLeft(RS.works.left))); return r; }
    if (!RS.next) { r.appendChild(mk('span', 'hsRsWhat', 'Fully restored.')); return r; }
    const cost = RS.sandbox ? 'free and instant in the sandbox' : money(RS.next.price) + ' · ' + RS.next.days + (RS.next.days === 1 ? ' day' : ' days');
    if (ST.rsAsk) {
      r.appendChild(mk('span', 'hsRsWhat', 'Restore to "' + RS.next.word + '": ' + RS.next.what + ' (' + cost + ')?'));
      const no = mk('button', 'dfPill', 'Cancel'); no.type = 'button'; no.addEventListener('click', () => { ST.rsAsk = false; render(); });
      const yes = mk('button', 'dfPill on', 'Start the works'); yes.type = 'button';
      yes.addEventListener('click', () => { ST.rsAsk = false; const q = A.restoreStart(); ST.msg = q.ok ? '✓ the works started' + (q.cost ? ': ' + money(q.cost) : '') : q.why; render(); });
      r.appendChild(no); r.appendChild(yes);
      return r;
    }
    r.appendChild(mk('span', 'hsRsWhat', 'Next: ' + RS.next.word + ' · ' + cost));
    const go = mk('button', 'dfPill', 'Restore'); go.type = 'button';
    go.disabled = !!RS.why; if (RS.why) go.title = RS.why;
    go.addEventListener('click', () => { if (go.disabled) return; ST.rsAsk = true; render(); });
    r.appendChild(go);
    return r;
  }
  function render() {
    const A = API(), el = ST.el;
    if (!el || el.hidden) return;
    ST.renders++;
    const box = el.querySelector('.hsBox');
    box.innerHTML = '';
    const V = A && A.view ? A.view() : null;
    const head = mk('div', 'hsH');
    // WS-232 (the user 6 Dec): the hangar's words ('the medium hangar at Jolene AFB 13/31'), not its ids ('HOME.2 at HOME')
    head.appendChild(mk('span', null, 'STORAGE' + (V ? ' · ' + (V.words || V.hangar) : '')));
    const x = mk('button', 'dfPill hsClose', 'close'); x.type = 'button'; x.addEventListener('click', close);
    head.appendChild(x);
    box.appendChild(head);
    box.appendChild(mk('div', 'hsSub', 'Drag a card to another column, or onto the floor to work on it · on a phone: tap a card, then a column. Free and instant.'));
    const msg = mk('div', 'hsMsg' + (/^✓/.test(ST.msg) ? ' ok' : ''), ST.msg || '');
    msg.setAttribute('role', 'status');
    box.appendChild(msg);
    // RESTORE (13 Nov): the old hangar's restoration, one step at a time (this building; none = nothing to restore here)
    let RS = null; try { RS = A && A.restore ? A.restore() : null; } catch (e) { RS = null; }
    if (RS) box.appendChild(restoreStrip(RS));
    if (!V) { box.appendChild(mk('div', 'hsEmpty', 'no hangar here')); return; }
    const tgt = ST.sel ? ' hsTarget' : '';
    // THE FLOOR
    const fl = mk('div', 'hsFloor' + tgt);
    const fh = mk('div', 'hsColH'); fh.appendChild(mk('span', null, 'the floor · the stand')); fl.appendChild(fh);
    if (V.floor) { const s = mk('div', 'hsSlot'); s.appendChild(card(V.floor, 'floor')); s.style.flex = '1'; fl.appendChild(s); }
    else fl.appendChild(mk('div', 'hsEmpty', 'drop a card here to work on it'));
    target(fl, { kind: 'floor' });
    box.appendChild(fl);
    const cols = mk('div', 'hsCols');
    const col = (key, title, n, N, slots, kind) => {
      const c = mk('div', 'hsCol' + tgt); c.dataset.col = key;
      const h = mk('div', 'hsColH'); h.appendChild(mk('span', null, title)); if (N != null) h.appendChild(mk('b', null, n + '/' + N)); else h.appendChild(mk('b', null, String(n)));
      c.appendChild(h);
      target(c, { kind });
      if (slots) {
        if (!slots.length) c.appendChild(mk('div', 'hsEmpty', kind === 'inside' ? 'this building has no inside slot' : 'no tie-down spot here'));
        slots.forEach((nm, i) => {
          const s = mk('div', 'hsSlot' + (nm ? '' : ' empty')); s.dataset.slot = String(i);
          if (nm) s.appendChild(card(nm, kind)); else s.textContent = (kind === 'inside' ? 'inside ' : 'apron ') + (i + 1);
          target(s, { kind, slot: i });
          c.appendChild(s);
        });
      }
      return c;
    };
    const nIn = V.inside.slots.filter(Boolean).length, nOut = V.outside.slots.filter(Boolean).length;
    cols.appendChild(col('inside', 'inside', nIn, V.inside.N, V.inside.slots, 'inside'));
    cols.appendChild(col('outside', 'outside', nOut, V.outside.M, V.outside.slots, 'outside'));
    const lc = col('long', 'long-term', V.long.length, null, null, 'long');
    const ll = mk('div', 'hsLong');
    if (!V.long.length) ll.appendChild(mk('div', 'hsEmpty', 'nothing kept long-term · kept here, never drawn'));
    for (const nm of V.long) { const s = mk('div', 'hsSlot'); s.appendChild(card(nm, 'long')); ll.appendChild(s); }
    lc.appendChild(ll);
    cols.appendChild(lc);
    box.appendChild(cols);
    if (V.others && V.others.length) box.appendChild(mk('div', 'hsSub', 'in another building here: ' + V.others.join(', ')));
    // G3260 (ROUTES): the planes on a route with an end here
    if (V.routes && V.routes.length) {
      const rc = mk('div', 'hsRoutes'), h = mk('div', 'hsColH');
      h.appendChild(mk('span', null, 'on a route')); h.appendChild(mk('b', null, String(V.routes.length))); rc.appendChild(h);
      for (const nm of V.routes) { const s = mk('div', 'hsSlot'); s.appendChild(routeCard(nm)); rc.appendChild(s); }
      box.appendChild(rc);
    }
    // the confirmation
    const ak = mk('div', 'hsAsk'); ak.hidden = !ST.confirm && !ST.rt;
    if (ST.rt && !ST.confirm) ak.appendChild(routeAskBox());
    if (ST.confirm) {
      const c = ST.confirm, b = mk('div', 'hsAskBox');
      const p1 = mk('p'); p1.appendChild(document.createTextNode('Fly ')); p1.appendChild(mk('b', null, c.name)); p1.appendChild(document.createTextNode(' from ' + WORDS[c.kind] + '?'));
      b.appendChild(p1);
      b.appendChild(mk('p', null, 'It ' + (WORDS.start[c.start] || 'rolls out') + '.'));
      const bt = mk('div', 'hsAskBtns');
      const no = mk('button', 'hsPill hsNo', 'cancel'); no.type = 'button'; no.addEventListener('click', () => { ST.confirm = null; render(); });
      const go = mk('button', 'hsPill go hsGo', 'fly'); go.type = 'button'; go.addEventListener('click', fly);
      bt.appendChild(no); bt.appendChild(go); b.appendChild(bt); ak.appendChild(b);
    }
    box.appendChild(ak);
  }
  function build() {
    if (ST.el) return ST.el;
    style();
    const el = ST.el = mk('div'); el.id = 'hsStore'; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'storage');
    el.appendChild(mk('div', 'hsBox'));
    el.addEventListener('click', ev => { if (ev.target === el) close(); });
    el.addEventListener('keydown', ev => { if (ev.key === 'Escape') { if (ST.confirm || ST.rt) { ST.confirm = null; ST.rt = null; render(); } else close(); } });
    document.body.appendChild(el);
    return el;
  }
  function open() {
    build(); ST.el.hidden = false; ST.sel = null; ST.msg = ''; ST.confirm = null; ST.rt = null; render();
    try { const sh = document.getElementById('edShelf'); if (sh) sh.hidden = true; } catch (e) {}
    return ST.el;
  }
  function close() { if (ST.el) ST.el.hidden = true; ST.sel = null; ST.confirm = null; ST.rt = null; }
  function wire() {
    if (STORAGE_PARKED) return;   // (WS-551: no button binds while parked)
    const b = document.getElementById('gStore');
    if (b && !b.dataset.hsWired) { b.dataset.hsWired = '1'; b.addEventListener('click', open); }
    if (W.FLYDIY_STORE) W.FLYDIY_STORE.onChange = () => render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
  // G3800: a card's side profile drawn (or the bake's index landed) while the shelves are open: draw them again
  W.addEventListener('plane-thumb', () => { if (ST.el && !ST.el.hidden) render(); });
  // app.js may publish FLYDIY_STORE after this file ran: the redraw hook is set again on open
  const open0 = open;
  // (WS-551 PARKED: STORAGE_PARKED at the top of this file)
  W.STORAGE_UI = { open: () => { if (STORAGE_PARKED) return null; wire(); return open0(); }, close, render, move, ask, fly, routeAsk, routeSign, routeEnd, state: ST, parked: STORAGE_PARKED };
})();
