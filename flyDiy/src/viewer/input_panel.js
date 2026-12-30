// ---------------------------------------------------------------------------
// THE CONTROLS PANEL (G200) — one mapping interface, opened from both screens
// ---------------------------------------------------------------------------
// The user's ruling: "a proper interface, triggered from both environments
// (the shed and the flight) for accurate mapping ... against different
// controllers; the keyboard, the joystick and the throttle (and later
// TrackIR, so really N devices)".
//
// WHY A THIRD HOST. The flight layer (#ui) and the workshop layer (#wsUI)
// each hide the other by a body-class rule (editor.css), so a panel inside
// either would exist on one screen only. #ctlPanel is a sibling of both in
// body.html, styled by its own sheet (controls.css) with its own copy of the
// palette, and this file builds its contents lazily on the first open. Each
// rail carries a `controls` entry that presses INPUT_PANEL.open(); neither
// screen holds any of its state — the model (input.js) does.
//
// WHAT IT SHOWS. The devices the browser can see (a gamepad appears only
// after a button is pressed on it, and the list says so), one row per
// action with a chip per device bound to it, a LISTEN flow (press a chip,
// then press the key / move the axis / press the button — the model infers
// sign and span from what you did), the tuning under an axis chip (invert,
// deadzone, expo, sensitivity, span), a live bar per action and a tiny meter per gamepad
// axis so a stick can be identified by wiggling it, and the profile as a
// document: defaults, export, import.
(() => {
  let inp = null, host = null, built = false, rafOn = false, rafId = 0, opts = {};
  let tuneFor = null;             // { id, dev } whose tuning row is open
  let curveFor = null;            // HOTAS-3: the action id whose curve editor is open
  let tab = 'plane';              // CARS: 'plane' | 'car' - the tab shown (driving opens on the Cars tab)
  const $ = id => document.getElementById(id);
  const el = (tag, cls, txt) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  };
  const ACT_PROMPT = {
    pitch: 'pull the stick BACK (nose up)', roll: 'move the stick RIGHT',
    yaw: 'push the RIGHT pedal', throttle: 'push the lever to FULL',
    brake: 'press the button, or press the toe brake',
    // G2480
    brakeL: 'press the LEFT toe brake (or a button)', brakeR: 'press the RIGHT toe brake (or a button)',
    flapLever: 'push the flap lever to FULL', trimPitch: 'roll the trim wheel NOSE UP',
    trimYaw: 'turn the rudder trim RIGHT', trimRoll: 'turn the aileron trim RIGHT',
  };
  const promptFor = (a, want, slot) => {
    if (want === 'key') {
      const s = { pos: 'the key for ' + (a.id === 'pitch' ? 'nose UP' : a.id === 'roll' ? 'roll RIGHT' : a.id === 'yaw' ? 'nose RIGHT' : 'MORE'),
                  neg: 'the key for ' + (a.id === 'pitch' ? 'nose DOWN' : a.id === 'roll' ? 'roll LEFT' : a.id === 'yaw' ? 'nose LEFT' : 'LESS'),
                  max: 'the key for FULL', min: 'the key for IDLE' };
      return 'press ' + (a.kind === 'axis' ? (s[slot || 'pos']) : 'a key') + ' — Esc cancels';
    }
    if (a.kind === 'axis' || a.analog) return (ACT_PROMPT[a.id] || 'move the axis the positive way') + ' — Esc cancels';
    return 'press a button, or push the hat — Esc cancels';
  };

  // ---- build --------------------------------------------------------------
  function build() {
    host = $('ctlPanel');
    if (!host || built) return;
    built = true;
    const head = el('header', null); head.id = 'ctlHead';
    head.appendChild(el('h2', null, 'Controls'));
    const who = el('span', 'who'); who.id = 'ctlWho'; head.appendChild(who);
    const x = el('button', 'x', '×'); x.id = 'ctlClose'; x.type = 'button'; x.title = 'Close (Esc)';
    x.onclick = close; head.appendChild(x);
    host.appendChild(head);
    const devs = el('div', null); devs.id = 'ctlDevs'; host.appendChild(devs);
    // CARS (the user 23 Dec: "the same interface as for planes ... but a new tab 'cars'"): two tabs over the rows - the plane's
    // actions and the car's (input.js a.car) - the same rows, chips, listening, curves and save
    const tabs = el('nav', null); tabs.id = 'ctlTabs'; if (tabs.setAttribute) tabs.setAttribute('role', 'tablist'); host.appendChild(tabs);
    const body = el('div', null); body.id = 'ctlBody'; host.appendChild(body);
    const foot = el('footer', null); foot.id = 'ctlFoot';
    const b1 = el('button', 'act', 'defaults'); b1.type = 'button';
    b1.onclick = () => { if (inp) { inp.resetDefaults(); tuneFor = null; renderRows(); } };
    const b2 = el('button', 'act', 'export'); b2.type = 'button';
    const b3 = el('button', 'act', 'import'); b3.type = 'button';
    const ta = el('textarea', null); ta.id = 'ctlJSON'; ta.hidden = true; ta.spellcheck = false;
    ta.placeholder = 'the profile, as a document — paste one here and press import';
    b2.onclick = () => { ta.hidden = false; ta.value = inp ? inp.exportJSON() : ''; ta.focus(); ta.select(); };
    b3.onclick = () => {
      if (ta.hidden) { ta.hidden = false; ta.value = ''; ta.focus(); return; }
      if (inp && inp.importJSON(ta.value)) { ta.hidden = true; tuneFor = null; renderRows(); note('profile imported'); }
      else note('that is not a profile');
    };
    const preset = el('button', 'act', 'HOTAS precise'); preset.type = 'button';
    preset.title = 'The pitch and roll curves to expo 0.6 / 0.4; the bound axes at full authority. Keeps bindings, calibration and deadzones.';
    preset.onclick = () => {
      const count = inp ? inp.hotasPreset() : 0;
      renderRows();
      note(count ? 'HOTAS preset applied: pitch 0.6 / roll 0.4, full authority' : 'Bind pitch and roll axes first');
    };
    foot.appendChild(preset);
    const n = el('span', 'note'); n.id = 'ctlNote';
    foot.appendChild(b1); foot.appendChild(b2); foot.appendChild(b3); foot.appendChild(n);
    host.appendChild(foot);
    host.appendChild(ta);
    // Esc: cancel a listen first, else close — in the CAPTURE phase so the
    // flyouts' own Esc handlers do not also fire under this panel
    window.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || host.hidden) return;
      if (inp && inp.listening()) inp.cancelListen();
      else close();
      e.stopImmediatePropagation(); e.preventDefault();
    }, true);
    if (typeof window !== 'undefined' && window.addEventListener)
      window.addEventListener('gamepadconnected', () => { if (!host.hidden) renderDevs(); });
  }
  let noteT = 0;
  function note(s) { const n = $('ctlNote'); if (n) { n.textContent = s; noteT = 90; } }

  // ---- devices ------------------------------------------------------------
  function renderDevs() {
    const d = $('ctlDevs');
    if (!d || !inp) return;
    while (d.firstChild) d.removeChild(d.firstChild);
    const list = inp.devices();
    for (const dv of list) {
      const c = el('div', 'dev' + (dv.kind === 'gamepad' ? ' pad' : ''));
      c.dataset.dev = dv.key;
      c.appendChild(el('b', null, dv.label));
      if (dv.kind === 'gamepad') {
        c.appendChild(el('i', null, dv.axes + ' axes · ' + dv.buttons + ' buttons'));
        const m = el('div', 'meter');
        for (let i = 0; i < dv.axes; i++) { const b = el('span', null); b.dataset.i = i; b.title = 'axis ' + i; m.appendChild(b); }
        c.appendChild(m);
      }
      d.appendChild(c);
    }
    const hint = el('div', 'hint', list.length > 1
      ? 'Wiggle a stick to see which is which.'
      : 'No controller yet — press any button on it and it appears here.');
    d.appendChild(hint);
  }

  // ---- rows ---------------------------------------------------------------
  // HOTAS-1 (the user 2 Dec, a Warthog throttle: "an important piece"): THE PANEL'S GROUPS, collapsible, their open /
  // closed state kept (localStorage flydiy.ctlGroups). The panel's own grouping - the model's a.group is untouched (its
  // readers stay as they were); an action the map does not name falls back to its model group's panel group
  const GROUPS = [['flying', 'Flying'], ['engine', 'Engine & electrics'], ['gearBrakes', 'Gear & brakes · on the ground and the water'],
                  ['flapsTrim', 'Flaps & trim'], ['lights', 'Lights'], ['viewHead', 'View & head (a tracker as a gamepad)'],
                  ['cabin', 'Cabin'], ['apSim', 'Autopilot & sim'],
                  ['carDrive', 'Driving'], ['carMore', 'The wheel & the view']];   // (CARS: the Cars tab's)
  const CAR_G = new Set(['carDrive', 'carMore']);
  const TABS = [['plane', 'Planes'], ['car', 'Cars']];
  const PG_OF = {
    throttle: 'engine', eng1: 'engine', eng2: 'engine', eng3: 'engine', eng4: 'engine', master: 'engine', alt: 'engine',
    avionics: 'engine', keyNext: 'engine', keyPrev: 'engine', fuelSel: 'engine',
    gear: 'gearBrakes', ski: 'gearBrakes', park: 'gearBrakes',
    flapDown: 'flapsTrim', flapUp: 'flapsTrim', flapLever: 'flapsTrim',
    lightTaxi: 'lights', lightLand: 'lights', lightNav: 'lights', lightBeacon: 'lights', dimInstr: 'lights', dimFlood: 'lights', dimPedal: 'lights',
    viewNext: 'viewHead', apToggle: 'apSim',
  };
  const PG_BY_MODEL = { flying: 'flying', ground: 'gearBrakes', trim: 'flapsTrim', flight: 'apSim', dash: 'engine', engines: 'engine', head: 'viewHead', cabin: 'cabin' };
  const panelGroup = a => PG_OF[a.id] || a.pg || PG_BY_MODEL[a.group] || 'apSim';
  // the open groups: the flying controls open by default, the rest folded (a long sheet on a phone)
  const G_KEY = 'flydiy.ctlGroups';
  let gOpen = null;
  const gState = () => {
    if (gOpen) return gOpen;
    gOpen = { flying: true, carDrive: true, carMore: true };
    try { const r = JSON.parse(window.localStorage.getItem(G_KEY) || 'null'); if (r && typeof r === 'object') gOpen = r; } catch (e) {}
    return gOpen;
  };
  const gSet = (g, on) => { gState()[g] = !!on; try { window.localStorage.setItem(G_KEY, JSON.stringify(gOpen)); } catch (e) {} };
  // G2480: what a group's header says live (the trims the hand holds, the brake on each main) and its options
  const fmt = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(3);
  const LIVE = {
    flapsTrim: st => 'elevator ' + fmt(st.trim || 0) + ' · rudder ' + fmt(st.trimR || 0) + ' · aileron ' + fmt(st.trimA || 0) + '  (+ nose up / right)',
    gearBrakes: st => { const A = st.actions, sym = A.brake ? A.brake.value : 0, L = A.brakeL ? A.brakeL.value : 0, R = A.brakeR ? A.brakeR.value : 0;
                    return 'pair ' + sym.toFixed(2) + ' · left toe ' + L.toFixed(2) + ' · right toe ' + R.toFixed(2) +
                           ' · water rudders ' + (st.wr === 0 ? 'UP' : st.wr === 1 ? 'DOWN' : 'AUTO') +
                           (st.twLockable ? ' · tail wheel ' + (st.twLock ? 'LOCKED' : 'UNLOCKED (castors)') : ''); },   // DC3-HAND
  };
  function optRow(g) {
    if (typeof inp.opt !== 'function') return null;
    if (g === 'flying') return raRow();
    if (g !== 'gearBrakes') return null;
    const w = el('label', 'opt'); const c = el('input', null); c.type = 'checkbox'; c.checked = !!inp.opt('brakeSteer');
    c.onchange = () => { inp.setOpt('brakeSteer', c.checked); c.blur(); };
    w.appendChild(c);
    w.appendChild(el('span', null, 'brake steer: the brake key with the rudder held brakes the inside main more (full pedal: that main alone)'));
    return w;
  }
  // WS-291 (RUDDER ASSIST, the user 30 Dec): the mode - Auto (the default: Direction without rudder pedals, Off with them),
  // Off, Direction (the runway's direction), Direction and position (back to the middle too) - and the strength, 10 to 100 %
  // in steps of 10 (what the assist adds; 100 % the autopilot's own feet), greyed while the assist is off
  function raRow() {
    if (typeof inp.rudderAssist !== 'function') return null;
    const w = el('div', 'opt'), set = inp.opt('rudderAssist') || 'auto', now = inp.rudderAssist(), pc = inp.rudderStrength();
    w.appendChild(el('span', null, 'rudder assist: '));
    for (const [v, lab] of [['auto', 'Auto'], ['off', 'Off'], ['dir', 'Direction'], ['pos', 'Direction and position']]) {
      const b = el('button', 'chip' + (set === v ? ' on' : ''), lab); b.type = 'button';
      if (set === v && b.style) b.style.fontWeight = '700';
      b.onclick = () => { inp.setOpt('rudderAssist', v); renderRows(); };
      w.appendChild(b);
    }
    const sl = el('input', null); sl.type = 'range'; sl.min = '10'; sl.max = '100'; sl.step = '10'; sl.value = String(pc);
    sl.disabled = now === 'off';
    const lv = el('span', null, ' strength ' + pc + ' %');
    sl.oninput = () => { lv.textContent = ' strength ' + sl.value + ' %'; };
    sl.onchange = () => { inp.setOpt('rudderStrength', +sl.value); sl.blur(); };
    w.appendChild(sl); w.appendChild(lv);
    const word = now === 'off' ? 'off' : now === 'pos' ? 'direction and position' : 'direction';
    w.appendChild(el('span', null, '  ' + (set === 'auto' ? '(now ' + word + (inp.pedalsFound() ? ': pedals found' : ': no rudder pedals found') + ') ' : '') +
      'a foot on the rudder for stick-and-throttle flying: it holds the runway\'s direction on the take-off run and the landing roll (and, with position, brings you back to the middle); your own pedal always wins'));
    return w;
  }
  // SEA-OFF (SEAPLANES-LAND 8 Nov): an action marked `lab` (the gear handle) is listed only while the lab switch is on
  // (_cage_gear.js RETRACT_LAB: the dev toggle flydiy.flDev, ?retract=lab)
  function labOn() {
    try {
      if (typeof window.CAGE_RETRACT_LAB === 'function') return !!window.CAGE_RETRACT_LAB();
      if (/[?&]retract=lab/.test(location.search || '')) return true;
      return !!(window.localStorage && window.localStorage.getItem('flydiy.flDev') === '1');
    } catch (e) { return false; }
  }
  function renderRows() {
    const body = $('ctlBody');
    if (!body || !inp) return;
    // HOTAS-1 (the user 2 Dec: "clicking a control to bind it jumps the sheet back to the top"): every redraw empties the
    // body and builds it again - the scroll went to 0 and the focused button died with it. Both are kept: the scroll
    // offset, and the focus by its row (data-a) and its place among that row's buttons
    const sc = body.scrollTop, fe = document.activeElement;
    let fA = null, fI = -1;
    if (fe && body.contains(fe)) {
      const rw = fe.closest && fe.closest('.ctlRow');
      if (rw) { fA = rw.dataset.a; fI = Array.prototype.indexOf.call(rw.querySelectorAll('button, input, select'), fe); }
    }
    while (body.firstChild) body.removeChild(body.firstChild);
    const L = inp.state().listening, open = gState();
    renderTabs();
    for (const [g, title] of GROUPS) {
      if (CAR_G.has(g) !== (tab === 'car')) continue;   // (CARS: this tab's groups)
      // GEAR-LEVER: the gear handle is listed off the lab too whenever the aeroplane flown has a gear that retracts
      // (app.js hudGear publishes it: out.gear is a number) - a fixed build keeps the old list
      const acts = inp.ACTIONS.filter(a => panelGroup(a) === g && (!a.lab || labOn() || (a.id === 'gear' && window.FLYDIY_GEAR_RETRACTS === true)));
      if (!acts.length) continue;
      // a group listening for a binding is always open (the row the player pressed stays in sight)
      const on = !!open[g] || !!(L && acts.some(a => a.id === L.id));
      const h = el('h3', 'grp' + (on ? ' open' : '')); h.dataset.g = g;
      const hb = el('button', null, (on ? '▾ ' : '▸ ') + title + '  (' + acts.length + ')'); hb.type = 'button';
      if (hb.setAttribute) hb.setAttribute('aria-expanded', on ? 'true' : 'false');
      hb.onclick = () => { gSet(g, !on); renderRows(); const nb = body.querySelector('h3[data-g="' + g + '"] button'); if (nb) nb.focus(); };
      h.appendChild(hb); body.appendChild(h);
      // the group's live line (the trims held, the brake on each main) shows folded too
      if (LIVE[g]) { const lv = el('div', 'live'); lv.dataset.g = g; lv.textContent = LIVE[g](inp.state()); body.appendChild(lv); }
      if (!on) continue;
      const o = optRow(g); if (o) body.appendChild(o);
      for (const a of acts) body.appendChild(row(a, L));
    }
    body.scrollTop = sc;
    if (fA != null) {
      const rw = body.querySelector('.ctlRow[data-a="' + fA + '"]');
      const els = rw ? rw.querySelectorAll('button, input, select') : [];
      const t = els[Math.min(Math.max(0, fI), els.length - 1)];
      if (t && typeof t.focus === 'function') { try { t.focus({ preventScroll: true }); } catch (e) { t.focus(); } }
    }
  }
  function renderTabs() {
    const nav = $('ctlTabs'); if (!nav) return;
    while (nav.firstChild) nav.removeChild(nav.firstChild);
    for (const [k, label] of TABS) {
      const b = el('button', k === tab ? 'on' : null, label); b.type = 'button'; if (b.dataset) b.dataset.tab = k;
      if (b.setAttribute) { b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', k === tab ? 'true' : 'false'); }
      b.onclick = () => { if (tab === k) return; if (inp && inp.listening()) inp.cancelListen(); tab = k; tuneFor = null; curveFor = null; renderRows(); };
      nav.appendChild(b);
    }
    nav.appendChild(el('i', null, tab === 'car' ? 'read while you drive' : 'read while you fly'));
  }
  function chip(txt, title, onPick, onX) {
    const c = el('span', 'chip');
    const b = el('button', null, txt); b.type = 'button'; b.title = title || ''; b.onclick = onPick;
    c.appendChild(b);
    if (onX) { const x = el('button', 'x', '×'); x.type = 'button'; x.title = 'unbind'; x.onclick = onX; c.appendChild(x); }
    return c;
  }
  const devLabel = key => {
    const d = (inp.devices().find(x => x.key === key) || {});
    return d.label || key.replace(/\s*\(.*$/, '').slice(0, 18);
  };
  function row(a, L) {
    const r = el('div', 'ctlRow'); r.dataset.a = a.id;
    if (L && L.id === a.id) r.classList.add('listening');
    const k = el('div', 'k');
    k.appendChild(el('b', null, a.label));
    if (a.hint) k.appendChild(el('i', null, a.hint));
    r.appendChild(k);
    const chips = el('div', 'chips');
    const list = inp.bound(a.id);
    const kb = list.find(b => b.dev === 'keyboard');
    if (a.kind === 'axis') {
      // one chip per keyboard slot; a missing slot is an empty chip that listens
      const slots = a.shape === 'latch' ? [['pos', 'more'], ['neg', 'less'], ['max', 'full'], ['min', 'idle']]
                  : a.shape === 'pass' ? [] : [['pos', a.id === 'pitch' ? 'up' : a.id === 'yaw' ? 'right' : 'right'],
                                              ['neg', a.id === 'pitch' ? 'down' : a.id === 'yaw' ? 'left' : 'left']];
      for (const [slot, word] of slots) {
        const code = kb && kb[slot];
        const c = chip((code ? inp.keyLabel(code) : '+ key') + ' ', word, () => {
          inp.listen(a.id, { want: 'key', slot }, () => renderRows()); renderRows();
        }, code ? () => { const b = Object.assign({}, kb); delete b[slot];
                          if (!b.pos && !b.neg && !b.max && !b.min) inp.unbind(a.id, 'keyboard');
                          else inp.setBinding(a.id, b); renderRows(); } : null);
        c.classList.add('key');
        c.firstChild.appendChild(el('em', null, word));
        chips.appendChild(c);
      }
    } else {
      const c = chip(kb ? inp.keyLabel(kb.code) : '+ key', 'a key', () => {
        inp.listen(a.id, { want: 'key' }, () => renderRows()); renderRows();
      }, kb ? () => { inp.unbind(a.id, 'keyboard'); renderRows(); } : null);
      c.classList.add('key');
      chips.appendChild(c);
    }
    for (const b of list) {
      if (b.dev === 'keyboard') continue;
      const what = b.type === 'axis' ? 'axis ' + b.index + (b.invert ? ' ⇅' : '')
                 : b.type === 'button' ? 'btn ' + b.index
                 : 'hat ' + b.index + ' ' + (b.at > 0.9 ? '↑' : b.at < -0.9 ? '↓' : b.at.toFixed(2));
      const c = chip(devLabel(b.dev) + ' · ' + what, b.type === 'axis' ? 'tune' : 'rebind', () => {
        if (b.type === 'axis') { tuneFor = (tuneFor && tuneFor.id === a.id && tuneFor.dev === b.dev) ? null : { id: a.id, dev: b.dev }; renderRows(); }
        else { inp.listen(a.id, { want: 'gamepad' }, () => renderRows()); renderRows(); }
      }, () => { inp.unbind(a.id, b.dev); if (tuneFor && tuneFor.dev === b.dev) tuneFor = null; renderRows(); });
      c.classList.add('pad');
      chips.appendChild(c);
      // HOTAS-2: A BUTTON OR A HAT ON A STEP CAN BE A SWITCH - a maintained toggle (the Warthog's) holds its button down
      // while ON: a switch fires the step's ON end on the press and its OFF end on the release, never on the hold
      if (a.kind === 'step' && (b.type === 'button' || b.type === 'hat')) {
        const sw = el('button', 'swm' + (b.sw ? ' on' : ''), b.sw ? 'switch ✓' : 'push'); sw.type = 'button';
        sw.title = b.sw ? 'a maintained switch: ON while held, OFF on release - press for a push button'
                        : 'a push button: one step per press - press for a maintained switch (ON while held, OFF on release)';
        sw.onclick = () => { inp.setBinding(a.id, Object.assign({}, b, { sw: b.sw ? 0 : 1 })); renderRows(); };
        chips.appendChild(sw);
      }
    }
    const add = chip('+ controller', 'listen for a controller', () => {
      inp.listen(a.id, { want: 'gamepad' }, () => renderRows()); renderRows();
    });
    add.classList.add('add');
    chips.appendChild(add);
    // HOTAS-3: THE ACTION'S CURVE - every source bound to it goes through it (the chip says which: linear / smooth e)
    if (inp.curve && (a.kind === 'axis' || a.kind === 'button')) {
      const C = inp.curve(a.id), lin = !C.dead && !C.expo && C.sat === 1 && !C.inv;
      const cv = el('button', 'curveChip' + (curveFor === a.id ? ' on' : ''), lin ? 'curve · linear' : 'curve · ' + (C.expo ? 'smooth ' + C.expo.toFixed(2) : 'shaped'));
      cv.type = 'button'; cv.title = 'the curve every source of this control goes through - deadzone, expo, saturation, invert';
      cv.onclick = () => { curveFor = curveFor === a.id ? null : a.id; renderRows(); };
      chips.appendChild(cv);
    }
    r.appendChild(chips);
    const bar = el('div', 'bar'); const fill = el('i', null); bar.appendChild(fill);
    if (a.kind === 'axis' && a.lo < 0) bar.classList.add('centred');
    r.appendChild(bar);
    if (L && L.id === a.id) r.appendChild(el('div', 'prompt', promptFor(a, L.want, L.slot)));
    // tuning, under the row it belongs to
    if (tuneFor && tuneFor.id === a.id) {
      const b = list.find(x => x.dev === tuneFor.dev);
      if (b && b.type === 'axis') r.appendChild(tuneRow(a, b));
    }
    if (curveFor === a.id && inp.curve) r.appendChild(curveRow(a));
    return r;
  }
  // HOTAS-3: THE CURVE EDITOR (the classic sim one): the curve drawn, the hand's live input a dot on it; deadzone, expo,
  // saturation, invert; 'reset to default'. A centred control draws -1..1 both ways, a lever / a button 0..1
  const CW = 168, CH = 112;
  function curveRow(a) {
    const C = inp.curve(a.id), D = inp.curveDefault(a.id);
    const t = el('div', 'tune curve'); t.dataset.a = a.id;
    const cv = el('canvas', 'curveG'); cv.width = CW; cv.height = CH; cv.dataset.a = a.id;
    t.appendChild(cv);
    const box = el('div', 'curveK');
    const set = patch => { inp.setCurve(a.id, patch); renderRows(); };
    const rng = (label, lo, hi, step, key, fmt) => {
      const w = el('label', null); w.appendChild(el('span', null, label));
      const i = el('input', null); i.type = 'range'; i.min = lo; i.max = hi; i.step = step; i.value = C[key];
      const v = el('b', null, fmt(C[key]));
      i.oninput = () => { v.textContent = fmt(+i.value); const o = {}; o[key] = +i.value; inp.setCurve(a.id, o); drawCurve(cv, a); };
      i.onchange = () => { i.blur(); renderRows(); };
      w.appendChild(i); w.appendChild(v); return w;
    };
    box.appendChild(rng('deadzone', 0, 0.5, 0.01, 'dead', v => (v * 100).toFixed(0) + ' %'));
    box.appendChild(rng('expo', 0, 1, 0.05, 'expo', v => v.toFixed(2) + (v ? ' smooth' : ' linear')));
    box.appendChild(rng('saturation', 0.1, 1, 0.05, 'sat', v => (v * 100).toFixed(0) + ' %'));
    const w = el('label', null); const c = el('input', null); c.type = 'checkbox'; c.checked = !!C.inv;
    c.onchange = () => set({ inv: c.checked }); w.appendChild(c); w.appendChild(el('span', null, 'invert')); box.appendChild(w);
    const rs = el('button', 'act', 'reset to default'); rs.type = 'button';
    rs.title = 'back to this control\'s own default: ' + (D.expo ? 'smooth ' + D.expo.toFixed(2) : 'linear');
    rs.onclick = () => { inp.resetCurve(a.id); renderRows(); };
    box.appendChild(rs);
    t.appendChild(box);
    drawCurve(cv, a);
    return t;
  }
  function drawCurve(cv, a) {
    const g = cv && cv.getContext ? cv.getContext('2d') : null;
    if (!g) return;
    const centred = a.kind === 'axis' && a.lo < 0, W = cv.width, H = cv.height, m = 6;
    const X = x => m + (centred ? (x + 1) / 2 : x) * (W - 2 * m), Y = y => H - m - (centred ? (y + 1) / 2 : y) * (H - 2 * m);
    g.clearRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1;
    g.strokeRect(m + 0.5, m + 0.5, W - 2 * m - 1, H - 2 * m - 1);
    if (centred) { g.beginPath(); g.moveTo(X(0), m); g.lineTo(X(0), H - m); g.moveTo(m, Y(0)); g.lineTo(W - m, Y(0)); g.stroke(); }
    g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X(centred ? -1 : 0), Y(centred ? -1 : 0)); g.lineTo(X(1), Y(1)); g.stroke(); g.setLineDash([]);
    const lo = centred ? -1 : 0, span = (a.hi - a.lo) || 1, toU = v => (centred ? v / (a.hi || 1) : (v - a.lo) / span);
    g.strokeStyle = '#e8a25a'; g.lineWidth = 2; g.beginPath();
    for (let k = 0; k <= 64; k++) {
      const x = lo + (1 - lo) * k / 64, v = centred ? x * (a.hi || 1) : a.lo + x * span;
      const y = toU(inp.curveRun(a.id, a.kind === 'axis' ? v : x));
      if (k) g.lineTo(X(x), Y(y)); else g.moveTo(X(x), Y(y));
    }
    g.stroke();
    // the hand's live input: a dot on the curve
    const rv = inp.rawVal(a.id), x = toU(a.kind === 'axis' ? rv : rv), y = toU(inp.val(a.id));
    g.fillStyle = '#fff'; g.beginPath(); g.arc(X(Math.max(lo, Math.min(1, x))), Y(Math.max(lo, Math.min(1, y))), 3.5, 0, 2 * Math.PI); g.fill();
  }
  function tuneRow(a, b) {
    const t = el('div', 'tune');
    const set = patch => { inp.setBinding(a.id, Object.assign({}, b, patch)); renderRows(); };
    const sw = (label, get, on) => {
      const w = el('label', null); const c = el('input', null); c.type = 'checkbox'; c.checked = !!get();
      c.onchange = () => on(c.checked); w.appendChild(c); w.appendChild(el('span', null, label)); return w;
    };
    const rng = (label, lo, hi, step, get, on, fmt) => {
      const w = el('label', null); w.appendChild(el('span', null, label));
      const i = el('input', null); i.type = 'range'; i.min = lo; i.max = hi; i.step = step; i.value = get();
      const v = el('b', null, fmt(get()));
      i.oninput = () => { v.textContent = fmt(+i.value); };
      i.onchange = () => on(+i.value);
      w.appendChild(i); w.appendChild(v); return w;
    };
    const lever = a.shape === 'latch' || a.kind === 'button';   // G2480: a toe brake's axis reads like a lever
    const sel = (label, get, on) => {
      const w = el('label', null); w.appendChild(el('span', null, label));
      const s = el('select', null);
      for (const [v, l] of [[-1, '−1'], [0, '0'], [1, '+1']]) { const o = el('option', null, l); o.value = v; s.appendChild(o); }
      s.value = get(); s.onchange = () => on(+s.value); w.appendChild(s); return w;
    };
    t.appendChild(sw('invert', () => b.invert, v => set({ invert: v })));
    t.appendChild(rng('deadzone', 0, 0.3, 0.01, () => b.dead, v => set({ dead: v }), v => (v * 100).toFixed(0) + ' %'));
    // (HOTAS-3: no expo here - the curve is the action's, one for every source: the 'curve' chip)
    // G209: SENSITIVITY — full stick = this much of the control's travel. A
    // lever has no use for it (its travel IS the reading), so a latch skips it.
    if (!lever)
      t.appendChild(rng('sensitivity', 0.1, 1.5, 0.05, () => (b.gain == null ? 1 : b.gain), v => set({ gain: v }), v => (v * 100).toFixed(0) + ' %'));
    t.appendChild(sel(lever ? 'idle reads' : 'span from', () => b.lo, v => set({ lo: v })));
    t.appendChild(sel(lever ? 'full reads' : 'to', () => b.hi, v => set({ hi: v })));
    return t;
  }

  // ---- live ---------------------------------------------------------------
  let lastL = null;
  function tick() {
    if (!rafOn) return;
    rafId = requestAnimationFrame(tick);
    if (!inp || !host || host.hidden) return;
    const st = inp.state();
    // a listen that ended (the model bound something) redraws the rows
    const Lid = st.listening ? st.listening.id : null;
    if (Lid !== lastL) { lastL = Lid; renderRows(); }
    for (const a of inp.ACTIONS) {
      const r = host.querySelector('.ctlRow[data-a="' + a.id + '"] .bar i');
      if (!r) continue;
      const v = st.actions[a.id] ? st.actions[a.id].value : 0;
      if (a.kind === 'axis' && a.lo < 0) {
        const u = v / (a.hi || 1);
        r.style.left = (u < 0 ? 50 + u * 50 : 50) + '%'; r.style.width = Math.abs(u) * 50 + '%';
      } else if (a.kind === 'axis') {
        r.style.left = '0'; r.style.width = ((v - a.lo) / (a.hi - a.lo) * 100) + '%';
      } else if (a.kind === 'button') {
        r.style.left = '0'; r.style.width = (v * 100) + '%';
      } else {
        r.style.left = '0'; r.style.width = st.actions[a.id] && st.actions[a.id].fired ? '100%' : '0';
      }
    }
    for (const g in LIVE) { const lv = host.querySelector('.live[data-g="' + g + '"]'); if (lv) lv.textContent = LIVE[g](st); }
    if (curveFor) { const cv = host.querySelector('canvas.curveG'), a = inp.ACTIONS.find(x => x.id === curveFor); if (cv && a) drawCurve(cv, a); }   // HOTAS-3
    for (const dev in st.raw) {
      const m = host.querySelector('.dev[data-dev="' + dev.replace(/"/g, '\\"') + '"] .meter');
      if (!m) continue;
      const ax = st.raw[dev].axes || [];
      for (const s of m.children) {
        const i = +s.dataset.i, v = ax[i] || 0;
        s.style.setProperty('--v', (Math.abs(v) * 100).toFixed(0) + '%');
        s.classList.toggle('neg', v < -0.02);
        s.classList.toggle('on', Math.abs(v) > 0.5);
      }
    }
    if (noteT > 0 && --noteT === 0) { const n = $('ctlNote'); if (n) n.textContent = ''; }
    if (opts.who) { const w = $('ctlWho'); if (w) w.textContent = opts.who() || ''; }
  }

  // ---- doors --------------------------------------------------------------
  function open(model, o) {
    inp = model || inp || (typeof window !== 'undefined' && window.FLYDIY_INPUT) || null;
    opts = o || opts || {};
    tab = (o && o.tab) || (typeof window !== 'undefined' && window.DRIVE_MODE && window.DRIVE_MODE.on ? 'car' : tab === 'car' ? 'car' : 'plane');   // (CARS)
    build();
    if (!host || !inp) return false;
    host.hidden = false;
    tuneFor = null;
    renderDevs(); renderRows();
    inp.onChange(() => { if (!host.hidden) renderRows(); });
    if (!rafOn) { rafOn = true; rafId = requestAnimationFrame(tick); }
    return true;
  }
  function close() {
    if (!host) return;
    if (inp && inp.listening()) inp.cancelListen();
    host.hidden = true;
    rafOn = false; if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }   // REVIEW 2026-10-04: no second loop on a quick re-open
  }
  const isOpen = () => !!(host && !host.hidden);
  const toggle = (model, o) => (isOpen() ? (close(), false) : open(model, o));

  const API = { open, close, toggle, isOpen };
  if (typeof window !== 'undefined') window.INPUT_PANEL = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})();
