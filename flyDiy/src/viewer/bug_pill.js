// bug_pill.js - THE BUG PILL (EDITOR-WINS 1d; the user 6 Dec via A0: "a small floating bug pill, in the garage and in
// flight. One click puts a MARK in the flight log at that moment and asks for an optional one-line note. Its small menu
// has: the FPS meter (the user can't find it today), and 'Export my log' (the log with the marks). Cheap: nothing runs
// until it's clicked, except the FPS meter while it is shown").
//
// ONE SMALL ELEMENT, #bugPill, made once when the page has a body: the bug (a click = FLIGHT_REC.mark at that moment,
// then a one-line note under it - Enter keeps it as the mark's 'marknote' event, Esc or an empty line leaves the mark
// alone) and its caret (the menu: the FPS meter on / off = FLIGHT_REC.hud, "Export my log" = FLIGHT_REC.save, the
// session's log with its marks). No timer, no frame hook, no listener outside its own element until it is clicked;
// the FPS meter's own 4 Hz paint (flight_recorder.js) runs only while the meter is shown, as it always did.
// Draggable (card_drag.js 'bugPill': the pill is a div, its parts are not controls, so a drag starts anywhere on it).
// Hidden where the recorder is off (?rec=0, flydiy.rec.off) - a mark would go nowhere - and in SHOT_MODE (body.shot).
// GATE BUGPILL (tools/_bugpill_check.js).
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : null;
  if (!W || !W.document) return;
  const D = W.document;
  const REC = () => (W.FLIGHT_REC && !W.FLIGHT_REC.off ? W.FLIGHT_REC : null);
  let pill = null, menu = null, noteBox = null, marks = 0, lastSay = '';

  const BUG = '<svg viewBox="0 0 18 18" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.2 6.4a2.8 2.8 0 0 1 5.6 0"/>' +
    '<path d="M5.4 7.6h7.2v3.6a3.6 3.6 0 0 1-7.2 0z"/><path d="M9 7.6v7.2M2.6 9.6h2.8M12.6 9.6h2.8M3.4 14.4l2.2-1.4M14.6 14.4' +
    'l-2.2-1.4M3.8 5.4l1.8 1.4M14.2 5.4l-1.8 1.4"/></svg>';

  function el(tag, cls, txt) { const e = D.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function say(t) { lastSay = t; const s = menu && menu.querySelector('.bpSay'); if (s) s.textContent = t; }

  function build() {
    if (pill || !D.body) return pill;
    pill = el('div', 'bpPill'); pill.id = 'bugPill';
    pill.title = 'Something wrong? Click the bug: it marks this moment in your flight log';
    const bug = el('span', 'bpBug'); bug.innerHTML = BUG; bug.dataset.bp = 'mark';
    bug.title = 'Mark this moment in the flight log (then a line on what you saw, if you like)';
    const car = el('span', 'bpCar', '▾'); car.dataset.bp = 'menu';
    car.title = 'The FPS meter, and Export my log';
    pill.appendChild(bug); pill.appendChild(car);
    pill.addEventListener('click', e => {
      const t = e.target && e.target.closest ? e.target.closest('[data-bp]') : null;
      if (!t || !pill.contains(t)) return;
      if (t.dataset.bp === 'mark') { e.stopPropagation(); doMark(); }
      else if (t.dataset.bp === 'menu') { e.stopPropagation(); openMenu(!(menu && !menu.hidden)); }
    });
    D.body.appendChild(pill);
    sync();
    return pill;
  }
  // shown only with a recorder to write to
  function sync() { if (pill) pill.hidden = !REC(); }

  // ---- the mark, then the note ----------------------------------------------------------------------------------------
  function doMark() {
    const R = REC();
    if (!R) { sync(); return false; }
    R.mark('the player (the bug pill)');
    marks++;
    pill.classList.add('bpFlash'); setTimeout(() => { if (pill) pill.classList.remove('bpFlash'); }, 500);
    openMenu(false);
    openNote(marks);
    return true;
  }
  function openNote(n) {
    if (!noteBox) {
      noteBox = el('div', 'bpNote'); noteBox.dataset.nodrag = '1';
      const inp = el('input'); inp.type = 'text'; inp.maxLength = 200;
      inp.placeholder = 'Marked. What did you see? (optional, Enter)';
      inp.addEventListener('keydown', e => {
        e.stopPropagation();   // (the game's keys stay out of the note)
        if (e.key === 'Enter') { keepNote(); }
        else if (e.key === 'Escape') { closeNote(); }
      });
      noteBox.appendChild(inp);
      pill.appendChild(noteBox);
    }
    noteBox.dataset.n = String(n);
    noteBox.hidden = false;
    const inp = noteBox.querySelector('input'); inp.value = '';
    try { inp.focus(); } catch (e) {}
  }
  function keepNote() {
    const inp = noteBox && noteBox.querySelector('input'), R = REC();
    const t = inp ? String(inp.value || '').trim() : '';
    if (t && R && R.event) R.event('marknote', null, { mark: +noteBox.dataset.n, note: t });
    closeNote();
    return !!t;
  }
  function closeNote() { if (noteBox) { noteBox.hidden = true; const i = noteBox.querySelector('input'); if (i && i.blur) try { i.blur(); } catch (e) {} } }

  // ---- the menu -------------------------------------------------------------------------------------------------------
  function openMenu(on) {
    if (!on) { if (menu) menu.hidden = true; return; }
    closeNote();
    if (!menu) {
      menu = el('div', 'bpMenu'); menu.dataset.nodrag = '1';
      const fps = el('button', 'pill'); fps.type = 'button'; fps.dataset.bp = 'fps';
      fps.onclick = e => { e.stopPropagation(); const R = REC(); if (R && R.hud) R.hud(!R.hudOn()); paint(); };
      const ex = el('button', 'pill', 'Export my log'); ex.type = 'button'; ex.dataset.bp = 'export';
      ex.title = 'Download this session’s flight log (JSON), with your marks and notes - send it with what you saw';
      ex.onclick = e => {
        e.stopPropagation();
        const R = REC();
        if (!R || !R.save) return;
        say('Saving…');
        try {
          Promise.resolve(R.save()).then(r => say(r ? 'Saved ' + r.name + ' (' + (r.bytes / 1048576).toFixed(1) + ' MB) to your downloads.' : 'Nothing to save.'),
            err => say('The log could not be saved: ' + (err && err.message || err)));
        } catch (err) { say('The log could not be saved: ' + (err && err.message || err)); }
      };
      menu.appendChild(fps); menu.appendChild(ex);
      menu.appendChild(el('div', 'bpSay', lastSay));
      pill.appendChild(menu);
    }
    paint();
    menu.hidden = false;
  }
  function paint() {
    const R = REC(), b = menu && menu.querySelector('[data-bp=fps]');
    if (!b) return;
    const on = !!(R && R.hudOn && R.hudOn());
    b.textContent = 'FPS meter: ' + (on ? 'on' : 'off');
    b.classList.toggle('on', on);
    b.title = on ? 'Hide the frames-per-second meter' : 'Show the frames-per-second meter (top right; it paints 4 times a second while shown)';
  }

  W.BUG_PILL = { build, mark: doMark, note: keepNote, menu: openMenu, sync, get marks() { return marks; } };
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', build); else build();
})();
