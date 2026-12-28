// ---------------------------------------------------------------------------
// GSEL - THE GAME'S OWN DROPDOWN LIST over a native <select> (the user 23 Dec, the car's destination menu: "under Firefox, the
// destination menu rendered horribly, in a default styling. We should make sure we are robust there and not falling back to
// default ugly styling"). A browser draws a <select>'s open list itself (Firefox: the system's, its <optgroup>s and colours its
// own); the box is ours already (.fsel, flight.css). So the select STAYS - the model every caller reads and writes (.value,
// 'change', its options and optgroups, disabled, title) and the box you see and tap - and only its OPEN LIST is replaced: a
// press on it (a mouse or a pen: on a touch screen the system's sheet is the right one) opens #gsel, the garage's list -
// groups as headers, a disabled option greyed with its title under it, the chosen one marked - and picking writes .value and
// fires 'change' as the browser would. Keyboard: Enter / Space / Alt+Down open it; Up / Down / Home / End / PageUp / PageDown
// move, a letter jumps, Enter picks, Escape or Tab shuts. Read fresh at each open: a refill (FLYDIY_DEST_REFILL) needs nothing.
// EVERY single-choice <select> of the page (A0 23 Dec, the user's 'robust everywhere': the flyouts' .fsel, the roll-out's pilot
// pickers, the editor's rows, the engine models, the reference planes, the dev panel) - one with data-native keeps the browser's.
// GSEL.attach(sel) once per select; GSEL.attachAll(root) every select under root; GSEL.close().
// ---------------------------------------------------------------------------
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const fine = () => { try { return !window.matchMedia || window.matchMedia('(pointer: fine)').matches; } catch (e) { return true; } };
  let cur = null;   // { sel, el, items, hi }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function close(focus) {
    if (!cur) return;
    const c = cur; cur = null;
    try { c.el.remove(); } catch (e) {}
    document.removeEventListener('pointerdown', outside, true);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('scroll', onScroll, true);
    if (focus) try { c.sel.focus({ preventScroll: true }); } catch (e) {}
  }
  function outside(e) { if (cur && !cur.el.contains(e.target) && e.target !== cur.sel) close(false); }
  function onResize() { close(false); }
  function onScroll(e) {   // (a panel scrolled under it: the list would float off its box - only if the box MOVED: a scroll that leaves it, or the list's own, keeps it)
    if (!cur || (e.target && e.target.nodeType === 1 && cur.el.contains(e.target))) return;
    const r = cur.sel.getBoundingClientRect(); if (Math.abs(r.top - cur.at[0]) > 1 || Math.abs(r.left - cur.at[1]) > 1) close(false);
  }

  function pick(i) {
    if (!cur) return;
    const it = cur.items[i]; if (!it || it.dis) return;
    const sel = cur.sel, was = sel.value;
    close(true);
    if (it.value !== was) { sel.value = it.value; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); }
  }
  function mark(i, scroll) {
    if (!cur) return;
    cur.hi = i;
    cur.el.querySelectorAll('.gsO').forEach(n => n.classList.toggle('hi', +n.dataset.i === i));
    if (scroll) { const n = cur.el.querySelector('.gsO[data-i="' + i + '"]'); if (n && n.scrollIntoView) n.scrollIntoView({ block: 'nearest' }); }
  }
  function step(d) {
    if (!cur) return;
    const N = cur.items.length; let i = cur.hi;
    for (let k = 0; k < N; k++) { i = Math.max(0, Math.min(N - 1, i + d)); if (!cur.items[i].dis) break; if (i === 0 || i === N - 1) break; }
    if (!cur.items[i].dis) mark(i, true);
  }

  function open(sel) {
    close(false);
    if (sel.disabled) return;
    // the options as they are now, under their groups
    const items = [], html = [];
    let gPrev = null;
    for (const o of sel.options) {
      const g = o.parentNode && o.parentNode.tagName === 'OPTGROUP' ? o.parentNode : null;
      if (g !== gPrev) { gPrev = g; if (g) html.push('<div class="gsG">' + esc(g.label) + '</div>'); }
      if (o.hidden) continue;
      const i = items.length, dis = o.disabled || !!(g && g.disabled);
      items.push({ value: o.value, dis, text: o.textContent });
      html.push('<div class="gsO' + (dis ? ' dis' : '') + (o.value === sel.value ? ' on' : '') + (g ? ' ing' : '') + '" role="option" data-i="' + i + '"' +
        (o.value === sel.value ? ' aria-selected="true"' : '') + (dis ? ' aria-disabled="true"' : '') + '>' + esc(o.textContent) +
        (dis && o.title ? '<small>' + esc(o.title) + '</small>' : '') + '</div>');
    }
    if (!items.length) return;
    const el = document.createElement('div');
    el.id = 'gsel'; el.setAttribute('role', 'listbox'); el.setAttribute('aria-label', sel.getAttribute('aria-label') || sel.title || 'choices');
    el.innerHTML = html.join('');
    document.body.appendChild(el);
    // under the box (above it when there is no room below), at least its width, inside the window
    const r = sel.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
    const below = vh - r.bottom - 8, above = r.top - 8, up = below < 220 && above > below;
    el.style.minWidth = Math.max(160, r.width) + 'px';
    el.style.maxHeight = Math.max(120, Math.min(420, up ? above : below)) + 'px';
    const w = el.offsetWidth;
    el.style.left = Math.max(6, Math.min(vw - w - 6, r.left)) + 'px';
    if (up) el.style.bottom = (vh - r.top + 2) + 'px'; else el.style.top = (r.bottom + 2) + 'px';
    const r0 = sel.getBoundingClientRect();
    cur = { sel, el, items, hi: Math.max(0, items.findIndex(it => it.value === sel.value)), at: [r0.top, r0.left] };
    mark(cur.hi, true);
    el.addEventListener('pointerdown', e => e.preventDefault());   // (the select keeps the focus: the keys stay with it)
    el.addEventListener('click', e => { e.stopPropagation(); const n = e.target.closest('.gsO'); if (n) pick(+n.dataset.i); });   // (a greyed row: nothing, the list stays)
    el.addEventListener('pointermove', e => { const n = e.target.closest('.gsO'); if (n && !n.classList.contains('dis') && +n.dataset.i !== cur.hi) mark(+n.dataset.i, false); });
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('resize', onResize);
    document.addEventListener('scroll', onScroll, true);
  }

  function attach(sel) {
    if (!sel || sel.__gsel || sel.multiple || (sel.size || 0) > 1 || (sel.dataset && sel.dataset.native != null)) return;
    sel.__gsel = true;
    // a mouse or pen press: ours instead of the browser's list (a touch keeps the system's sheet)
    sel.addEventListener('mousedown', e => {
      if (e.button !== 0 || !fine()) return;
      e.preventDefault();
      if (cur && cur.sel === sel) { close(true); return; }
      try { sel.focus({ preventScroll: true }); } catch (err) {}
      open(sel);
    });
    sel.addEventListener('keydown', e => {
      if (!fine()) return;
      const k = e.key;
      if (!cur || cur.sel !== sel) {
        if (k === 'Enter' || k === ' ' || (k === 'ArrowDown' && e.altKey) || k === 'F4') { e.preventDefault(); open(sel); }
        return;   // (closed: the arrows change the value as the browser does)
      }
      if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
      else if (k === 'Tab') close(false);
      else if (k === 'ArrowDown') { e.preventDefault(); step(1); }
      else if (k === 'ArrowUp') { e.preventDefault(); step(-1); }
      else if (k === 'Home') { e.preventDefault(); mark(0, true); step(0); }
      else if (k === 'End') { e.preventDefault(); mark(cur.items.length - 1, true); step(0); }
      else if (k === 'PageDown') { e.preventDefault(); step(8); }
      else if (k === 'PageUp') { e.preventDefault(); step(-8); }
      else if (k === 'Enter' || k === ' ') { e.preventDefault(); pick(cur.hi); }
      else if (k.length === 1 && /\S/.test(k)) {
        e.preventDefault();
        const N = cur.items.length, lk = k.toLowerCase();
        for (let d = 1; d <= N; d++) { const i = (cur.hi + d) % N, it = cur.items[i]; if (!it.dis && it.text.trim().toLowerCase().startsWith(lk)) { mark(i, true); break; } }
      }
    });
    sel.addEventListener('blur', () => { if (cur && cur.sel === sel) setTimeout(() => { if (cur && cur.sel === sel && document.activeElement !== sel) close(false); }, 0); });
  }
  function attachAll(root) { (root || document).querySelectorAll('select').forEach(attach); }

  window.GSEL = { attach, attachAll, close, isOpen: () => !!cur };
  // every select the page has now and every one built later (the flyouts and the editor build theirs as they open)
  const boot = () => {
    attachAll(document);
    try {
      new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; if (n.tagName === 'SELECT') attach(n); else if (n.querySelectorAll) attachAll(n); } })
        .observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
  };
  if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);
})();
