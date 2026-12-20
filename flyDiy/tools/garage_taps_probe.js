(async () => {
  // WS-239 (A0 / the user: "the button issue is the case for all garage UI"): every kind of garage control, tapped as a
  // touch at its centre (pointer + mouse + click on what is really under the finger), each one asserted to ACT, with every
  // page error a handler throws, and a hit-test sweep of every visible control (a layer over the panel eats the tap)
  const W = ms => new Promise(r => setTimeout(r, ms)), out = { errs: [], fails: [], acts: {} };
  addEventListener('error', e => out.errs.push(String(e.message).slice(0, 220) + ' @' + String(e.filename || '').split('/').pop() + ':' + e.lineno));
  addEventListener('unhandledrejection', e => out.errs.push('rejection ' + String(e.reason && e.reason.stack || e.reason).slice(0, 300)));
  const C = window.CAGE_UI, $ = id => document.getElementById(id);
  const vis = el => !!el && el.offsetParent !== null && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0;
  const desc = t => !t ? 'null' : (t.tagName + (t.id ? '#' + t.id : '') + (typeof t.className === 'string' && t.className ? '.' + t.className.trim().split(/\s+/).join('.') : '')).slice(0, 90);
  const hit = el => { const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const t = document.elementFromPoint(x, y); return { x, y, t, ok: !!t && (t === el || el.contains(t)) }; };
  const tap = async (el, wait) => {
    const h = hit(el), t = h.ok ? h.t : el, n0 = out.errs.length;
    const o = { bubbles: true, cancelable: true, composed: true, clientX: h.x, clientY: h.y, pointerType: 'touch', isPrimary: true, pointerId: 7, button: 0, buttons: 1 };
    t.dispatchEvent(new PointerEvent('pointerdown', o)); t.dispatchEvent(new MouseEvent('mousedown', o));
    t.dispatchEvent(new PointerEvent('pointerup', Object.assign({}, o, { buttons: 0 }))); t.dispatchEvent(new MouseEvent('mouseup', Object.assign({}, o, { buttons: 0 })));
    t.dispatchEvent(new MouseEvent('click', Object.assign({}, o, { buttons: 0 })));
    await W(wait || 700);
    return { covered: h.ok ? null : desc(h.t), errs: out.errs.slice(n0) };
  };
  const check = (name, ok, why) => { out.acts[name] = ok ? 'ok' : 'FAIL ' + (why || ''); if (!ok) out.fails.push(name + ': ' + (why || '')); };
  const wcls = () => { const w = $('edWrap'); return !w ? 'no edWrap' : w.classList.contains('fin') ? 'fin' : w.classList.contains('wea') ? 'wea' : 'shape'; };

  // 1. THE HIT-TEST SWEEP: every visible control in the garage's UI is what is under its own centre
  const SEL = '#edWrap button, #edWrap input, #edWrap select, #edWrap .edN, #edQuick button, #edRail button, #edFly button, #edFly input, #edFly select';
  // (only what is on the screen: a row scrolled out of its panel has nothing under its centre, and that is no layer)
  const onScreen = el => { const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return false;
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const cs = getComputedStyle(p); if (/(auto|scroll|hidden)/.test(cs.overflow + cs.overflowY)) { const q = p.getBoundingClientRect(); if (y < q.top || y > q.bottom || x < q.left || x > q.right) return false; } }
    return true; };
  const all = [...new Set(document.querySelectorAll(SEL))].filter(el => vis(el) && onScreen(el));
  const cov = all.map(el => [el, hit(el)]).filter(([el, h]) => !h.ok);
  out.sweep = { controls: all.length, covered: cov.length, first: cov.slice(0, 12).map(([el, h]) => desc(el) + ' under ' + desc(h.t)) };

  // 2. THE TABS
  for (const [id, want] of [['edTabFinish', 'fin'], ['edTabWear', 'wea'], ['edTabShape', 'shape']]) {
    const b = $(id); if (!vis(b)) { out.acts[id] = 'hidden'; continue; }
    const r = await tap(b, 1500); check(id, wcls() === want, 'view ' + wcls() + (r.covered ? ', covered by ' + r.covered : '') + (r.errs.length ? ', ' + r.errs[0] : ''));
  }

  // 3. THE TREE: a part picked by a tap names itself
  { const nodes = [...document.querySelectorAll('#edTree .edN')].filter(vis), nm = () => ($('edPartName') || {}).textContent || '';
    out.treeNodes = nodes.length;
    for (const d of nodes.slice(1, 4)) { const a = nm(), r = await tap(d, 1000); const b = nm();
      check('tree ' + (d.textContent || '').trim().slice(0, 24), b !== a || d.classList.contains('on') || d.classList.contains('sel'), 'part name stayed "' + a + '"' + (r.covered ? ', covered by ' + r.covered : '') + (r.errs.length ? ', ' + r.errs[0] : '')); }
    if (nodes[0]) await tap(nodes[0], 1000);
  }

  // 4. THE ROWS: a slider, a select and a check of the open part move their key
  const metaOf = row => (C && C.ROWMETA || []).find(m => m.row === row);
  { const rows = [...document.querySelectorAll('#edRows .r')].filter(vis);
    out.rows = rows.length;
    const rng = rows.map(r => [r, r.querySelector('input[type=range]')]).find(([r, i]) => i && vis(i) && metaOf(r));
    if (rng) { const [r, i] = rng, m = metaOf(r), k = m.k, a = C.P[k];
      const v = +i.value < (+i.min + +i.max) / 2 ? +i.max - (+i.max - +i.min) / 4 : +i.min + (+i.max - +i.min) / 4;
      const n0 = out.errs.length; i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); await W(1500);
      check('slider ' + k, C.P[k] !== a, 'P.' + k + ' stayed ' + a + (out.errs.length > n0 ? ', ' + out.errs[n0] : ''));
      // THE BAR'S UNDO / REDO take it back and forth
      const u = document.querySelector('#edQuick [data-q="undo"]'), re = document.querySelector('#edQuick [data-q="redo"]'), b1 = C.P[k];
      if (u) { const ru = await tap(u, 1500); check('undo', C.P[k] !== b1, 'P.' + k + ' stayed ' + b1 + (ru.covered ? ', covered by ' + ru.covered : '') + (ru.errs.length ? ', ' + ru.errs[0] : '')); }
      if (re) { const b2 = C.P[k], rr = await tap(re, 1500); check('redo', C.P[k] !== b2, 'P.' + k + ' stayed ' + b2 + (rr.errs.length ? ', ' + rr.errs[0] : '')); }
    } else out.fails.push('no visible slider row to try');
    const sel = rows.map(r => [r, r.querySelector('select')]).find(([r, s]) => s && vis(s) && s.options.length > 1 && metaOf(r));
    if (sel) { const [r, s] = sel, k = metaOf(r).k, a = C.P[k], n0 = out.errs.length;
      s.selectedIndex = (s.selectedIndex + 1) % s.options.length; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); await W(1500);
      check('select ' + k, C.P[k] !== a, 'P.' + k + ' stayed ' + a + (out.errs.length > n0 ? ', ' + out.errs[n0] : ''));
      s.selectedIndex = (s.selectedIndex + s.options.length - 1) % s.options.length; s.dispatchEvent(new Event('change', { bubbles: true })); await W(1000); }
    else out.acts.select = 'none here';
    const chk = rows.map(r => [r, r.querySelector('input[type=checkbox]')]).find(([r, c]) => c && vis(c) && metaOf(r) && !c.disabled);
    if (chk) { const [r, c] = chk, k = metaOf(r).k, a = C.P[k], rr = await tap(c, 1500);
      check('check ' + k, C.P[k] !== a, 'P.' + k + ' stayed ' + a + (rr.covered ? ', covered by ' + rr.covered : '') + (rr.errs.length ? ', ' + rr.errs[0] : ''));
      await tap(c, 1000); }
    else out.acts.check = 'none here';
  }

  // 5. THE TOP BAR: every button changes something (its own repaint, a card, the scene); sound opens and shuts its card
  { const btns = [...document.querySelectorAll('#edQuick [data-q]')].filter(vis); out.bar = btns.map(b => b.dataset.q);
    for (const b of btns) { const q = b.dataset.q; if (q === 'undo' || q === 'redo') continue;
      let n = 0; const mo = new MutationObserver(l => { n += l.length; }); mo.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
      const r = await tap(b, 1200); mo.disconnect();
      check('bar ' + q, n > 0 && !r.errs.length, n + ' changes' + (r.covered ? ', covered by ' + r.covered : '') + (r.errs.length ? ', ' + r.errs[0] : ''));
      if (q === 'sound') { check('sound card opens', !!(window.BOOMBOX && BOOMBOX.isOpen), 'isOpen ' + (window.BOOMBOX && BOOMBOX.isOpen)); await tap(b, 900); check('sound card shuts', !(window.BOOMBOX && BOOMBOX.isOpen), 'still open'); continue; }
      const r2 = await tap(b, 900);   // (a toggle: back; a card: shut)
      if (r2.errs.length) out.fails.push('bar ' + q + ' second tap: ' + r2.errs[0]);
      if (window.EDITOR_QUICK_POP) EDITOR_QUICK_POP(null);
    }
  }

  // 6. THE RAIL: each button opens its flyout with its own rows; a second tap shuts it
  { const fly = $('edFly'), rb = [...document.querySelectorAll('#edRail [data-f]')]; out.rail = rb.map(b => b.dataset.f + (vis(b) ? '' : ' (closed: click)'));
    // (the rail is closed until the editor's menu opens it: a closed rail's button is clicked straight - its handler, its flyout)
    const press = async (b, w) => { if (vis(b)) return tap(b, w); const n0 = out.errs.length; b.click(); await W(w); return { covered: null, errs: out.errs.slice(n0) }; };
    for (const b of rb) { const f = b.dataset.f, r = await press(b, 1000);
      // (graphics opens the full screen, not a flyout: WS-297 c99a4d442, 12 Dec, "retire narrow settings column" - it must come up, and its x shut it)
      if (f === 'graphics' && window.GFX && GFX.screen) {
        const up = GFX.screen.isOpen(), box = $('gfxScreen'), panel = box && box.querySelector('.gsPanel'), x = box && box.querySelector('.gsX');   // (the panel, not the screen: a fixed element has no offsetParent, vis() reads it hidden)
        check('rail graphics', up && vis(panel) && panel.textContent.trim().length > 0, 'no graphics screen' + (r.covered ? ', covered by ' + r.covered : '') + (r.errs.length ? ', ' + r.errs[0] : ''));
        const rx = x ? await tap(x, 600) : null;
        check('graphics screen shuts', !!rx && !rx.errs.length && !GFX.screen.isOpen(), rx ? 'still open' + (rx.covered ? ', covered by ' + rx.covered : '') + (rx.errs.length ? ', ' + rx.errs[0] : '') : 'no x');
        if (GFX.screen.isOpen() && GFX.screen.close) GFX.screen.close();
        continue;
      }
      // (open = the editor's own state, its rail button lit by openFly; the phone's closed rail shows its flyout in the sheet)
      const open = b.classList.contains('on') && (!vis(b) || (vis(fly) && fly.textContent.trim().length > 0));
      check('rail ' + f, open, (open ? '' : 'no flyout') + (r.covered ? ', covered by ' + r.covered : '') + (r.errs.length ? ', ' + r.errs[0] : ''));
      if (f === 'display') { const pill = [...fly.querySelectorAll('.edViews [data-v]')].find(x => x.dataset.v === 's' && vis(x));
        if (pill) { const rp = await tap(pill, 1000); check('display: side view pill', window.EDITOR_VIEWS && EDITOR_VIEWS.at() === 'side', 'at ' + (window.EDITOR_VIEWS && EDITOR_VIEWS.at()) + (rp.errs.length ? ', ' + rp.errs[0] : '')); } }
      await press(b, 800); }
  }
  out.pass = !out.fails.length && !out.errs.length && !out.sweep.covered;
  return out;
})()
