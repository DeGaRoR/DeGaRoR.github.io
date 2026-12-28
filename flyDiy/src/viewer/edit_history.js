// edit_history.js - THE GARAGE'S EDIT HISTORY (EDITOR-WINS 1a, the user 6 Dec via A0: "Photoshop style"; "the garage must
// not lag"). Until now the plane editor kept no history: only the per-part reset and a row's double-click, both back to
// the loaded design.
//
//   THE STEP    a list of row diffs { k, b (before), a (after) } over the editor's one parameter object (CAGE_UI.P, the
//               rows' own state). A step is taken at the END of an edit - a slider's release, a typed value, a select or a
//               checkbox, a button (a preset, a part reset, a mirror copy), a label's double-click reset - by diffing P
//               against the last step's snapshot. So a group is ONE step by construction: whatever one press moved.
//               The view keys (CAGE_VIEW_KEYS: the explode, the gear's preview position, ...) are never a step.
//               Two steps on the same single row inside MERGE_MS (an arrow key held, a stepper clicked) are one.
//   THE CAP     50 steps; the oldest folds into the base.
//   THE COST    nothing per frame and nothing while idle: no timer, no observer. A press in the editor schedules ONE
//               diff (~1000 keys) after its handlers; the garage's commit (the autosave) diffs once as the catch-all.
//               Undo, redo, a jump or a removal writes the values back, then ONE build (CAGE_UI.syncSliders + build).
//               The History list redraws only when the steps change.
//   THE DOORS   desktop: undo / redo on the top bar (editor.js QUICK), Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y (never while typing
//               in a field); the History section under the parts column - newest first, a click jumps to that point,
//               its x removes only that step (its rows back to their value before it; a row a later step moved again
//               is a CONFLICT: marked and asked, never guessed). Phone: a long press on undo opens the same list as a
//               bottom sheet.
//   PER SESSION a load (garage.js loadSpec) starts a fresh history; nothing is saved in the card.
//   GATE HISTORY (tools/_history_check.js) runs the core in a vm: the cap, a group = one step, the merge, remove-middle
//               keeps the later steps, a conflict asks, one build per undo / jump / removal, no timer.
'use strict';
(function () {
  const CAP = 50, MERGE_MS = 1200;
  const isObj = v => v !== null && typeof v === 'object';
  const clone = v => (isObj(v) ? JSON.parse(JSON.stringify(v)) : v);
  const same = (a, b) => a === b || (isObj(a) && isObj(b) && JSON.stringify(a) === JSON.stringify(b)) ||
    (typeof a === 'number' && typeof b === 'number' && isNaN(a) && isNaN(b));

  // THE CORE: no DOM. o = { P() -> the parameter object, view(k) -> true for a view key, label(k) -> the row's words,
  //   fmt(k, v) -> a value's words, apply(keys) -> sync the rows + one build, confirm(text) -> bool, now() -> ms,
  //   changed() -> the lists redraw }
  function makeHistory(o) {
    const now = o.now || (() => Date.now());
    let snap = null, steps = [], at = 0, seq = 0;
    const H = { builds: 0, cap: CAP };
    const keysOf = () => { const P = o.P(); return P ? Object.keys(P) : []; };
    const take = () => { const P = o.P(); const s = new Map(); if (!P) return null; for (const k of Object.keys(P)) if (!o.view || !o.view(k)) s.set(k, clone(P[k])); return s; };
    const tell = () => { try { if (o.changed) o.changed(); } catch (e) {} };
    const fmt = (k, v) => { try { return o.fmt ? o.fmt(k, v) : String(v); } catch (e) { return String(v); } };
    const label = k => { try { return (o.label && o.label(k)) || k; } catch (e) { return k; } };
    const nameOf = (all, group) => { const some = !group && o.edits ? o.edits(all) : all, diffs = some.length ? some : all; return diffs.length === 1 && !group
      ? label(diffs[0].k) + ' ' + fmt(diffs[0].k, diffs[0].b) + ' → ' + fmt(diffs[0].k, diffs[0].a)
      : (group || 'Edit') + (diffs.length > 1 ? ' (' + diffs.length + ' rows)' : ' — ' + label(diffs[0].k)); };
    // the base: the snapshot every later diff is taken against (a load, the first press after a boot)
    H.loaded = () => { if (o.takeGroup) o.takeGroup(); snap = null; steps = []; at = 0; tell(); };
    H.base = () => { if (!snap) snap = take(); return !!snap; };
    // THE END OF AN EDIT: P against the snapshot; a step when anything moved (group: the press's own words)
    H.record = group => {
      const P = o.P(); if (!P) return null;
      if (!snap) { snap = take(); return null; }      // (no base yet: this is the base)
      const diffs = [];
      for (const k of keysOf()) { if (o.view && o.view(k)) continue; const b = snap.has(k) ? snap.get(k) : undefined; if (!same(b, P[k])) diffs.push({ k, b: clone(b), a: clone(P[k]) }); }
      for (const [k, b] of snap) if (!(k in P) && b !== undefined) diffs.push({ k, b: clone(b), a: undefined });
      if (!diffs.length) return null;
      for (const d of diffs) { if (d.a === undefined) snap.delete(d.k); else snap.set(d.k, clone(d.a)); }
      if (at < steps.length) steps.length = at;        // a new edit drops the redo
      const t = now(), last = steps[at - 1];
      // THE MERGE: the same single row again, soon (an arrow key held, a stepper's clicks): one step
      if (last && !group && !last.group && diffs.length === 1 && last.diffs.length === 1 && last.diffs[0].k === diffs[0].k && t - last.t < MERGE_MS) {
        last.diffs[0].a = diffs[0].a; last.t = t;
        if (same(last.diffs[0].b, last.diffs[0].a)) { steps.pop(); at--; }
        else last.name = nameOf(last.diffs, null);
        tell(); return last;
      }
      const s = { id: ++seq, t, group: group || null, diffs, name: nameOf(diffs, group) };
      steps.push(s); at = steps.length;
      while (steps.length > CAP) { steps.shift(); at--; }  // the oldest folds into the base
      tell(); return s;
    };
    // write values back, re-snap them, ONE build
    const put = (pairs) => {
      const P = o.P(); if (!P || !pairs.length) return false;
      for (const [k, v] of pairs) { if (v === undefined) delete P[k]; else P[k] = clone(v); if (snap) { if (v === undefined) snap.delete(k); else snap.set(k, clone(v)); } }
      H.builds++;
      try { o.apply(pairs.map(p => p[0])); } catch (e) {}
      return true;
    };
    // No recording or repaint while the toolbar is reading state.
    H.pending = () => {
      if (!snap || (o.foreign && o.foreign())) return false;
      const P = o.P(); if (!P) return false;
      for (const k of Object.keys(P)) {
        if (o.view && o.view(k)) continue;
        if (!same(snap.get(k), P[k])) return true;
      }
      for (const [k, v] of snap) if (!(k in P) && v !== undefined) return true;
      return false;
    };
    H.canUndo = () => at > 0 || H.pending();
    H.canRedo = () => at < steps.length && !H.pending();
    const relative = delta => {
      if (o.foreign && o.foreign()) return false;
      // Recording can append, merge, drop a redo branch, or evict the oldest row.
      H.record(o.takeGroup && o.takeGroup());
      return move(at + delta);
    };
    H.undo = () => relative(-1);
    H.redo = () => relative(1);
    H.jump = n => {
      H.record(o.takeGroup && o.takeGroup());
      return move(n);
    };
    const move = n => {
      n = Math.max(0, Math.min(steps.length, n | 0));
      if (n === at) return false;
      const vals = new Map();
      if (n < at) { for (let i = at - 1; i >= n; i--) for (const d of steps[i].diffs) vals.set(d.k, d.b); }
      else { for (let i = at; i < n; i++) for (const d of steps[i].diffs) vals.set(d.k, d.a); }
      at = n;
      put([...vals]);
      tell(); return true;
    };
    // THE REMOVAL: only step i, the later ones kept. Its rows back to their value before it; a row a later STANDING step
    // moved again is a conflict - asked (o.confirm), and when accepted that row keeps the later value (never guessed)
    H.conflicts = i => {
      const s = steps[i]; if (!s || i >= at) return [];
      const later = new Set(); for (let j = i + 1; j < at; j++) for (const d of steps[j].diffs) later.add(d.k);
      return s.diffs.filter(d => later.has(d.k)).map(d => d.k);
    };
    H.remove = i => {
      const s = steps[i]; if (!s) return false;
      if (i >= at) { steps.splice(i, 1); tell(); return true; }   // an undone step: only the redo list loses it
      H.record();
      const c = H.conflicts(i);
      if (c.length) {
        s.conflict = c;
        tell();
        const ok = o.confirm ? o.confirm('Remove "' + s.name + '"? A later step changed ' + c.map(label).join(', ') + ' again: ' +
          (c.length > 1 ? 'those rows keep' : 'that row keeps') + ' the later value, the rest go back to before this step.') : false;
        if (!ok) { delete s.conflict; tell(); return false; }
      }
      const back = s.diffs.filter(d => !c.includes(d.k)).map(d => [d.k, d.b]);
      steps.splice(i, 1); at--;
      put(back);
      tell(); return true;
    };
    // the list, newest first: { i, name, on (standing), conflict }
    H.list = () => steps.map((s, i) => ({ i, id: s.id, name: s.name, on: i < at, conflict: s.conflict || null })).reverse();
    H.size = () => steps.length;
    H.at = () => at;
    return H;
  }

  const W = typeof window !== 'undefined' ? window : null;
  if (!W) { if (typeof module !== 'undefined') module.exports = { makeHistory, CAP, MERGE_MS }; return; }
  W.EDIT_HISTORY_CORE = { makeHistory, CAP, MERGE_MS };
  if (typeof document === 'undefined') return;

  // ---- THE GARAGE'S HISTORY: the core over CAGE_UI.P, the doors -----------------------------------------------------
  const C = () => W.CAGE_UI || null;
  const VK = () => (W.CAGE2 && W.CAGE2.CAGE_VIEW_KEYS) || (W.CAGE_GEN && W.CAGE_GEN.CAGE_VIEW_KEYS) || { explodeD: 1, gearPos: 1, gearLvPos: 1, skiPos: 1, propPitch: 1 };
  let metaIdx = null;
  const meta = k => {
    const c = C(); if (!c || !c.ROWMETA) return null;
    if (!metaIdx || metaIdx.n !== c.ROWMETA.length) { metaIdx = new Map(); metaIdx.n = c.ROWMETA.length; for (const m of c.ROWMETA) if (!metaIdx.has(m.k)) metaIdx.set(m.k, m); }
    return metaIdx.get(k) || null;
  };
  const num = v => { const a = Math.abs(v); return a >= 100 ? v.toFixed(0) : a >= 10 ? v.toFixed(1) : a >= 1 ? v.toFixed(2) : v.toFixed(3); };
  let view = null;   // (LAB-HIST: the Workshop's history view host, H.into below)
  let quickShown = false;   // (the toolbar already shows this edit as undoable: quickPending below)
  const H = makeHistory({
    foreign: () => foreign(),
    takeGroup: () => {
      if (pend) clearTimeout(pend);
      const group = pendName; pend = tries = 0; pendName = null;
      return group;
    },
    P: () => { const c = C(); return c && c.P; },
    view: k => k in VK(),
    // (the first row moved on one engine writes the engines' list too, as they stood: the step is named by the row alone)
    edits: ds => { const P = (W.CAGE_UI && W.CAGE_UI.P) || {}; return ds.map(d => { const u = /^eu\d+_(.+)$/.exec(d.k);
      if (d.k === 'engFree' || (u && d.b === undefined && /^(kind|pair|push)$/.test(u[1]))) return null;
      return u && d.b === undefined && P[u[1]] !== undefined ? (P[u[1]] === d.a ? null : { k: d.k, b: P[u[1]], a: d.a }) : d; }).filter(Boolean); },
    // (eu<n>_<row>: engine n's own row, by its number and the row's words)
    label: k => { const u = /^eu(\d+)_(.+)$/.exec(k), m = meta(u ? u[2] : k), w = m && m.label ? m.label : u ? u[2] : k; return u ? 'Engine ' + u[1] + ': ' + w : w; },
    fmt: (k, v) => {
      if (v === undefined || v === null) return '—';
      const m = meta(k.replace(/^eu\d+_/, ''));
      if (m && Array.isArray(m.names) && typeof v === 'number') { const off = Number.isInteger(m.lo) && m.lo < 0 ? m.lo : 0; const n = m.names[v - off]; if (n != null) return String(n); }
      if (typeof v === 'number') return num(v);
      if (typeof v === 'boolean') return v ? 'on' : 'off';
      return isObj(v) ? '…' : String(v).slice(0, 16);
    },
    apply: () => { const c = C(); if (!c) return; try { c.syncSliders(); } catch (e) {} try { c.build(); } catch (e) { console.warn('history: the build', e); } },
    confirm: t => (typeof W.confirm === 'function' ? W.confirm(t) : false),
    changed: () => { quickShown = false; paint(); try { if (W.EDITOR_QUICK_SYNC) W.EDITOR_QUICK_SYNC(); } catch (e) {} },
  });
  W.EDIT_HISTORY = H;

  // is the garage's editor the screen? (its view chrome shown)
  const editing = () => { const v = document.getElementById('edView'); return !!(v && !v.hidden && v.getClientRects().length); };
  // a press that cannot be an edit of the aeroplane (the history's own list, the top bar's undo / redo)
  const ours = t => !!(t && t.closest && (t.closest('#edHist') || t.closest('#edHistSheet') || (t.closest('#edQuick') && /^(undo|redo)$/.test((t.closest('button') || {}).dataset ? t.closest('button').dataset.q || '' : ''))));
  // a fleet bake (parked.js) holds a FOREIGN aeroplane in the editor: never a base or a step then
  const foreign = () => { const PK = W.PARKED; return !!(PK && ((PK.fleetBusy && PK.fleetBusy()) || (PK.queued && PK.queued() > 0))); };
  // a hand on a slider (its release's settle build is not a hand: the value is final at the release)
  const held = () => { const c = C(); return !!(c && c.dragging && c.dragging()); };
  const busy = () => foreign() || held();
  // ONE diff after the press's own handlers; behind a fleet bake it waits (a few tries, then the commit catches it)
  let pend = 0, pendName = null, tries = 0;
  const later = name => {
    if (name && !pendName) pendName = name;
    if (pend) return;
    pend = setTimeout(function go() {
      if (foreign() && tries++ < 10) { pend = setTimeout(go, 400); return; }
      pend = 0; tries = 0; const n = pendName; pendName = null;
      if (foreign()) return;
      try { H.record(n); } catch (e) {}
    }, 0);
  };
  const wordsOf = b => { const t = ((b.getAttribute && (b.getAttribute('aria-label') || b.title)) || b.textContent || '').replace(/\s+/g, ' ').trim(); return t.split(/ [—-] /)[0].slice(0, 48) || null; };
  // THE BASE before the first edit: the first press after a boot or a load takes it, BEFORE its handlers run
  const arm = e => { if (!editing() || ours(e.target) || foreign()) return; H.base(); };
  document.addEventListener('pointerdown', arm, true);
  document.addEventListener('keydown', arm, true);
  document.addEventListener('focusin', arm, true);
  // Wait for the control's own handler, without committing every drag tick.
  // (* Garage · phone UI, the port onto Brutus-3, 25 Dec: ONE repaint an edit. syncQuick rewrites every toolbar button and
  // reads canUndo + canRedo, each a walk of P (H.pending, ~0.7 ms in node on the DC-3's card): once the toolbar shows the
  // edit as undoable it stays so until the history moves (changed() clears quickShown), so a drag's later ticks cost nothing;
  // a press that has not moved P yet repaints nothing)
  let quickQueued = false;
  const quickPending = e => {
    if (quickQueued || quickShown || (H.at() && H.at() === H.size())) return;
    if (!W.EDITOR_QUICK_SYNC || ours(e.target) || foreign() || !editing()) return;
    quickQueued = true;
    Promise.resolve().then(() => { quickQueued = false;
      if (quickShown || !editing() || foreign() || !W.EDITOR_QUICK_SYNC || !H.pending()) return;
      quickShown = true; W.EDITOR_QUICK_SYNC(); });
  };
  for (const event of ['input', 'change', 'click']) document.addEventListener(event, quickPending, true);
  document.addEventListener('change', e => { if (editing() && !ours(e.target)) later((e.target.dataset && e.target.dataset.edit) || null); }, true);
  document.addEventListener('click', e => {
    if (!editing() || ours(e.target)) return;
    const b = e.target && e.target.closest && e.target.closest('button');
    later(b && !b.closest('.r') ? wordsOf(b) : null);   // (a row's own stepper is the row, not a group)
  }, true);
  document.addEventListener('dblclick', e => {
    if (!editing() || ours(e.target)) return;
    const k = e.target && e.target.closest && e.target.closest('.k');
    later(k ? 'Reset ' + (k.textContent || '').trim().slice(0, 40) : null);
  }, true);
  // THE KEYS: Ctrl+Z, Ctrl+Shift+Z / Ctrl+Y - never while typing in a field
  document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || !editing()) return;
    const k = (e.key || '').toLowerCase(); if (k !== 'z' && k !== 'y') return;
    const t = e.target, tag = t && t.tagName;
    if (t && (t.isContentEditable || tag === 'TEXTAREA' || tag === 'SELECT' || (tag === 'INPUT' && !/^(range|checkbox|radio|button)$/i.test(t.type || '')))) return;
    e.preventDefault();
    if (k === 'y' || e.shiftKey) H.redo(); else H.undo();
  });
  // the garage's commit (the autosave after any edit, wherever it came from): the catch-all
  W.EDIT_HISTORY_COMMIT = () => { if (!busy() && editing()) later(null); };

  // ---- THE LIST: the parts column's History section, and the phone's bottom sheet -----------------------------------
  let sheet = null;
  function rowsInto(host) {
    if (!host) return;
    const L = H.list();
    const parts = L.map(s => '<div class="ehRow' + (s.on ? '' : ' off') + (s.conflict ? ' conflict' : '') + '" data-i="' + s.i + '">' +
      '<span class="ehName" title="' + esc(s.name) + (s.conflict ? ' — a later step changed ' + esc(s.conflict.join(', ')) + ' again' : '') + '">' + esc(s.name) + '</span>' +
      '<button type="button" class="ehX" title="Remove only this step">×</button></div>');
    parts.push('<div class="ehRow base' + (H.at() === 0 ? ' at' : '') + '" data-i="-1"><span class="ehName">The loaded design</span></div>');
    host.innerHTML = parts.join('');
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function onList(e) {
    const r = e.target.closest && e.target.closest('.ehRow'); if (!r) return;
    const i = +r.dataset.i;
    if (e.target.closest('.ehX')) { H.remove(i); return; }
    H.jump(i + 1);
  }
  function host() {
    let h = document.getElementById('edHist');
    if (h) return h;
    const parts = document.getElementById('edParts'); if (!parts) return null;
    h = document.createElement('div'); h.id = 'edHist';
    h.innerHTML = '<div id="edHistHead"><b>History</b><em></em></div><div id="edHistRows"></div>';
    parts.appendChild(h);
    h.querySelector('#edHistRows').addEventListener('click', onList);
    return h;
  }
  function paint() {
    const h = host(); if (!h) return;
    h.hidden = !H.size();
    const em = h.querySelector('em'); if (em) em.textContent = H.size() ? H.size() + (H.size() === 1 ? ' step' : ' steps') : '';
    rowsInto(h.querySelector('#edHistRows'));
    if (sheet && !sheet.hidden) rowsInto(sheet.querySelector('.ehRows'));
    viewPaint();
  }
  // LAB-HIST (the user 24 Dec: "replace the now defunct wear tab with the history"): THE WORKSHOP'S HISTORY VIEW - the same
  // list as a view of the properties column (editor.js setView('history'), in the hidden Wear tab's place), drawn into the
  // host the view hands over, and redrawn with the others while it stands
  H.into = el => {
    view = el || null;
    if (!el) return;
    el.innerHTML = '<div class="ehLead"></div><div class="ehRows"></div>';
    el.querySelector('.ehRows').addEventListener('click', onList);
    viewPaint();
  };
  function viewPaint() {
    if (!view || !view.isConnected) return;
    const n = H.size(), lead = view.querySelector('.ehLead');
    if (lead) lead.textContent = n ? n + (n === 1 ? ' step' : ' steps') + ', newest first: tap one to go back to it, × removes only that step.'
      : 'No edits yet: each change you make lands here, newest first, and a tap goes back to it.';
    rowsInto(view.querySelector('.ehRows'));
  }
  // THE PHONE: the same list in a bottom sheet (the long press on undo, editor.js QUICK's alt)
  H.sheet = open => {
    if (!sheet) {
      sheet = document.createElement('div'); sheet.id = 'edHistSheet'; sheet.hidden = true;
      sheet.innerHTML = '<div class="ehHead"><b>History</b><button type="button" class="ehClose" title="Close">×</button></div><div class="ehRows"></div>';
      document.body.appendChild(sheet);
      sheet.querySelector('.ehClose').onclick = () => H.sheet(false);
      sheet.querySelector('.ehRows').addEventListener('click', onList);
      // a swipe to the left on a line removes it (the x does the same)
      let sx = null, sr = null;
      sheet.addEventListener('pointerdown', e => { sr = e.target.closest && e.target.closest('.ehRow:not(.base)'); sx = sr ? e.clientX : null; });
      sheet.addEventListener('pointerup', e => { if (sr && sx != null && sx - e.clientX > 60) H.remove(+sr.dataset.i); sx = sr = null; });
    }
    sheet.hidden = open === false ? true : open === true ? false : !sheet.hidden;
    if (!sheet.hidden) rowsInto(sheet.querySelector('.ehRows'));
  };
  H.paint = paint;
})();
