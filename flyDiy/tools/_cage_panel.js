// THE INSTRUMENT PANEL LAYER — the panel arc (futureDesigns/PANEL-2026-09-11.md).
//
// SESSION 2 (2026-09-11): THE FIT AS A LIST. This file owns `spec.systems`
// the way _cage_energy.js owns `spec.energy`: a view of the section, a
// column the part tree opens (`_cage_parts.js` names this global as the
// Instruments part's `panel`), the commit through GARAGE_SPEC, and the join's
// seam (`toSpec`). The core's ONE reader, genSystemsResolve (60_gen_spec.js),
// answers what the fit actually is — the tier, the player's edits, what the
// electrics can feed — and the bill it adds up to; this column shows that
// answer and never computes a second one.
//
// SESSION 3 (2026-09-11) gave this layer its geometry (below): the dials,
// the drums, the switches and the key as `edGauge_*` moving groups on the
// dash face, the painted faces on one atlas, the material factory.
// _cage_crew.js's buildPanel stays as the headless fallback.
//
// Load order: after _cage_crew.js (build.js MANIFEST.editor, _cage8.html,
// _parts_check.js — the three lists). Node-loadable with no document (GATE
// PARTS): nothing here touches the DOM at load, and the state is seeded
// lazily by whoever asks first (the crew's post runs before ours).
(() => {

const PAGE = window.CAGE_PAGE || (window.CAGE_PAGE = {});
const HAS_DOM = typeof document !== 'undefined';
const inGame = () => !!window.CAGE_IN_GAME;
const cl = o => JSON.parse(JSON.stringify(o));
const core = () => ({
  INSTR: typeof GEN_INSTR !== 'undefined' ? GEN_INSTR : null,
  ELEC: typeof GEN_ELEC !== 'undefined' ? GEN_ELEC : null,
  AV: typeof GEN_AVIONICS !== 'undefined' ? GEN_AVIONICS : null,
  TIERS: typeof GEN_SYSTEMS !== 'undefined' ? GEN_SYSTEMS : null,
  UNITS: typeof GEN_SYSTEMS_UNITS !== 'undefined' ? GEN_SYSTEMS_UNITS : { aviation: 'kt / ft / fpm', metric: 'km/h / m / m/s' },
  SIDES: typeof GEN_SYSTEMS_SIDES !== 'undefined' ? GEN_SYSTEMS_SIDES : ['pilot', 'centre'],
  resolve: typeof genSystemsResolve === 'function' ? genSystemsResolve : null,
});

// ---------------------------------------------------------------------------
// THE STATE — a view of spec.systems. Nulls are DERIVED (the tier's answer),
// exactly the spec's own contract; a list is the player's.
// ---------------------------------------------------------------------------
const SY = { fit: 'basic', units: 'aviation', items: null,  // pre-ok: a fit name, not a writer
             elec: { battery: null, alternator: null, starter: null, vac: null },
             avionics: { com: null, xpdr: null, nav: null, gps: null },
             side: 'pilot',
             look: { bezel: 'plastic', sw: 'toggle' } };   // G371: cosmetic, the panel's own (not the core's)
const LOOK_BEZEL = [['plastic', 'new black plastic'], ['metal', 'old painted metal']];
const LOOK_SW = [['toggle', 'metal toggles'], ['pushpull', 'push-pull buttons']];
// GEAR-LEVER: where the landing gear selector stands (a retracting gear's only); 'throttle' the default, absent
const LOOK_GEAR = [['throttle', 'low, beside the throttle'], ['pilot', "in front of the pilot"], ['centre', 'the panel\'s middle'], ['copilot', "the passenger's side"]];
// the build's selector: a gear that retracts (the gear layer's own test, the join's) - a hull amphibian's tricycle,
// three legs; amphibious floats (fltAmph), a quadricycle, four, and the amphibian's blue lamps
function gearLeverOf(P) {
  if (!P) return null;
  const RT = window.CAGE_GEAR_RETRACTABLE;
  const floatsAmph = +P.gearFloats > 0 && +P.fltAmph > 0;
  const retr = floatsAmph || (RT ? !!RT(P) : !!(+P.gearRetract && !+P.gearFloats && +P.s2On));
  if (!retr) return null;
  // the legs that retract, a lamp each: amphibious floats four; the ultralight monowheel one; a tricycle three; a
  // taildragger's mains two (TAIL-RETRACT: its tailwheel stays down) - the tricycle the third unit AHEAD of the mains (the
  // join's own test, off the gear layer's contacts; else the rows' stations)
  let n = 3;
  if (floatsAmph) n = 4;
  // (PERF-SLIDERS: the mains on the centreline or not is all this reads of their station - a derived read, so a drag of
  // the station does not re-run the layer that builds the dash; _cage_chain.js derived)
  else if (+P.s1On && !((window.CAGE_CHAIN && window.CAGE_CHAIN.derived) ? window.CAGE_CHAIN.derived(P, 'gearLever:mainsOffCentre', Q => +Q.s1X > 0.01) : +P.s1X > 0.01) && +P.s1Ul) n = 1;
  else {
    const cs = (window.CAGE_GEAR && window.CAGE_GEAR.contacts) || [];
    const isSingle = c => c.st && (c.st.single != null ? !!c.st.single : c.st.x <= 0.01);
    const single = cs.find(isSingle), mains = cs.filter(c => c.st && !isSingle(c));
    const trike = single && mains.length ? single.p[2] > mains.reduce((a, c) => a + c.p[2], 0) / mains.length : +P.s2Z > +P.s1Z;
    n = trike ? 3 : 2;
  }
  return { at: (SY.look && SY.look.gear) || 'throttle', n, amph: floatsAmph || !!(+P.hullOn) };
}
const lookBezel = () => (SY.look && SY.look.bezel === 'metal') ? 'bezelOld' : 'bezel';
let seeded = false;

function fromSpec(sy) {
  const s = (sy && typeof sy === 'object') ? sy : {};
  SY.fit = typeof s.fit === 'string' ? s.fit : 'basic';
  SY.units = typeof s.units === 'string' ? s.units : 'aviation';
  SY.side = typeof s.side === 'string' ? s.side : 'pilot';
  SY.items = Array.isArray(s.items) ? s.items.slice() : null;
  for (const k of Object.keys(SY.elec))
    SY.elec[k] = (s.elec && s.elec[k] != null) ? s.elec[k] : null;
  for (const k of Object.keys(SY.avionics))
    SY.avionics[k] = (s.avionics && s.avionics[k] != null) ? s.avionics[k] : null;
  // G2815: a single big display's side - in the spec only once picked (every other build keeps its bytes)
  if (s.gpsSide === 'pilot' || s.gpsSide === 'copilot') SY.gpsSide = s.gpsSide; else delete SY.gpsSide;
  // COMMS-SECTION ready 2: the ELT, in the spec only when fitted (an option, not a tier's)
  if (s.avionics && s.avionics.elt === 'fitted') SY.avionics.elt = 'fitted'; else delete SY.avionics.elt;
  SY.look = { bezel: s.look && LOOK_BEZEL.some(q => q[0] === s.look.bezel) ? s.look.bezel : 'plastic',
              sw: s.look && LOOK_SW.some(q => q[0] === s.look.sw) ? s.look.sw : 'toggle' };   // G371
  // GEAR-LEVER: the selector's place - in the spec only off its default ('throttle'), so every build keeps its bytes
  if (s.look && LOOK_GEAR.some(q => q[0] === s.look.gear) && s.look.gear !== 'throttle') SY.look.gear = s.look.gear;
  // WS-252: the battery placed by hand - in the spec only once a row is set (each key its row's), so every build keeps
  // its bytes
  { const bp = s.battPlace, o = {};
    if (bp && typeof bp === 'object') for (const k of BATT_KEYS) if (typeof bp[k] === 'number' && isFinite(bp[k])) o[k] = bp[k];
    if (Object.keys(o).length) SY.battPlace = o; else delete SY.battPlace; }
  // WS-553: the v2 layout rules - in the spec only at 2 (new builds, a card re-laid out); absent = the rules it was
  // laid out with, byte for byte
  if (s.layoutV === 2) SY.layoutV = 2; else delete SY.layoutV;
  // ...and a new build's compass-free tier (written at its birth only: every older card keeps its compass)
  if (s.noCompass === true) SY.noCompass = true; else delete SY.noCompass;
  seeded = true;
  if (panelBody) renderPanel();
}
// WHAT THE DASH HAD NO ROOM FOR (G2808): the last layout's overflow - dials, radio heads, the GPS, breakers - as
// genSystemsResolve's `noRoom` keys. Only the join's answer and the column's bill carry it; the layout itself is
// laid out from SY, which never does, so a dropped dial is offered the dash again on every build.
function noRoom() {
  const L = LAST && LAST.layout;
  return L ? (L.overflow || []).concat(L.extraOverflow || []) : [];
}
function toSpec() {
  if (!seeded) seed();
  const o = cl(SY), nr = noRoom();
  // (written when there is something; an empty list only over an earlier one, so a build that always fitted keeps
  // its bytes - garage.js's merge replaces an array whole)
  let had = false;
  try { const g = window.GARAGE_SPEC && window.GARAGE_SPEC.get && window.GARAGE_SPEC.get(); had = !!(g && g.systems && Array.isArray(g.systems.noRoom) && g.systems.noRoom.length); } catch (e) {}
  if (nr.length || had) o.noRoom = nr;
  return o;
}
// the resolved fit, as the core answers it — tier, items, electrics, radios,
// the bill, what was dropped and why. `billed`: as the join writes it, what the dash had no room for dropped (G2808)
function resolve(Pl, billed) {
  if (!seeded) seed();
  const C = core();
  if (!C.resolve) return null;
  const sy = cl(SY);
  if (billed) sy.noRoom = noRoom();
  const S = (inGame() && window.GARAGE_SPEC && window.GARAGE_SPEC.get)
    ? Object.assign({}, window.GARAGE_SPEC.get(), { systems: sy })
    : { systems: sy };
  // G2802: the lights the build has FITTED, so the breaker panel carries theirs (the cockpit binds the same list)
  const P = Pl || (window.CAGE_UI && window.CAGE_UI.P) || null;
  const lights = P && +P.lightOn ? EXT_LIGHTS.concat(INT_LIGHTS).filter(k => litFitted(P, k)) : [];
  // WS-252: a battery placed by hand reads its ring off the built aeroplane (the game's resolved spec): the garage's
  // spec is not resolved, and without rings nothing is placed (the bench: the bay, as before)
  const rings = sy.battPlace ? ringSpec() : null;
  return C.resolve(S, rings ? { lights, rings } : { lights });
}
// the built aeroplane's resolved spec (the garage's, GARAGE_SPEC.resolved), the rings a hand-placed battery snaps to
// (null on the bench, which has no garage)
function ringSpec() {
  try { const G = window.GARAGE_SPEC, RS = G && G.resolved ? G.resolved() : null; return RS && RS.cab ? RS : null; }
  catch (e) { return null; }
}

// ---- THE ELECTRICS AS TILES (ELEC-SYSTEMS) -------------------------------------------------------------------------
const ELEC_LABEL = { battery: 'battery', alternator: 'charging', starter: 'starter', vac: 'suction (the gyros)' };
const ELEC_BLURB = {
  battery: 'feeds every electric dial, the radios, the lights and the starter; its amp-hours are how long it lasts with nothing charging',
  alternator: 'the engine charges the battery and carries the bus once it turns fast enough; none and the battery only runs down',
  starter: 'the key cranks the engine off the battery; none and the prop is swung by hand',
  vac: 'what spins the vacuum gyros (attitude, heading): a venturi needs airspeed, a pump only the engine',
};
// ---- WS-252: THE BATTERY PLACED BY HAND -------------------------------------------------------------------------------
// Three rows under the battery's tiles (the user via A0, 7 Dec: "garage controls to place the battery by hand ... it must
// stay on structure the frame can bill, never floating"): spec.systems.battPlace {st, y, x}, each key only once its row
// is set. The station snaps to a frame ring (genBattPlace, the core's: the rings are known there), the frame bills the
// battery on that ring's four nodes, the starter cable runs from it, and the box is drawn where it is billed (the
// engine layer). Absent: the firewall's lower pair, centred - the line it always was. A row's × takes its key off.
const BATT_KEYS = ['st', 'y', 'x'];
const BATT_ROWS = [
  ['st', 'battery station', 'where along the fuselage: the engine bay (the firewall) back to the aft fuselage - it snaps to ' +
   'the nearest frame ring, where the frame can carry it; the starter cable runs from there to the engine', 0, 0.85, 0.01],
  ['y', 'battery height', 'on that ring, from its floor (the lower longerons) up to its deck', 0, 1, 0.05],
  ['x', 'battery side', 'across that ring: the left side, the middle or the right side', -1, 1, 0.05],
];
function range(parent, label, title, lo, hi, step, value, fmt, oninput, onchange) {
  const d = row(parent, label, title);
  const i = document.createElement('input');
  i.type = 'range'; i.min = lo; i.max = hi; i.step = step; i.value = value;
  const v = el('span', 'v', fmt(+value));
  i.oninput = () => { v.textContent = fmt(+i.value); oninput(+i.value); };
  i.onchange = () => { onchange(+i.value); };
  d.appendChild(i); d.appendChild(v);
  return { d, i, v };
}
function battSet(k, v) {
  if (!SY.battPlace || typeof SY.battPlace !== 'object') SY.battPlace = {};
  SY.battPlace[k] = v;
  // a row cleared writes null (garage.js's merge is deep: a key left out would keep its old value); all cleared, the
  // whole key null - the spec's normaliser takes nulls off, so the built aeroplane is the unplaced one again
  if (BATT_KEYS.every(q => SY.battPlace[q] == null)) SY.battPlace = null;
}
function renderBattPlace(host, R) {
  const bp = (SY.battPlace && typeof SY.battPlace === 'object') ? SY.battPlace : {};
  const RS = ringSpec(), BPf = typeof genBattPlace === 'function' ? genBattPlace : null;
  const ringOf = st => (RS && BPf) ? BPf({ systems: { battPlace: { st } } }, RS) : null;
  const part = (R.parts || []).find(q => q.key === 'battery'), pl = part && part.place;
  const fmt = {
    st: v => { const q = ringOf(v); return q ? 'ring ' + q.i + ' · ' + q.role + ' (' + q.ring.x.toFixed(2) + ' m aft)' : Math.round(v * 100) + ' % aft'; },
    y: v => v <= 0.001 ? 'on the floor' : v >= 0.999 ? 'at the deck' : Math.round(v * 100) + ' % up',
    x: v => Math.abs(v) < 0.001 ? 'in the middle' : (v < 0 ? 'left ' : 'right ') + Math.round(Math.abs(v) * 100) + ' %',
  };
  const h = el('div', 'r note', pl ? 'placed by hand: ring ' + pl.ring + ', ' + pl.role
    : bp.st != null || bp.y != null || bp.x != null ? 'placed by hand (the rings are read off the built aeroplane)'
    : 'as built: low on the firewall, in the engine bay');
  host.appendChild(h);
  for (const [k, label, title, lo, hi, step] of BATT_ROWS) {
    const set = typeof bp[k] === 'number';
    const val = set ? bp[k] : 0;                  // (as built: the firewall, the floor, the middle)
    const r = range(host, label, title, lo, hi, step, val, fmt[k], () => {}, v => { battSet(k, v); renderPanel(); commit(); });
    if (!set) r.v.textContent = 'as built · ' + fmt[k](val);
    if (set) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = '×'; b.title = 'back to as built (the row\'s key off)';
      b.onclick = () => { battSet(k, null); renderPanel(); commit(); };
      r.d.appendChild(b);
    }
  }
}
// the engine the build carries (the game's spec; the bench has none)
function elecEngine() {
  try {
    const g = inGame() && window.GARAGE_SPEC && window.GARAGE_SPEC.get ? window.GARAGE_SPEC.get() : null;
    const PP = typeof POWERPLANTS !== 'undefined' ? POWERPLANTS : null;
    return g && PP && PP[g.engine] ? Object.assign({ _key: g.engine }, PP[g.engine].engine) : null;
  } catch (e) { return null; }
}
// the steady load (A): the fitted dials and radios, plus the night's lights (nav, beacon at half, the panel lamps)
function elecLoadA(R) {
  let a = 0;
  for (const l of R.loads || []) a += +l.amps || 0;
  const LA = typeof GEN_LIGHT_AMPS !== 'undefined' ? GEN_LIGHT_AMPS : {};
  let night = 0;
  for (const b of R.breakers || []) if (b.group === 'lights') for (const k of b.feeds) if (k !== 'land' && k !== 'taxi')
    night += (LA[k] || 0) * (k === 'beacon' ? 0.5 : 1);
  return { day: a, night: a + night };
}
function tileRow(parent, label, blurb, opts, cur, onPick) {
  const h = el('div', 'dfRowH'); h.appendChild(el('span', null, label)); const em = el('em', null, blurb); em.title = blurb;
  h.appendChild(em); parent.appendChild(h);
  const g = el('div', 'dfGrid');
  for (const o of opts) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'dfTile' + (o.v === cur ? ' on' : '');
    b.title = o.note || '';
    b.appendChild(el('span', null, o.name));
    if (o.sub) { const sm = el('small', 'dfTech', o.sub); sm.style.color = 'var(--ed-faint, #8a8f98)'; b.appendChild(sm); }
    if (o.mark) { const sm = el('small', 'dfTech', o.mark); b.appendChild(sm); }
    b.addEventListener('click', () => { if (o.v !== cur) onPick(o.v); });
    g.appendChild(b);
  }
  parent.appendChild(g);
}
function renderElecTiles(host, C, R, RB) {
  const E = C.ELEC, SETS = typeof GEN_ELEC_SETS !== 'undefined' ? GEN_ELEC_SETS : null;
  const eng = elecEngine();
  const sug = eng && typeof genElecSetOf === 'function' ? genElecSetOf(eng, eng._key) : null;
  // the engine's set as rows: what each part's tiles mark "for this engine" (the 912 / two-stroke charging row per the
  // engine; 'none' an engine whose aeroplanes were built with no electrics)
  const want = !sug || !sug.set ? null : sug.set === 'none' ? { battery: 'none', alternator: 'none', starter: 'none' }
    : SETS && SETS[sug.set] ? { battery: SETS[sug.set].battery, starter: SETS[sug.set].starter,
      alternator: sug.alternator || SETS[sug.set].alternator } : null;
  // the system on one line: what it holds, what it charges, what it feeds, how long the battery lasts alone
  const L = elecLoadA(RB);
  const sumKg = (RB.rows || []).filter(r => r.group === 'elec').reduce((a, r) => a + r.kg, 0);
  const line = !RB.hasBus ? (RB.altA ? 'an alternator and no battery: it never comes on line, nothing electric is fed' : 'no electrics: nothing electric works, the prop is swung by hand')
    : !(RB.battAh > 0) ? 'no battery: ' + RB.altA + ' A from the generator above its cut-in only · load ' + L.day.toFixed(1) + ' A by day, ' + L.night.toFixed(1) + ' A at night'
    : RB.battAh + ' Ah battery · ' + (RB.altA ? RB.altA + ' A charging' : 'nothing charging') + ' · load ' + L.day.toFixed(1) +
      ' A by day, ' + L.night.toFixed(1) + ' A at night · on the battery alone ~' +
      (L.night > 0 ? (RB.battAh * 0.8 / L.night).toFixed(1) + ' h' : 'unlimited') + ' (to 20 %)' +
      (RB.altA && RB.altA < L.night ? ' · the generator cannot carry the night load' : '');
  const sl = el('div', 'r note', line + ' · ' + fmtKg(sumKg) + ' of electrics');
  sl.title = 'the bus in flight (31_elec.js): the battery runs the loads down when nothing charges; the generator carries ' +
    'them and charges the battery above its cut-in; the volt/ammeter reads it, and the flight screen warns LOW VOLTS / NOT CHARGING';
  host.appendChild(sl);
  // the engine's set: said, marked on the tiles below, fitted in one press - never applied by itself
  if (sug) {
    const r = el('div', 'r note', sug.why);
    host.appendChild(r);
    if (want && !(R.elec.battery === want.battery && R.elec.alternator === want.alternator && R.elec.starter === want.starter)) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'wide';
      const kg = E.battery[want.battery].kg + E.alternator[want.alternator].kg + E.starter[want.starter].kg;
      b.textContent = sug.set === 'none' ? 'take the electrics off, as built (no battery, no generator, no starter)'
        : 'fit the engine\'s set: ' + [E.battery[want.battery].name, E.alternator[want.alternator].name, E.starter[want.starter].name].join(', ') + ' (' + fmtKg(kg) + ')';
      b.title = 'writes the battery, the charging and the starter marked "for this engine" below; the suction stays as it is';
      b.onclick = () => { makeCustom(); SY.elec.battery = want.battery; SY.elec.alternator = want.alternator; SY.elec.starter = want.starter; renderPanel(); commit(); };
      host.appendChild(b);
    }
  }
  // one row of tiles per component
  for (const k of ['battery', 'alternator', 'starter', 'vac']) {
    const tab = E[k];
    const opts = Object.keys(tab).map(q => {
      const r = tab[q];
      const fig = k === 'battery' ? (r.Ah ? r.Ah + ' Ah' : '') : k === 'alternator' ? (r.A ? r.A + ' A' : '') : k === 'starter' ? (r.amps ? r.amps + ' A crank' : '') : '';
      return { v: q, name: r.name, note: r.note || '', sub: r.kg ? [fig, fmtKg(r.kg), fmtCr(r.price)].filter(Boolean).join(' · ') : '0 kg',
               mark: want && want[k] === q ? 'for this engine' : null };
    });
    tileRow(host, ELEC_LABEL[k] || k, ELEC_BLURB[k] || '', opts, R.elec[k], v => { makeCustom(); SY.elec[k] = v; renderPanel(); commit(); });
    if (k === 'battery' && R.elec.battery !== 'none') renderBattPlace(host, R);
  }
  // THE REFUSALS, here where the electrics are set: dials and radios dead for want of a battery, parts billed that can
  // never work, lights with no power (the top bar's triangle says the last one too)
  const said = [];
  const dead = (RB.dropped || []).filter(d => d.why === 'no battery').map(d => (C.INSTR[d.key] && C.INSTR[d.key].name) || d.key);
  if (dead.length) said.push('not fitted, no battery to feed them: ' + dead.join(', '));
  for (const w of RB.warnings || []) said.push(w.why);
  try {
    const W = window.CAGE_LIGHT_WARNINGS, P = window.CAGE_UI && window.CAGE_UI.P;
    if (W && P) for (const w of W(P, RB, null)) if (w.key === 'power') said.push(w.text);
  } catch (e) {}
  for (const t of said) { const d = el('div', 'r note', t); d.style.color = '#e08a5a'; host.appendChild(d); }
}
// the bench remembers its fit across reloads, as the energy panel does; the
// game seeds from the spec and never from this
const LSKEY = () => 'cagePanel:' + (typeof location !== 'undefined' ? location.pathname : '');
function loadPrefs() {
  if (inGame() || typeof localStorage === 'undefined') return false;
  try {
    const j = JSON.parse(localStorage.getItem(LSKEY()) || 'null');
    if (j && typeof j === 'object' && typeof j.fit === 'string') { fromSpec(j); return true; }
  } catch (e) {}
  return false;
}
function savePrefs() {
  if (inGame() || typeof localStorage === 'undefined') return;
  try { localStorage.setItem(LSKEY(), JSON.stringify(toSpecRaw())); } catch (e) {}
}
const toSpecRaw = () => cl(SY);
function seed() {
  if (seeded) return;
  if (inGame() && window.GARAGE_SPEC && window.GARAGE_SPEC.get) {
    try { fromSpec(window.GARAGE_SPEC.get().systems); } catch (e) {}
  }
  if (!seeded && !loadPrefs()) fromSpec(null);
}

// ---------------------------------------------------------------------------
// COMMIT — the spec is the owner
// ---------------------------------------------------------------------------
function commit() {
  savePrefs();
  if (!inGame()) {                       // the bench: redraw the dash's dials
    if (window.CAGE_UI && window.CAGE_UI.build) try { window.CAGE_UI.build(); } catch (e) {}
    return;
  }
  const G = window.GARAGE_SPEC;
  if (!G || !G.update) return;
  // one door: update merges `systems` (objects deep, the list whole, a null
  // written on purpose survives) and puts the aeroplane back on the stand
  try { G.update({ systems: toSpecRaw() }); } catch (e) { console.error('instruments:', e); }
  // THE DASH REDRAWS ITS DIALS (the crew layer draws the resolved list
  // during the editor's build, not on a spec update — the tanks relayout
  // themselves, a dial is part of the cage's own post chain)
  if (window.CAGE_UI && window.CAGE_UI.build) try { window.CAGE_UI.build(); } catch (e) {}
  // WS-553 (the noRoom fix): the update above carried no `noRoom` (toSpecRaw), so the aeroplane stood billed with the
  // PREVIOUS layout's - a dial that just stopped fitting weighed and drew amps until the next sync. The dash has now
  // been laid out from this fit: when what it could not hold differs from what the spec carries, the spec is told
  // (one more update, only on such a change; an empty list over none writes nothing, so a build keeps its bytes)
  try {
    const nr = noRoom(), g = G.get && G.get();
    const had = g && g.systems && Array.isArray(g.systems.noRoom) ? g.systems.noRoom : [];
    if (nr.slice().sort().join('|') !== had.slice().sort().join('|')) G.update({ systems: { noRoom: nr } });
  } catch (e) { console.error('instruments (noRoom):', e); }
}
// an edit to the list, the electrics or the radios makes the fit CUSTOM with
// every field explicit — the tier is a preset, not a live rule; a tier pick
// puts everything back to derived
function makeCustom() {
  if (SY.fit === 'custom' && SY.items) return;
  const r = resolve();
  SY.fit = 'custom';
  if (r) {
    if (!SY.items) SY.items = r.items.slice();
    for (const k of Object.keys(SY.elec)) if (SY.elec[k] == null) SY.elec[k] = r.elec[k];
    for (const k of Object.keys(SY.avionics)) if (SY.avionics[k] == null) SY.avionics[k] = r.avionics[k];
  }
}
function pickTier(t) {
  SY.fit = t;
  if (t !== 'custom') {
    SY.items = null;
    for (const k of Object.keys(SY.elec)) SY.elec[k] = null;
    for (const k of Object.keys(SY.avionics)) if (k !== 'elt') SY.avionics[k] = null;   // (no tier carries an ELT: it stays)
  } else makeCustom();
}

// ---------------------------------------------------------------------------
// THE COLUMN
// ---------------------------------------------------------------------------
let panel = null, panelBody = null, panelWrap = null;
const el = (tag, cls, txt) => {
  const d = document.createElement(tag);
  if (cls) d.className = cls;
  if (txt != null) d.textContent = txt;
  return d;
};
function row(parent, label, title) {
  const d = el('div', 'r');
  const k = el('span', 'k', label); k.title = title || label;
  d.appendChild(k); parent.appendChild(d);
  return d;
}
function select(parent, label, title, options, value, onchange) {
  const d = row(parent, label, title);
  const s = document.createElement('select');
  for (const [v, name] of options) {
    const o = document.createElement('option');
    o.value = v; o.textContent = name;
    if (v === String(value)) o.selected = true;
    s.appendChild(o);
  }
  s.onchange = () => onchange(s.value);
  d.appendChild(s);
  return s;
}
function fold(parent, name, open) {
  const det = document.createElement('details');
  det.open = !!open;
  const sum = document.createElement('summary');
  sum.textContent = name;
  det.appendChild(sum);
  parent.appendChild(det);
  return det;
}
function mountPanel() {
  if (panel || !HAS_DOM) return;
  const ui = document.getElementById('cgUi') || document.getElementById('ui');
  if (!ui) return;
  panel = document.createElement('details');
  panel.dataset.g = 'instruments';
  panel.open = true;
  panel.innerHTML = '<summary>instruments</summary>';
  panelBody = document.createElement('div');
  panel.appendChild(panelBody);
  const en = ui.querySelector('details[data-g="energy"]');
  if (en && en.nextSibling) ui.insertBefore(panel, en.nextSibling); else ui.appendChild(panel);
}
// the part tree's door (editor.js asks for the element and appends it —
// the energy panel's shape, G183)
function panelElement() {
  if (!HAS_DOM) return null;
  if (!panel) mountPanel();
  if (panel && panelBody && !panelBody.firstChild) renderPanel();
  if (panel) {
    const s = panel.querySelector(':scope > summary');
    if (s) { s.style.display = 'none'; panel.open = true; }
  }
  if (panel && !panelWrap) {
    panelWrap = document.createElement('div');
    panelWrap.className = 'edRoot';
  }
  if (panelWrap && panel && panel.parentNode !== panelWrap) panelWrap.appendChild(panel);
  return panelWrap;
}
const fmtKg = x => (x >= 10 ? x.toFixed(1) : x.toFixed(2)) + ' kg';
const fmtCr = x => Math.round(x).toLocaleString('en') + ' cr';

function renderPanel() {
  if (!panelBody) return;
  if (!seeded) seed();
  const C = core(), B = panelBody;
  B.innerHTML = '';
  if (!C.INSTR || !C.TIERS || !C.resolve) {
    B.appendChild(el('div', 'r', 'the core (flight_core.js) is not loaded — no catalogue'));
    return;
  }
  // R: the fit as chosen (the selects); RB: as carried and billed - what the dash had no room for dropped (G2808)
  const R = resolve(), RB = resolve(null, true) || R;

  // ---- the tier, the units, the side --------------------------------------
  select(B, 'fit', 'a tier presets the list, the electrics and the radios; ' +
    'any edit below makes it custom',
    Object.keys(C.TIERS).map(k => [k, C.TIERS[k].name]), R.tier,
    v => { pickTier(v); renderPanel(); commit(); });
  select(B, 'units', 'what the dial faces are painted in (per build)',
    Object.keys(C.UNITS).map(k => [k, C.UNITS[k]]), R.units,
    v => { SY.units = v; renderPanel(); commit(); });
  select(B, 'side', 'which side of the dash the flight instruments are built in front of',
    C.SIDES.map(k => [k, k]), R.side,
    v => { SY.side = v; renderPanel(); commit(); });
  // WS-553: RE-LAY OUT WITH THE NEW RULES - a card laid out before them keeps its dash until asked (the user's own
  // saves are never moved by an update); the press writes layoutV 2 and moves things only: what is fitted, and so the
  // mass, stays (A0, 23 Dec - the compass too: untick it below)
  if (SY.layoutV !== 2) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'wide';
    b.textContent = 're-lay out the dash with the new rules';
    b.title = 'the screens first, then the switches in small groups along the bottom (the flaps by the pilot\'s hand), ' +
      'then the dials: the flight group before the pilot, the engine and the radios on the passenger\'s side; a wide ' +
      'board in two clusters. Nothing is added or taken off';
    b.onclick = () => { SY.layoutV = 2; renderPanel(); commit(); };
    B.appendChild(b);
  }
  // ---- the looks (G371): what the hardware is made of, no bill ------------
  const looks = fold(B, 'looks', true);
  select(looks, 'dial bezels', 'the clamp ring round every dial: moulded black plastic, or alloy ' +
    'painted long ago — matte, and it chips at the edge as the aeroplane ages',
    LOOK_BEZEL, SY.look.bezel, v => { SY.look.bezel = v; renderPanel(); commit(); });
  select(looks, 'light switches', 'the on/off switches of the light row: plated toggles, or knurled ' +
    'push-pull knobs that stand out when on',
    LOOK_SW, SY.look.sw, v => { SY.look.sw = v; renderPanel(); commit(); });
  // GEAR-LEVER: the selector's place, shown on a build whose gear retracts
  if (gearLeverOf((window.CAGE_UI && window.CAGE_UI.P) || null))
    select(looks, 'gear selector', 'where the landing gear lever and its lamps stand: low beside the throttle (an ' +
      'Arrow\'s), in front of the pilot, in the middle, or on the passenger\'s side - always on the panel',
      LOOK_GEAR, SY.look.gear || 'throttle', v => { if (v === 'throttle') delete SY.look.gear; else SY.look.gear = v; renderPanel(); commit(); });

  // ---- the dials -----------------------------------------------------------
  const dials = fold(B, 'dials · ' + RB.items.length + ' fitted', true);
  const fitted = new Set(RB.items);
  const wanted = new Set(SY.items || (C.TIERS[R.tier].items || C.TIERS.basic.items).filter(k => !(SY.noCompass === true && k === 'compass')));   // (WS-553: a new build's tier carries no compass)
  const dropped = {};
  for (const d of RB.dropped) dropped[d.key] = d.why;
  for (const k of Object.keys(C.INSTR)) {
    const r = C.INSTR[k];
    const d = row(dials, r.name, (r.note || '') + (r.power !== 'none' ? ' · needs ' +
      (r.power === 'elec' ? 'a battery' : 'suction') : ''));
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = wanted.has(k);
    cb.onchange = () => {
      makeCustom();
      const set = new Set(SY.items || []);
      if (cb.checked) set.add(k); else set.delete(k);
      SY.items = Object.keys(C.INSTR).filter(q => set.has(q));
      renderPanel(); commit();
    };
    d.appendChild(cb);
    const v = el('span', 'v', dropped[k] ? 'dead — ' + dropped[k]
      : (fitted.has(k) ? fmtCr(r.price) + ' · ' + fmtKg(r.kg) : ''));
    if (dropped[k]) v.classList.add('bad');
    d.appendChild(v);
  }

  // ---- the electrics --------------------------------------------------------
  // ELEC-SYSTEMS (9 Nov; futureDesigns/ELEC-SYSTEMS-2026-11.md; the user: "Where do we set that? ... If we need to manage
  // that, we need to manage that well"). TILES, not drop-downs: the class (a step the engine suggests, never applies),
  // then one row of tiles per component, the system's numbers on one line, and every refusal said here in red.
  const elec = fold(B, 'electrics' + (!R.hasBus ? (R.altA ? ' · dead (an alternator, no battery)' : ' · none (hand-propped)')
    : !(R.battAh > 0) ? ' · no battery, ' + R.altA + ' A generator'
    : ' · ' + R.battAh + ' Ah' + (R.altA ? ', ' + R.altA + ' A charging' : ', no charging')), true);
  renderElecTiles(elec, C, R, RB);
  // G2802 (AVIONICS-GPS phase 2): WHAT IS BOLTED IN, AND WHERE - the electrics rows as the parts the aeroplane
  // carries (genSystemsResolve's parts: the engine bay draws the battery, the generator and the starter from these;
  // the dash draws the breakers), each at the frame station it is billed on
  const lay = LAST && LAST.layout;
  if (R.parts && R.parts.length) {
    const AT = { firewallLow: 'on the firewall, low (the engine bay)', engine: 'on the engine\'s accessory case',
                 panel: 'behind the dash', ring: 'placed by hand' };
    const inst = row(elec, 'installed', 'each part where the aeroplane carries it, and what it weighs there');
    inst.appendChild(el('span', 'v', R.parts.length + ' parts'));
    for (const q of R.parts) {
      const at = q.place ? 'placed by hand: ring ' + q.place.ring + ', ' + q.place.role : (AT[q.at] || q.at);   // WS-252
      const d = row(elec, '   ' + q.name, at);
      d.appendChild(el('span', 'v', fmtKg(q.kg) + ' · ' + at));
    }
  }
  if (R.breakers && R.breakers.length) {
    const lost = lay && lay.extraOverflow ? lay.extraOverflow.filter(x => /^breaker:/.test(x)) : [];
    const d = row(elec, 'breakers', 'a push-to-reset breaker per circuit, on the dash: pull one in flight and ' +
      'what it feeds goes dark; one that pops out was overloaded');
    d.appendChild(el('span', 'v', RB.breakers.map(b => (CB_LABEL[b.key] || b.key) + ' ' + b.A).join(' · ') +
      (lost.length ? ' — ' + lost.length + ' with no room on the dash (not fitted, not billed)' : '')));
    if (lost.length) d.lastChild.style.color = '#e08a5a';
  }

  // ---- the radios -------------------------------------------------------------
  const av = fold(B, 'radios', true);
  const avLabel = { com: 'COM', xpdr: 'transponder', nav: 'NAV', gps: 'GPS', elt: 'ELT' };
  for (const k of Object.keys(C.AV)) {
    const tab = C.AV[k];
    select(av, avLabel[k] || k, Object.keys(tab).map(q => tab[q].note ? q + ': ' + tab[q].note : q).join('\n'),
      Object.keys(tab).map(q => [q, tab[q].name + (tab[q].kg ? ' · ' + fmtKg(tab[q].kg) + ' · ' + fmtCr(tab[q].price) : '') +
        (tab[q].later ? ' — declared, not drawn yet' : '')]),
      R.avionics[k] || 'none', v => { makeCustom(); SY.avionics[k] = v; renderPanel(); commit(); });   // (the ELT: absent = none)
  }
  // G2815: a single 10 in display - in front of the pilot or of the passenger beside him
  if (R.avionics.gps === 'flat')
    select(av, 'display side', 'which seat the one 10 in display stands in front of (a pair puts the PFD in front of the ' +
      'pilot and the MFD beside it)', [['pilot', 'in front of the pilot'], ['copilot', 'in front of the passenger']],
      R.avionics.gpsSide || 'pilot', v => { SY.gpsSide = v; renderPanel(); commit(); });
  // G2803: where the GPS went - on the plate, in its cradle on the glareshield, or nowhere (named, not drawn)
  if (R.avionics.gps !== 'none') {
    const lay2 = LAST && LAST.layout;
    const pair = R.avionics.gps === 'flatPair';
    for (const k of pair ? ['gps', 'gps2'] : ['gps']) {
      const S = lay2 && lay2.screens ? lay2.screens.find(q => q.k === k) : null;
      const d = row(av, pair ? (k === 'gps' ? 'PFD on the dash' : 'MFD on the dash') : 'GPS on the dash',
        pair && k === 'gps2' ? 'the MFD: the moving map with the engine strip down its left, on the avionics bus behind its breaker'
          : 'the moving map: the island, your track, the next waypoint and the ground speed, alive on the avionics bus behind its breaker');
      const line = S && S.line === 'centre' ? 'beside the PFD' : S && S.line === 'copilot' ? 'in front of the passenger' : 'in front of the pilot';
      d.appendChild(el('span', 'v', S ? (S.coaming ? 'in a cradle on the glareshield' : S.side ? 'on a side arm, on the right wall' : 'on the panel, ' + line)
        : (lay2 ? 'no room on this dash — not fitted, not billed' : '…')));
      if (lay2 && !S) d.lastChild.style.color = '#e08a5a';
    }
  }

  // ---- the bill ----------------------------------------------------------------
  const bill = fold(B, 'the bill · ' + fmtKg(RB.kg) + ' · ' + fmtCr(RB.price), false);
  const groups = [['panel', 'instruments'], ['elec', 'electrics'], ['avionics', 'radios']];
  for (const [g, name] of groups) {
    const rows = RB.rows.filter(r => r.group === g);
    if (!rows.length) continue;
    const sum = RB.bill[g];
    const h = row(bill, name, '');
    h.appendChild(el('span', 'v', fmtKg(sum.kg) + ' · ' + fmtCr(sum.price)));
    for (const r of rows) {
      // G3737: a line of the group above, in the sub-row grammar (the
      // leading spaces this used to indent with collapse in HTML)
      const d = row(bill, r.name, r.key);
      d.classList.add('dial');
      d.appendChild(el('span', 'v', fmtKg(r.kg) + ' · ' + fmtCr(r.price)));
    }
  }
  if (RB.dropped.length) {
    const d = row(bill, 'not fitted', 'items this build cannot feed, or the dash has no room for — they bill nothing');
    d.appendChild(el('span', 'v', RB.dropped.map(x => (C.INSTR[x.key] ? C.INSTR[x.key].name : x.key) +
      ' (' + x.why + ')').join(', ')));
  }
  if (RB.loads.length) {
    const amps = RB.loads.reduce((a, l) => a + l.amps, 0);
    const d = row(bill, 'bus load', 'the continuous draw of everything fitted, at 12 V');
    d.appendChild(el('span', 'v', amps.toFixed(1) + ' A' +
      (R.altA ? ' of ' + R.altA + ' A' : '') + (R.battAh ? ' · ' + R.battAh + ' Ah' : '')));
  }
}

// ---------------------------------------------------------------------------
// THE HOOKS
// ---------------------------------------------------------------------------
const prevPost = PAGE.post;
PAGE.post = ctx => {
  if (prevPost) prevPost(ctx);
  if (!seeded) seed();
  if (HAS_DOM && !inGame()) { mountPanel(); if (panelBody) renderPanel(); }
  if (ctx && ctx.stat) {
    const R = resolve();
    if (R) ctx.stat.textContent += '  ·  fit: ' + R.tier + ', ' + R.items.length + ' dials' +
      (R.dropped.length ? ', ' + R.dropped.length + ' dead' : '');
  }
};
// a preset or a reset on the bench is a new aeroplane: it gets the file's fit
const prevLoad = PAGE.load;
PAGE.load = spec => {
  if (prevLoad) try { prevLoad(spec); } catch (e) {}
  if (!inGame()) fromSpec(spec && spec.systems);
};

// ===========================================================================
// SESSION 3 — THE GEOMETRY: the dials on the dash face, the switch row, the
// painted faces. Built INTO the crew layer's group (the crew calls `build`
// where its own buildPanel used to run, with the anchors it measured), so
// the crew's disposal covers it and a click lands in the crew's layer with
// an `edGauge_*` name the editor maps to the Instruments part.
//
// EVERY MOVING PIECE IS A NAMED GROUP on the crew's `movingAt` contract:
// `edGauge_<key>_<hand>` with {pivot, axis, drive, sgn, k, law, ...} in
// CAGE_PANEL.moving — the join lifts them by name (session 4), app.js turns
// them by the laws _panel_gen publishes. Pivots and axes are in the CAGE
// frame here; the join walks them into the model's.
//
// THE FACES ARE ONE ATLAS (PANEL_GEN.paintAtlas → a CanvasTexture) on ONE
// material, `CAGE_PANEL.material('faces')`, emissive over the same map so
// the instrument light (LIGHTS.instr, the `li_instr` dimmer) backlights the
// printing and nothing else. Never repainted per frame: the attitude ball
// and the compass card are GEOMETRY that turns. `userData.panelSet` is the
// join's bucket key (a face quad must never merge into a colour bucket, or
// its uv is lost — the G182 rule, fourth time).
// ===========================================================================
const PG = () => window.PANEL_GEN;
const KIT = () => window.GEAR_KIT;
// THE LAYER'S MATERIAL TABLE, declared like every layer's so GATE SKINMAT
// can check it against AERO_HARD.panel in both directions. `face` is null
// there: it is the atlas material, not a finish.
const MAT = {
  bezel:  { col: 0x2a2d33, rough: 0.55, metal: 0.10 },   // the painted clamp ring
  bezelOld: { col: 0x34342f, rough: 0.85, metal: 0.15 }, // G371: old painted alloy — matte, worn at the edge
  needle: { col: 0xe8e4d8, rough: 0.60, metal: 0.00 },   // painted alloy
  hub:    { col: 0x1c1e22, rough: 0.50, metal: 0.30 },
  symbol: { col: 0xf0a030, rough: 0.55, metal: 0.00 },   // the AI / TC aeroplane
  ball:   { col: 0x101214, rough: 0.30, metal: 0.00 },   // the inclinometer ball
  plate:  { col: 0x2b2e34, rough: 0.70, metal: 0.10 },   // the switch row's base
  lever:  { col: 0xd8dde3, rough: 0.12, metal: 0.95 },   // a toggle's bat — the library's plated steel
  screw:  { col: 0xc4c9cf, rough: 0.30, metal: 0.90 },   // the instruments' mounting screws
  knob:   { col: 0x24262b, rough: 0.55, metal: 0.00 },   // a dimmer's knob
  rocker: { col: 0xe9e5dc, rough: 0.60, metal: 0.00 },   // a master rocker
  key:    { col: 0xc9b47a, rough: 0.35, metal: 0.85 },   // brass
  barrel: { col: 0xd8dde3, rough: 0.12, metal: 0.95 },   // the lock's escutcheon and barrel — plated
  bowl:   { col: 0x2a2d33, rough: 0.35, metal: 0.10 },   // the compass bowl
  // the hardware kit's own flat materials (tools/panel_table.py): the
  // pack's GRAY grip, its red guard / cap, its amber lens
  grip:   { col: 0x3a3e46, rough: 0.45, metal: 0.00 },
  cap:    { col: 0xb0281e, rough: 0.40, metal: 0.00 },
  amber:  { col: 0xffb040, rough: 0.30, metal: 0.00 },
  green:  { col: 0x3fc060, rough: 0.30, metal: 0.00 },   // SKIS: the wheel-skis' DOWN lens
  face:   { col: 0x101214, rough: 0.85, metal: 0.00 },   // the atlas (no finish)
};
const matCache = {};
function matFor(name) {
  if (matCache[name]) return matCache[name];
  const A = window.AEROSKIN;
  let m = null;
  if (name !== 'face' && A && A.aeroHardMat)
    m = A.aeroHardMat(THREE, 'panel', name, MAT[name].col, { side: THREE.FrontSide, inside: 1,
      // G371: the old bezel is the trim finish dialled — rougher, its grain
      // up, ageing 2.4x so the ring's edge chips under the wear macros
      ...(name === 'bezelOld' ? { roughK: 1.8, nrmK: 1.4, wearK: 2.4 } : {}) });
  if (!m) m = new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / instrument panel / hardware fallback' }, color: MAT[name].col, roughness: MAT[name].rough,
                                               metalness: MAT[name].metal, side: THREE.FrontSide });
  return (matCache[name] = m);
}
// THE ATLAS AND ITS MATERIAL. One canvas, painted once per (fit, units,
// scale) signature; the texture is uploaded on `needsUpdate` only then.
let atlasCv = null, atlasTex = null, atlasSig = null, facesMat = null;
function atlas() {
  if (!atlasCv) {
    atlasCv = document.createElement('canvas');
    atlasCv.width = PG().ATLAS_W; atlasCv.height = PG().ATLAS_H;
  }
  return atlasCv;
}
// DASH (A0 31 Dec, Perf's dose test on the 1060: its 3 GB at the limit): ?dash=half on the Retro, Potato and Laptop presets -
// the faces' texture at HALF the atlas (2048x1024, 10.7 MiB on the card with its mips, not 42.7). The atlas is still PAINTED at
// its size (the painters' slots, the posts' irradiance in the alpha, are pixels of it), then drawn down into this canvas
// at each upload; the UVs are fractions of the atlas, so nothing else moves. OFF by default and on every other preset.
// (read at the first faces material, not at this file's load: the graphics settings may come after it)
const DASH = { asked: false, preset: undefined, on: false, cv: null, draws: 0, mb: null };
function dashRead() {
  if (DASH.preset !== undefined) return DASH.on;
  try {
    DASH.asked = typeof location !== 'undefined' && /[?&]dash=half(&|$)/.test(location.search || '');
    DASH.preset = (typeof window !== 'undefined' && window.GFX && window.GFX.get) ? (window.GFX.get().preset || null) : null;
  } catch (e) { DASH.asked = false; DASH.preset = null; }
  DASH.on = DASH.asked && ['retro', 'potato', 'laptop'].indexOf(DASH.preset) >= 0;
  return DASH.on;
}
if (typeof window !== 'undefined') window.CAGE_PANEL_DASH = DASH;
const atlasMB = (w, h) => +(w * h * 4 * 4 / 3 / 1048576).toFixed(1);   // RGBA8 with its mips, MiB
// what the texture shows: the atlas itself, or (DASH) the atlas drawn down to half
function atlasShown() {
  const cv = atlas();
  if (!dashRead()) return cv;
  if (!DASH.cv) { DASH.cv = document.createElement('canvas'); DASH.cv.width = cv.width >> 1; DASH.cv.height = cv.height >> 1;
    DASH.mb = [atlasMB(cv.width, cv.height), atlasMB(DASH.cv.width, DASH.cv.height)]; }
  return DASH.cv;
}
// the atlas was painted: the half copy follows before the upload (a no-op without DASH)
function atlasDown() {
  if (!DASH.on || !DASH.cv || !atlasCv) return;
  const g = DASH.cv.getContext('2d');
  g.clearRect(0, 0, DASH.cv.width, DASH.cv.height);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(atlasCv, 0, 0, DASH.cv.width, DASH.cv.height);
  DASH.draws++;
}
function facesMaterial() {
  if (facesMat) return facesMat;
  const cv = atlasShown();
  atlasDown();
  atlasTex = new THREE.CanvasTexture(cv);
  atlasTex.colorSpace = THREE.SRGBColorSpace;
  // G442.2 (A3, the playtest: "the numerals are blurred, not HD"): the card's
  // full anisotropy (16 on this class of card; the plate is read at 25-40
  // deg from the eye and 8 taps smeared the numerals along the tilt)
  atlasTex.anisotropy = (typeof window !== 'undefined' && window.FLYDIY_ANISO) || 16;
  atlasTex.flipY = true;
  // THE FACE IS LIT, NOT GLOWING (G298): no emissiveMap. The atlas's alpha
  // carries the posts' irradiance (_panel_gen.js postIrradiance); the hook
  // below reads it off the sampled map, restores an opaque face, and adds
  // albedo x irradiance x the dimmer (emissiveIntensity, driven exactly as
  // before by the editor's faceDim and the flight's CK.glow) in the warm
  // colour of a tungsten post. Module-level hook: its source is r128's
  // program cache key.
  facesMat = new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / instrument panel / gauge faces' },
    map: atlasTex, color: 0xffffff, roughness: 0.85, metalness: 0,
    emissive: new THREE.Color(0xffc47a), emissiveIntensity: 0,  // pre-ok: 0 here; CK.glow drives it x P
    side: THREE.FrontSide });
  facesMat.onBeforeCompile = FACES_HOOK;
  facesMat.userData.aeroskin = 1;          // never the grey understudy
  facesMat.userData.panelSet = 'faces';    // the join's bucket key
  facesMat.userData.inside = 1;
  return facesMat;
}
// THE NEEDLES ARE LIT BY THE POSTS TOO (G305, the user: "the needles
// should be lit by the posts too"): a white-painted hand takes the same
// warm light, at the strength the posts throw where it points — the law
// (`postIrrAt`) sampled at the hand's own angle, three-quarters out. ONE
// material per HAND (a clone each), so each glows by its own angle: in the
// editor at the rest reading, in flight every frame in CK.pose. Bucketed
// `panelSet: 'needle'` so the join keeps the hands off the hardware and
// app.js rebuilds them through `material('needle')`.
let needleMat = null;
function needleMaterial() {
  if (needleMat) return needleMat;
  needleMat = new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / instrument panel / needles' }, color: 0xf2efe6, roughness: 0.55, metalness: 0,
    emissive: new THREE.Color(0xffc47a), emissiveIntensity: 0, side: THREE.FrontSide });  // pre-ok: 0 here; cockpit.js drives it x P
  needleMat.userData.aeroskin = 1;
  needleMat.userData.panelSet = 'needle';
  needleMat.userData.inside = 1;
  return needleMat;
}
const NEEDLE_R = 0.75;                     // where along the hand the light is read
function needleAt(g, deg, dim) {
  const m = needleMaterial().clone();
  m.userData = Object.assign({}, needleMaterial().userData);
  const G = PG();
  m.emissiveIntensity = dim * 0.9 * (G.postIrrAt ? G.postIrrAt(deg, NEEDLE_R) : 1);  // pre-ok: the cage's needle drive (garage); in flight cockpit.js drives it x P
  return m;
}
// G442.2: THE FACE IS SAMPLED SHARP. A 79 mm face is 512 px in the atlas
// (6.5 px/mm) and reads at ~3 px/mm from the eye: the mip chain picks level
// 1, a box-filtered half, and the numerals go soft ("not HD"). A mip bias of
// -1 on the face's own sample keeps level 0 up to twice the screen density
// (the anisotropic taps above keep it from shimmering); memory unchanged.
// The chunk is inlined so the one texture2D becomes a biased texture().
const FACES_MAP_FRAGMENT = () => (THREE.ShaderChunk.map_fragment || '#include <map_fragment>')
  .replace('texture2D( map, vMapUv )', 'texture( map, vMapUv, -1.0 )');
const FACES_HOOK = function (shader) {
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <map_fragment>',
             FACES_MAP_FRAGMENT() + '\n  float aeroIrr = diffuseColor.a; diffuseColor.a = 1.0;')
    .replace('#include <emissivemap_fragment>',
             '  totalEmissiveRadiance *= diffuseColor.rgb * aeroIrr * 2.2;');
};
// THE POSTS (G298): two small lamps on the bezel at ten and two o'clock,
// leaning in over the face — a plated barrel with a lit lens on its inner
// end, the lens in the light layer's `instr` lamp material so the join
// buckets it as a lamp and the flight's switch drives it with the dimmer
function postsAt(bag, lensBag, cx, cy, zB, r) {
  const K = KIT();
  for (const deg of [-60, 60]) {
    const a = clockRad(deg);
    const rd = [-Math.sin(a), Math.cos(a), 0];                // out from the centre
    const base = [cx + rd[0] * r * 0.93, cy + rd[1] * r * 0.93, zB - 0.0085];
    // the hood leans 28 deg inward - 5 mm long, 2.0 mm radius, MATTE BLACK
    // (G442.2, the playtest: "two little horn protrusions at 10 and 2, what
    // are these?" - the plated 7 mm barrels read as horns; a post light is
    // a small black hood with its lens under it)
    const ax = nrm3([-rd[0] * 0.47, -rd[1] * 0.47, -0.88]);
    K.revolve(bag, base, ax, [[0.0020, 0], [0.0020, 0.0042], [0.0014, 0.0050], [0, 0.0050]], 12, false);
    const tip = [base[0] + ax[0] * 0.0052, base[1] + ax[1] * 0.0052, base[2] + ax[2] * 0.0052];
    K.revolve(lensBag, tip, ax, [[0.0015, -0.0004], [0.0015, 0.0008], [0.0009, 0.0016], [0, 0.0020]], 10, false);
  }
}
const nrm3 = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
// THE TAPE LABELS (G282, the user: "I have also generated labels as assets
// for labeling the switches ... stick them at 45 deg angle on top of their
// respective controls"). The user's own hand-written tapes, one column
// sheet built by tools/labels_prep.py (src/viewer/panel_tex.js names the
// tiles); ONE material, bucketed by the join like the faces (`panelSet:
// 'label'`), so the flight rebuilds it through `material('label')`. A
// tape is a quad a hair off the plate, alpha-tested (ragged tape edges,
// no sorting); which tape a switch wears is LABEL_OF.
// (G2808: the taxi light and the flood wear their own words, WORD_OF - the sheet's 'cruise' and 'Dash' named other things)
const LABEL_OF = { pax: 'Cabin', instr: 'Instr', pedal: 'Feet',
                   beacon: 'beac', nav: 'pos', land: 'land',
                   master: 'Bat.', alt: 'Alt.', avionics: 'Avionics',        // G318: the second sheet
                   flap: 'Flaps',                                              // G335: the dash switch's tape
                   key: 'OFF/R/L/BOTH' };                                      // G371: the magneto sequence over the key
let labelMat = null;
function labelSheet() {
  const S = (typeof PANEL_TEX_SHEETS !== 'undefined') ? PANEL_TEX_SHEETS
          : (typeof window !== 'undefined' && window.PANEL_TEX_SHEETS);
  return S && S.labels ? S.labels : null;
}
function labelMaterial() {
  if (labelMat) return labelMat;
  const sh = labelSheet();
  let tex = null;
  if (sh && sh.img) {
    tex = new THREE.Texture(sh.img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const up = () => { tex.needsUpdate = true; };
    // addEventListener, not onload: the sheet's Image is shared with
    // whoever else reads it (G247's lesson)
    if (sh.img.complete && sh.img.naturalWidth) up();
    else sh.img.addEventListener('load', up);
  }
  // BLENDED, not cut (G320): alphaTest 0.5 stair-stepped every tape's edge
  // at the magnification the seat sees it at; the sheet's edge is feathered
  // and carries a soft shadow now, and the quad is a hair proud of the
  // plate at renderOrder 3, so it blends over it
  labelMat = new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / instrument panel / label tapes' }, map: tex, color: 0xffffff, roughness: 0.92, metalness: 0,
    transparent: true, alphaTest: 0.02, depthWrite: false, side: THREE.FrontSide });
  labelMat.userData.aeroskin = 1;
  labelMat.userData.panelSet = 'label';
  labelMat.userData.inside = 1;
  return labelMat;
}
// the quad: `w` across the tape, its tile's aspect tall; the pilot reads it
// left to right, so u runs against x (the mirror rule); v picks the tile
function labelInto(bag, i, n, cx, cy, z, w, h) {
  const v0 = 1 - (i + 1) / n, v1 = 1 - i / n;
  const a = bag.v([cx + w / 2, cy - h / 2, z], [0, v0]), b = bag.v([cx - w / 2, cy - h / 2, z], [1, v0]);
  const c = bag.v([cx - w / 2, cy + h / 2, z], [1, v1]), d = bag.v([cx + w / 2, cy + h / 2, z], [0, v1]);
  bag.quad(a, b, c, d);                                  // facing the pilot (-z)
}
// A TAPE FOR ANY SURFACE (G318): a quad of the named tile in the label
// material, `w` wide, centred on its own origin and facing -z; the caller
// places and turns it (the crew layer sticks 'Flaps' on the lever's cheek
// and 'OFF/R/L/BOTH' over the fuel selector on the wall)
function tape(name, w) {
  const sheet = labelSheet(), li = sheet ? sheet.names.indexOf(name) : -1;
  if (li < 0) return null;
  const lb = UVBag(labelMaterial());
  labelInto(lb, li, sheet.n, 0, 0, 0, w, w * sheet.h / sheet.w);
  const g = new THREE.Group();
  const m = lb.mesh(g, 'edGauge_label'); if (m) m.renderOrder = 3;
  return g;
}
// THE REGISTRATION ON A BLANK TAPE (G318, the user: "one is empty, I'd like
// it in the middle on top of the dials, with the identifier of the
// aircraft, filled live based on the livery settings"): its own 512 x 160
// canvas — the sheet's blank tile drawn first, the registration written
// across it in the marker's hand — on ONE material (`panelSet: 'reg'`)
// the join buckets and app.js rebuilds; `setReg(text)` repaints it in the
// shed (the finish panel's registration) and in flight (the spec's).
let regMat = null, regCv = null, regTex = null, regText = '';
function regMaterial() {
  if (regMat) return regMat;
  regCv = HAS_DOM ? document.createElement('canvas') : null;
  if (regCv) { regCv.width = 512; regCv.height = 160; }
  regTex = regCv ? new THREE.CanvasTexture(regCv) : null;
  if (regTex) { regTex.colorSpace = THREE.SRGBColorSpace; regTex.anisotropy = 8; }
  regMat = new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / instrument panel / registration tape' }, map: regTex, color: 0xffffff, roughness: 0.92, metalness: 0,
    transparent: true, alphaTest: 0.02, depthWrite: false, side: THREE.FrontSide });   // blended (G320)
  regMat.userData.aeroskin = 1;
  regMat.userData.panelSet = 'reg';
  regMat.userData.inside = 1;
  const sh = labelSheet();
  if (sh && sh.img && !(sh.img.complete && sh.img.naturalWidth))
    sh.img.addEventListener('load', () => paintReg());
  return regMat;
}
function paintReg() {
  if (!regCv) return;
  const g = regCv.getContext('2d'), sh = labelSheet();
  if (!g || !g.clearRect) return;
  g.clearRect(0, 0, 512, 160);
  const bi = sh ? sh.names.indexOf('blank') : -1;
  if (sh && sh.img && sh.img.complete && sh.img.naturalWidth && bi >= 0)
    g.drawImage(sh.img, 0, bi * sh.h, sh.w, sh.h, 0, 0, 512, 160);
  else { g.fillStyle = '#e6e1d5'; g.fillRect(24, 30, 464, 100); }
  g.fillStyle = '#1b1b1d';
  g.font = `700 76px ${FONT_REG}`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.save(); g.translate(256, 84); g.rotate(-0.02);
  // G442.3 (the playtest: build (4)'s EXPERIMENTAL ran off the tape): past
  // eight characters the tape carries seven and a full stop
  const rt = regText || '';
  g.fillText(rt.length > 8 ? rt.slice(0, 7) + '.' : rt, 0, 0);
  g.restore();
  if (regTex) regTex.needsUpdate = true;
}
const FONT_REG = '"IBM Plex Sans", "Segoe UI", system-ui, sans-serif';
// THE POWER KEY'S TAPE (G442.1): OFF at the lock's 7:30 end, ON over the
// BOTH mark, on the blank tile - its own material (`panelSet: 'keytape'`),
// bucketed by the join and rebuilt through material('keytape') like the reg
let keyTapeMat = null;
function keyTapeMaterial() {
  if (keyTapeMat) return keyTapeMat;
  const cv = HAS_DOM ? document.createElement('canvas') : null;
  if (cv) { cv.width = 512; cv.height = 160; }
  const tex = cv ? new THREE.CanvasTexture(cv) : null;
  if (tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; }
  keyTapeMat = new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / instrument panel / key tape' }, map: tex, color: 0xffffff, roughness: 0.92, metalness: 0,
    transparent: true, alphaTest: 0.02, depthWrite: false, side: THREE.FrontSide });
  keyTapeMat.userData.aeroskin = 1;
  keyTapeMat.userData.panelSet = 'keytape';
  keyTapeMat.userData.inside = 1;
  const paint = () => {
    if (!cv) return;
    const g = cv.getContext('2d'), sh = labelSheet();
    if (!g || !g.clearRect) return;
    g.clearRect(0, 0, 512, 160);
    const bi = sh ? sh.names.indexOf('blank') : -1;
    if (sh && sh.img && sh.img.complete && sh.img.naturalWidth && bi >= 0)
      g.drawImage(sh.img, 0, bi * sh.h, sh.w, sh.h, 0, 0, 512, 160);
    else { g.fillStyle = '#e6e1d5'; g.fillRect(24, 30, 464, 100); }
    g.fillStyle = '#1b1b1d'; g.font = `700 64px ${FONT_REG}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('OFF', 130, 84); g.fillText('ON', 382, 84);
    if (tex) tex.needsUpdate = true;
  };
  paint();
  const sh = labelSheet();
  if (sh && sh.img && !(sh.img.complete && sh.img.naturalWidth)) sh.img.addEventListener('load', paint);
  return keyTapeMat;
}
// THE WORDS THE USER'S SHEET HAS NO TAPE FOR (G2808, W6 of the status: the taxi light wore the sheet's 'cruise' - a
// cruise light is another lamp - and the cabin flood its 'Dash'): written on the blank tile the way the key's OFF / ON
// is, one tile a word, on ONE material (`panelSet: 'wordtape'`, the reg tape's contract: the join buckets it, the
// flight rebuilds it through material('wordtape'))
const WORD_TAPE = ['Taxi', 'Flood'];
const WORD_OF = { taxi: 'Taxi', flood: 'Flood' };
let wordTapeMat = null;
function wordTapeMaterial() {
  if (wordTapeMat) return wordTapeMat;
  const n = WORD_TAPE.length;
  const cv = HAS_DOM ? document.createElement('canvas') : null;
  if (cv) { cv.width = 512; cv.height = 160 * n; }
  const tex = cv ? new THREE.CanvasTexture(cv) : null;
  if (tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; }
  wordTapeMat = new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / instrument panel / word tapes' }, map: tex, color: 0xffffff, roughness: 0.92, metalness: 0,
    transparent: true, alphaTest: 0.02, depthWrite: false, side: THREE.FrontSide });
  wordTapeMat.userData.aeroskin = 1;
  wordTapeMat.userData.panelSet = 'wordtape';
  wordTapeMat.userData.inside = 1;
  const paint = () => {
    if (!cv) return;
    const g = cv.getContext('2d'), sh = labelSheet();
    if (!g || !g.clearRect) return;
    g.clearRect(0, 0, 512, 160 * n);
    const bi = sh ? sh.names.indexOf('blank') : -1;
    WORD_TAPE.forEach((word, i) => {
      if (sh && sh.img && sh.img.complete && sh.img.naturalWidth && bi >= 0)
        g.drawImage(sh.img, 0, bi * sh.h, sh.w, sh.h, 0, i * 160, 512, 160);
      else { g.fillStyle = '#e6e1d5'; g.fillRect(24, i * 160 + 30, 464, 100); }
      g.fillStyle = '#1b1b1d'; g.font = `700 76px ${FONT_REG}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.save(); g.translate(256, i * 160 + 84); g.rotate(-0.02); g.fillText(word, 0, 0); g.restore();
    });
    if (tex) tex.needsUpdate = true;
  };
  paint();
  const sh = labelSheet();
  if (sh && sh.img && !(sh.img.complete && sh.img.naturalWidth)) sh.img.addEventListener('load', paint);
  return wordTapeMat;
}
function setReg(text) {
  const t = String(text == null ? '' : text).trim();
  if (t === regText && regTex) return;
  regText = t;
  regMaterial();
  paintReg();
}
// the registration the shed knows: the finish panel's, else the spec's
function shedReg() {
  try {
    const U = window.CAGE_UI;
    if (U && typeof U.reg === 'function') { const r = U.reg(); if (r) return r; }
    const S = window.GARAGE_SPEC && window.GARAGE_SPEC.get && window.GARAGE_SPEC.get();
    return (S && ((S.meta && S.meta.reg) || S.reg)) || '';
  } catch (e) { return ''; }
}
// THE SCREWS' SHADOW (session 4f, the user: "have them cast some AO onto
// the dash, even if you need to fake it with a plane and some
// transparency"): one soft dark disc under each head — a radial gradient on
// a small canvas, transparent, no depth write, a hair above the plate. ONE
// material, bucketed by the join like the faces (`panelSet: 'ao'`), so the
// flight rebuilds it through `material('ao')`.
let aoMat = null;
function aoMaterial() {
  if (aoMat) return aoMat;
  const cv = HAS_DOM ? document.createElement('canvas') : null;
  let tex = null;
  if (cv) {
    cv.width = cv.height = 64;
    const g = cv.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 4, 32, 32, 30);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.30)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    tex = new THREE.CanvasTexture(cv);
  }
  aoMat = new THREE.MeshBasicMaterial({ userData: { progOwner: 'aircraft / instrument panel / contact shadow overlay' }, map: tex, color: 0x000000, transparent: true, opacity: 1,  // pre-ok: a black AO overlay (a darkener)
    depthWrite: false, side: THREE.FrontSide, toneMapped: false });
  aoMat.userData.aeroskin = 1;
  aoMat.userData.panelSet = 'ao';
  aoMat.userData.inside = 1;
  return aoMat;
}
// the backlight: the instrument dimmer, through the light master
function faceDim(P) {
  if (!P || !+P.lightOn || !litFitted(P, 'instr')) return 0;
  const v = +P.li_instr;
  return isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
}
// the aeroplane's own numbers for the scales: the plaque when the game has
// one, the spec's rated engine otherwise; nothing invented
function scaleFacts(P) {
  const o = {};
  try {
    const G = window.GARAGE_SPEC;
    const pl = G && G.plaque ? G.plaque() : null;
    if (pl) {
      if (pl.Vs > 0) o.Vs1 = pl.Vs;
      if (pl.VsFlap > 0) o.Vs0 = pl.VsFlap; else if (pl.Vs > 0) o.Vs0 = pl.Vs;
      if (pl.VCruise > 0) o.Vh = pl.Vh > 0 ? pl.Vh : pl.VCruise * 1.12;
    }
    const S = G ? (G.resolved ? G.resolved() : (G.get ? G.get() : null)) : null;
    const E = S && ((S.pplant && S.pplant.engine) || (typeof POWERPLANTS !== 'undefined' &&
                S.engines && S.engines[0] && POWERPLANTS[S.engines[0].type] && POWERPLANTS[S.engines[0].type].engine));
    if (E && E.rpm > 0) o.rpm = E.rpm;
    else if (S && S.engines && S.engines[0] && S.engines[0].custom && S.engines[0].custom.rpm > 0) o.rpm = S.engines[0].custom.rpm;
    // A3: THE FUEL / CHARGE GAUGE'S CAPACITY - what F means: the tank's
    // DESIGN litres (genSpecAtFuel's designL when the spec is scaled to a
    // fill; the fill is what is aboard, not what the gauge is painted to)
    // or the pack's kWh, by the build's energy kind
    if (S) {
      const battery = !!(S.energy && S.energy.kind === 'battery');
      const cap = battery ? +(S.energy.kWh || 0)
                : (S.fuel && S.fuel.designL > 0) ? +S.fuel.designL : +((S.fuel && S.fuel.litres) || 0);
      o.energy = { kind: battery ? 'battery' : 'fuel', capacity: cap > 0 ? cap : 0 };
    }
  } catch (e) {}
  // the declared limits (GEN_RULES when it carries them, the study's rules
  // otherwise): Vfe = 1.8 Vs0, Vne = 1.25 Vh — printed DERIVED on the card
  const R = (typeof GEN_RULES !== 'undefined') ? GEN_RULES : {};
  if (o.Vs0) o.Vfe = (R.flapVfeK || 1.8) * o.Vs0;
  if (o.Vh) o.Vne = (R.vneK || 1.25) * o.Vh;
  return o;
}
// a uv-carrying bag: the faces and the drums (GEAR_KIT's Bag has no uv)
function UVBag(mat) {
  const pos = [], uv = [], idx = [];
  return {
    v: (p, t) => { pos.push(p[0], p[1], p[2]); uv.push(t[0], t[1]); return pos.length / 3 - 1; },
    quad: (a, b, c, d) => { idx.push(a, b, c, a, c, d); },
    tri: (a, b, c) => { idx.push(a, b, c); },
    mesh: (parent, name) => {
      if (!idx.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
      g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      if (name) m.name = name;
      parent.add(m);
      return m;
    },
  };
}
// the moving-group contract (the crew's movingAt, kept here so this layer
// stays node-loadable without the crew's closure)
let MOVING = [];
function gaugeAt(parent, name, pivot, axis, drive, law, x2) {
  let nm = name, i = 1;
  while (MOVING.some(m => m.name === nm)) nm = name + '#' + (++i);
  const g = new THREE.Group();
  g.position.set(pivot[0], pivot[1], pivot[2]);
  g.name = nm;
  parent.add(g);
  MOVING.push(Object.assign({ name: nm, pivot, axis, drive, sgn: 1, k: 1, law }, x2 || {}));
  return g;
}
// clock angle (deg, clockwise for the pilot) → a rotation about the cage
// +z axis. The pilot looks along +z at a face whose 12 is +y and whose
// 3 o'clock is −x (cage +x is port); a positive turn about +z carries +y
// toward −x, so clockwise IS positive about +z — no sign to remember.
const clockRad = deg => deg * Math.PI / 180;

// ---- the pieces ------------------------------------------------------------
// the bezel: a clamp ring proud of the face with a chamfered lip, revolved
// about the dial's own axis (+z, into the dash)
function bezelAt(bag, cx, cy, z, r, skirt) {
  // a CLOSED profile (session 4d): the inner wall from the lip back to the
  // skirt — without it the drum showed between the AI's ring and its lip
  KIT().revolve(bag, [cx, cy, z], [0, 0, 1],
    [[r * 0.86, -0.008], [r * 0.93, -0.009], [r, -0.006], [r, 0.012 + (skirt || 0)], [r * 0.86, 0.012 + (skirt || 0)], [r * 0.86, -0.008]], 48, false);
}
// THE SCREWS (session 4d, the user: "high quality screwheads around the
// dials ... in the corners of a square inscribing the round dial, that's
// how they're fitted IRL"): a 3-1/8" instrument's four mounting holes sit
// on a 3.44" square, a 2-1/4"'s on 2.44" — 1.09 r either way — and the
// pan heads sit on the plate at those corners. Each head: a domed revolve
// 4.6 mm across with a cross slot, plated steel.
// A SOFT SHADOW UNDER ANYTHING ON THE DASH (session 4h, the user: "use the
// screws AO trick on everything that goes onto the dashboard"): one quad on
// the plate, a hair proud, carrying the radial gradient; `up` lays it in
// the x-z plane instead (the compass on the glareshield)
function aoDiscInto(ao, cx, cy, z, R, up) {
  const q = up ? [[cx - R, z - R], [cx + R, z - R], [cx + R, z + R], [cx - R, z + R]]
               : [[cx - R, cy - R], [cx + R, cy - R], [cx + R, cy + R], [cx - R, cy + R]];
  const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const ids = q.map(([a, b], i) => ao.v(up ? [a, cy, b] : [a, b, z - 0.0003], uv[i]));
  if (up) ao.quad(ids[0], ids[1], ids[2], ids[3]);       // facing +y
  else ao.quad(ids[0], ids[3], ids[2], ids[1]);          // facing the pilot (−z)
}
// ...and as a RING for an instrument the plate is cut open behind (G279):
// a full disc would lie over the hole and shade the ball
function aoRingInto(ao, cx, cy, z, R, rIn) {
  const seg = 24, inner = [], outer = [];
  for (let i = 0; i < seg; i++) {
    const a = 2 * Math.PI * i / seg, c = Math.cos(a), s2 = Math.sin(a);
    inner.push(ao.v([cx + rIn * c, cy + rIn * s2, z - 0.0003], [0.5 + 0.5 * (rIn / R) * c, 0.5 + 0.5 * (rIn / R) * s2]));
    outer.push(ao.v([cx + R * c, cy + R * s2, z - 0.0003], [0.5 + 0.5 * c, 0.5 + 0.5 * s2]));
  }
  for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; ao.quad(inner[i], outer[i], outer[j], inner[j]); }
}
function screwsAt(bag, slot, ao, cx, cy, z, r) {
  // (4f: a tenth further in and a fifth bigger, with a shadow disc each)
  const K = KIT(), d = r * 0.98, R0 = 0.0028;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = cx + sx * d, y = cy + sy * d;
    if (ao) {
      const ra = R0 * 2.4, q = [[x - ra, y - ra], [x + ra, y - ra], [x + ra, y + ra], [x - ra, y + ra]];
      const ids = q.map(([qx, qy], i) => ao.v([qx, qy, z - 0.0003], [[0, 0], [1, 0], [1, 1], [0, 1]][i]));
      ao.quad(ids[0], ids[3], ids[2], ids[1]);          // wound to face the pilot (−z)
    }
    K.revolve(bag, [x, y, z], [0, 0, -1],
      [[R0, -0.0002], [R0, 0.0007], [R0 * 0.92, 0.0014], [R0 * 0.72, 0.0020], [R0 * 0.42, 0.0024], [0, 0.0025]], 28, false);
    // the cross slot, dark, turned a little each so the four do not line up
    const a = 0.35 + (sx + 2 * sy) * 0.4;
    for (const t of [a, a + Math.PI / 2]) {
      const c = Math.cos(t), sn = Math.sin(t);
      K.boxIn(slot, [x, y, z - 0.0023], [R0 * 0.78, 0.0004, 0.0005], [c, sn, 0], [-sn, c, 0], [0, 0, 1]);
    }
  }
}
// the face: a disc of quads carrying the atlas slot, at z (normal −z)
function faceAt(bag, cx, cy, z, r, slot, seg) {
  const G = PG(), d = 2 * r * 1.0;
  const c = bag.v([cx, cy, z], G.faceUV(slot, cx, cy, cx, cy, d));
  const ring = [];
  for (let i = 0; i < seg; i++) {
    const a = 2 * Math.PI * i / seg;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    ring.push(bag.v([x, y, z], G.faceUV(slot, x, y, cx, cy, d)));
  }
  for (let i = 0; i < seg; i++) bag.tri(c, ring[(i + 1) % seg], ring[i]);
}
// a needle: a tapered blade from the hub to L, a counterweight tail, drawn
// pointing at 12 o'clock (+y) in its own group; the group's rotation is the
// reading. `thick` proud of the pivot toward the pilot (−z).
function needleInto(bag, H, r, thick) {
  const L = H.L * r, w = H.w * r, t = (H.tail || 0) * r, z = -thick;
  const a = bag.v([-w, -t, z]), b = bag.v([w, -t, z]);
  const c = bag.v([w * 0.35, L, z]), d = bag.v([-w * 0.35, L, z]);
  bag.quad(a, b, c, d);
  // a little depth so it reads as a blade, not a decal
  const z2 = z + 0.0012;
  const a2 = bag.v([-w, -t, z2]), b2 = bag.v([w, -t, z2]);
  const c2 = bag.v([w * 0.35, L, z2]), d2 = bag.v([-w * 0.35, L, z2]);
  bag.quad(d2, c2, b2, a2);
  bag.quad(a, d, d2, a2); bag.quad(b, b2, c2, c); bag.quad(d, c, c2, d2); bag.quad(a, a2, b2, b);
}
function hubAt(bag, cx, cy, z, r) {
  KIT().revolve(bag, [cx, cy, z], [0, 0, 1], [[r, -0.0035], [r, 0.002], [r * 0.2, 0.002]], 16, true);
}
// THE CAN (session 4b, the user: "stick them in well so they don't poke
// back"): every instrument is a closed cylinder BEHIND the plate, from the
// bezel's back to its own depth, so nothing of a hand's hub, a drum or a
// card shows from any side but the face — the plate is recessed and the
// dash is a box 0.35 m deep, so the can lives inside it.
// THE BALL IS A BALL, BEHIND A HOLE (G279, the user: "the band of the
// attitude indicator still sticks out ... it's unacceptable to have dozens
// of centimetres of extra visible geometry"). Every earlier cut — the 1.6 r
// drum, the 1.2 r drum, the stadium patch, the 12 mm stand, the 7 mm proud
// front — was a way of keeping a drum in FRONT of a solid plate while
// hiding its rim, and each seat found a new angle to see the rim from. The
// plate is now cut open behind the AI (aeroskin.js AERO_HOLE_FS, fed from
// this layer's `holes`), and the ball is a sphere of AI_BALL r, its front
// pole at the window's plane, inside a closed can behind the plate: seen
// through the window, hidden by the plate everywhere else, nothing proud.
// ...AND THE BALL BULGES THROUGH THE HOLE (G288, the user: "the attitude
// dial is still not quite right"): seated with its pole AT the window's
// plane, the ball sat wholly behind the plate, and from the side of the
// seat a ray through the far half of the window missed it and saw the
// can — half the window dark, the ball a crescent. A real AI's ball domes
// out to the glass. The sphere's centre is set so its surface passes
// exactly through the hole's rim: the dome then covers the whole aperture
// from every angle (any ray into the hole meets the dome first), and the
// pole stands 0.215 r proud — at the bezel's lip, under the symbol. The
// pitch and roll pivot is the sphere's CENTRE (it had been the pole, and
// the ball swung on its nose as the aeroplane pitched).
const AI_BALL = 1.00;              // the sphere's radius over the bezel's
const AI_WINDOW = 0.64;            // the face ring's hole, over the bezel's radius
const AI_HOLE = 0.62;              // the plate's cut-out, under the ring's inner edge
const AI_CTR = Math.sqrt(AI_BALL * AI_BALL - AI_HOLE * AI_HOLE);   // the centre's depth behind the plate, over r
function canAt(bag, cx, cy, z, r, depth, from) {
  // open at the front (the face is there; the AI's window looks into it),
  // closed at the back by the profile itself
  KIT().revolve(bag, [cx, cy, z], [0, 0, 1], [[r, from != null ? from : 0.010], [r, depth], [r * 0.9, depth + 0.003], [0.0005, depth + 0.003]], 28, false);
}
// the attitude ball: a DRUM about the lateral (x) axis, its strip wrapped
// 1:1 over 180° of pitch, the front of the drum just proud of the plate;
// the window (0.58 r) then shows ±29°. Sits in a group that carries roll
// (about +z) and pitch (about +x) — one part, two drives.
// THE DRUM IS 1.2 r (session 4b, the user: "the attitude indicator has a
// very visible back ribbon, far too much"): at 1.6 r its rim stood proud of
// the recessed plate below the bezel and the painted strip showed there;
// now the drum is a patch (below) in its own can (canAt), and the can
// clears the neighbours' cans on the T.
// THE DRUM IS A PATCH, NOT A BAND (session 4b): only what the window can
// ever see is drawn — the union, over the pitch the strip carries, of the
// window's circle laid on the drum: a stadium, the window's full width for
// ±34° of drum (the pitch the window shows) then narrowing to nothing by
// ±65°. Anything wider stood in front of the plate beside the bezel once
// the drum was seated proud enough for the window to clear the plate.
// the sphere, parametrised about the LATERAL axis so the pitch drive is a
// pure shift of the strip: beta is the pitch round +x (the strip's v, 1:1
// over 180°), alpha the swing off the dial's vertical plane (the strip's u
// against x — the mirror rule). The front hemisphere only (alpha ±80°): the
// window can see no further round, and the can is closed behind.
function ballInto(bag, slot, r) {
  const G = PG(), Rb = AI_BALL * r, w = 1.3 * r;
  const rows = 37, cols = 17, spanB = Math.PI / 2, spanA = 75 * Math.PI / 180;
  const zc = 0;                                   // the centre IS the group's pivot
  const R = G.slotRect(slot);
  const grid = [];
  for (let i = 0; i < rows; i++) {
    const beta = -spanB + 2 * spanB * i / (rows - 1);
    const row = [];
    for (let j = 0; j < cols; j++) {
      const alpha = -spanA + 2 * spanA * j / (cols - 1);
      const x = Rb * Math.sin(alpha);
      const y = Rb * Math.cos(alpha) * Math.sin(beta);
      const z = zc - Rb * Math.cos(alpha) * Math.cos(beta);
      const u = (R.x + (0.5 - x / w) * R.w) / G.ATLAS_W;
      const v = 1 - (R.y + (0.5 - beta / Math.PI) * R.h) / G.ATLAS_H;
      row.push(bag.v([x, y, z], [u, v]));
    }
    grid.push(row);
  }
  for (let i = 0; i < rows - 1; i++)
    for (let j = 0; j < cols - 1; j++)
      bag.quad(grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]);   // outward = −z at the front
}
// the compass card: a vertical drum (axis +y) with the strip round it, the
// current heading facing the pilot (−z)
function cardDrumInto(bag, slot, r, h) {
  const G = PG(), seg = 48, R = G.slotRect(slot, 4);
  const rows = [];
  for (const yy of [-h / 2, h / 2]) {
    const row = [];
    for (let i = 0; i <= seg; i++) {
      const a = 2 * Math.PI * i / seg;              // heading round the drum
      // heading a faces −z at a = 0 and turns the pilot's way: x = −sin, z = −cos
      const x = -r * Math.sin(a), z = -r * Math.cos(a);
      const u = (R.x + (i / seg) * R.w) / G.ATLAS_W;
      const v = 1 - (R.y + (yy > 0 ? 0 : 1) * R.h) / G.ATLAS_H;
      row.push(bag.v([x, yy, z], [u, v]));
    }
    rows.push(row);
  }
  for (let i = 0; i < seg; i++) bag.quad(rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]);
}
// a flat card (the DG's rose) — a disc carrying its slot, turning about +z
function cardDiscInto(bag, slot, r, z) { faceAt(bag, 0, 0, z, r, slot, 48); }

// ---- THE HARDWARE KIT (session 4c) --------------------------------------------
// The user's assets (assets/interior/*.glb), declared in tools/panel_table.py
// and baked by tools/panel_prep.py into props packs (src/panelhw/) the game
// registers on PROP_REG like the hangar's. A piece is fetched once through
// the props' own warm path, decoded with the props codec and kept as
// geometries per material; the LAYER'S materials replace the pack's flat
// colours by name (SILVER → the bare-metal lever, BLACK → the black knob,
// GRAY → grip, the red 'material' → cap, AMBER → amber), and a textured
// piece (the key) keeps the props' one material. Every piece stands along
// +y on y = 0 in the pack; `hwStand` turns it out of the plate (−z here).
// Absent the packs (the bench, a headless load) or before the bytes land,
// the procedural pieces below draw, and the editor rebuilds once when the
// kit is in.
const HW_MAT = { SILVER: 'lever', BLACK: 'knob', GRAY: 'grip', material: 'cap', AMBER: 'amber' };
const HW = { built: {}, asked: {}, rebuild: null };
function hwProp(key) {
  const R = (typeof PROP_REG !== 'undefined') ? PROP_REG : (typeof window !== 'undefined' && window.PROP_REG);
  return R && R.props ? R.props[key] || null : null;
}
function hwGet(key) {
  if (HW.built[key]) return HW.built[key];
  const prop = hwProp(key);
  if (!prop || typeof propReady !== 'function' || typeof propBuild !== 'function') return null;
  if (!propReady(key)) {
    if (!HW.asked[key] && typeof propWarm === 'function') {
      HW.asked[key] = true;
      propWarm(key).then(() => {
        // one rebuild for the whole kit, once the last asked-for piece is in
        clearTimeout(HW.rebuild);
        HW.rebuild = setTimeout(() => { if (window.CAGE_UI && window.CAGE_UI.build) window.CAGE_UI.build(); }, 60);
      }).catch(e => console.warn('panel kit:', key, e));
    }
    return null;
  }
  const b = propBuild(THREE, key);              // geometries + the props' materials, cached
  const parts = b.geos.map((geo, i) => {
    const name = b.prop.parts[i].mat, rec = b.prop.mats[name];
    // (4f: the key's own scan reads green under our light — it takes the
    // library's plated finish like the lock; the textured path stays for a
    // piece whose maps are worth keeping)
    const mat = (rec && rec.map && key !== 'hw_key') ? b.mats[i] : matFor(key === 'hw_key' ? 'key' : (HW_MAT[name] || 'knob'));
    if (rec && rec.map && key !== 'hw_key') { mat.userData.propMat = key + '|' + name; mat.userData.aeroskin = 1; }
    return { geo, mat, name };
  });
  return (HW.built[key] = { prop, parts, bb: prop.bb });
}
// a kit piece as meshes under `parent`, standing out of the plate at (x, y,
// z): pack +y → −z, pack +z → +y (up the panel), pack +x → +x; `spin` turns
// it about its own axis first (a pointer to 12 o'clock)
function hwStand(parent, key, x, y, z, spin, scale, only) {
  const k = hwGet(key);
  if (!k) return null;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.x = -Math.PI / 2;
  if (scale) g.scale.setScalar(scale);
  const inner = new THREE.Group();
  if (spin) inner.rotation.y = spin;
  g.add(inner);
  for (const p of k.parts) {
    if (only && !only(p.name)) continue;                 // a piece's moving part from its fixed one
    const m = new THREE.Mesh(p.geo, p.mat); m.userData.sharedGeo = true; inner.add(m);
  }
  parent.add(g);
  return g;
}
// which way a pointer knob points in the pack: the vertex farthest from the
// axis in the top third, as an angle about +y (0 = +z)
function hwPointer(key) {
  const k = hwGet(key);
  if (!k) return 0;
  if (k.pointer != null) return k.pointer;
  let best = 0, ang = 0;
  const top = k.bb[4] - (k.bb[4] - k.bb[1]) * 0.35;
  for (const p of k.parts) {
    const P = p.geo.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      if (y < top) continue;
      const r = Math.hypot(x, z);
      if (r > best) { best = r; ang = Math.atan2(x, z); }
    }
  }
  return (k.pointer = ang);
}

// ---- the switches ------------------------------------------------------------
// THE HARDWARE, REMODELLED (session 4c, the user: "give some extra love to
// the switches and buttons ... a proper hexagonal base for the switches,
// proper size of the base, proper metal material from the library ... the
// knobs with little side ridges, slightly conical with a plastic material
// ... the push button should have a base in the dashboard and a proper
// material, and small bevels"). Every piece is at its real size: an MS-type
// toggle's 11 mm hex nut, 6.3 mm bushing and 22 mm bat; a 20 mm dimmer knob
// with eighteen ridges, tapering to 16 mm over 12 mm of height; a rocker in
// a 15 x 24 mm bezel with a chamfered cap; a lock with a dished escutcheon,
// a keyway and a key with a bow, a neck and a bitted blade. The bare-metal
// pieces take the library's bareAlu (`lever`, `barrel`), the key its brass,
// the plastic ones `knob` / `rocker` / `plate`.
// sections for the KIT's sweep, in its (u, v) plane
const hexSect = R => { const o = []; for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; o.push([R * Math.cos(a), R * Math.sin(a)]); } return o; };
const rectSect = (hw, hh, ch) => ch > 0
  ? [[-hw + ch, -hh], [hw - ch, -hh], [hw, -hh + ch], [hw, hh - ch], [hw - ch, hh], [-hw + ch, hh], [-hw, hh - ch], [-hw, -hh + ch]]
  : [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
const ridgedSect = (R, n, depth, segs) => { const o = []; for (let i = 0; i < segs; i++) { const a = 2 * Math.PI * i / segs; const rr = R * (1 - depth + depth * Math.cos(n * a)); o.push([rr * Math.cos(a), rr * Math.sin(a)]); } return o; };
// a chamfered block standing OUT of the plate (−z) from z0 to z1, its top
// edges bevelled by `ch`
function bevelBlockInto(bag, x, y, z0, z1, hw, hh, ch) {
  const path = [[x, y, z0], [x, y, z1 + ch], [x, y, z1]];
  KIT().sweep(bag, path, t => rectSect(hw - (t > 0.99 ? ch : 0), hh - (t > 0.99 ? ch : 0), ch * 0.5), true, [0, 1, 0]);
}
// (no plate under a switch any more: a toggle stands on its own nut, a knob
// on its skirt, a rocker in its bezel, the key in its escutcheon)
// a toggle: the hex nut on the plate, the threaded bushing through it and
// the chromed bat that leans up (on) or down (off) about the bushing's top
// — `sw_<key>` drive, 0/1 → ±0.42 rad
function toggleAt(parent, x, y, z, key, on, kind) {
  const K = KIT();
  const base = K.Bag();
  // THE NUT (G289, the user: "the hexagonal base of the switches should be
  // larger, and you may want to add a tiny bevel on the hard edges"): a
  // 14 mm AF hex nut seated ON the plate (it had floated 1.5 mm off it,
  // 11 mm across), 4.6 mm tall, its front edge chamfered 0.8 mm — the
  // section shrinks over the last tenth of the sweep
  K.sweep(base, [[x, y, z], [x, y, z - 0.0038], [x, y, z - 0.0046]],
    t => hexSect((t > 0.9 ? 0.0124 : 0.0140) / Math.sqrt(3)), true, [0, 1, 0]);
  // the bushing, 6.3 mm, standing 4 mm out of the nut; the bat pivots at its top
  K.revolve(base, [x, y, z - 0.0046], [0, 0, -1], [[0.00315, 0], [0.00315, 0.0034], [0.0026, 0.0039], [0, 0.0039]], 24, false);
  base.mesh(parent, matFor('barrel'));
  const g = gaugeAt(parent, 'edGauge_sw_' + key, [x, y, z - 0.0085], [1, 0, 0], 'sw_' + key, 'switch',
    { k: 0.42, sgn: 1 });
  const bat = K.Bag();
  // THE BAT (session 4d, the user: "slightly teardrop shaped, with the tip
  // in contact with the fingers being widest than the root ... still too
  // flimsy"): a stout teardrop, 2.4 mm at the root swelling to 4.4 mm near
  // the tip and rounding off, 24 mm out of the bushing, plated
  K.revolve(bat, [0, 0, 0], [0, 0, -1],
    [[0.0026, -0.0005], [0.0024, 0.0020], [0.0023, 0.0060], [0.0026, 0.0110], [0.0033, 0.0150], [0.0040, 0.0185],
     [0.0044, 0.0210], [0.0041, 0.0228], [0.0030, 0.0240], [0.0012, 0.0246], [0, 0.0247]], 28, true);
  bat.mesh(g, matFor('lever'));
  g.rotation.x = (on ? 1 : -1) * 0.42;             // the editor's pose: up is on
  return g;
}
// A PUSH-PULL SWITCH (G371, WS-6, the user: "option per on/off switch:
// metal switch or push-pull"): a plated collar on the plate (13.6 mm across,
// 3.2 mm proud, chamfered), a 5 mm shaft, and a knurled black knob 12 mm
// across, 11 mm long — PULLED OUT 8 mm when on. Law 'switch' with k 0 (no
// turn) and a slide the join carries and the cockpit poses (CK.pose); the
// editor's pose is the same 8 mm.
function pushPullAt(parent, x, y, z, key, on) {
  const K = KIT();
  const base = K.Bag();
  K.revolve(base, [x, y, z + 0.0005], [0, 0, -1],
    [[0.0068, 0], [0.0068, 0.0022], [0.0058, 0.0032], [0.0034, 0.0032], [0, 0.0032]], 32, false);
  base.mesh(parent, matFor('barrel'));
  const g = gaugeAt(parent, 'edGauge_sw_' + key, [x, y, z - 0.0032], [0, 0, 1], 'sw_' + key, 'switch',
    { k: 0, sgn: 1, slide: [0, 0, -0.008], slideDrive: 'sw_' + key });
  const shaft = K.Bag();
  K.revolve(shaft, [0, 0, 0.0005], [0, 0, -1], [[0.0025, 0], [0.0025, 0.0075], [0, 0.0075]], 20, false);
  shaft.mesh(g, matFor('barrel'));
  const knob = K.Bag();
  K.sweep(knob, [[0, 0, -0.0060], [0, 0, -0.0150], [0, 0, -0.0170]],
    t => ridgedSect(0.0060 - (t > 0.9 ? 0.0010 : 0), 16, 0.05, 48), true, [0, 1, 0]);
  knob.mesh(g, matFor('knob'));
  if (on) g.position.z -= 0.008;                 // the editor's pose: out is on
  return g;
}
// a dimmer knob: a ridged, slightly conical plastic knob on a thin skirt,
// with a pointer line, turning about the panel's normal — 0..1 → 270°
// THE POINTER'S OWN LAMP (G442.3, the user: "light potentiometers should have
// a little lit / glowing indication showing their current position in the
// dark"): a 1.4 mm bead at the pointer's nose, in the light layer's `instr`
// lens material - the join buckets it as a lamp and the flight's instrument
// dimmer drives it, exactly as the posts' lenses; it rides the knob's own
// group so it turns with the position it marks. `r` is the nose's radius
// from the axis, `zTop` the knob's top face.
function knobBead(g, r, zTop) {
  const CL = window.CAGE_LIGHT, K = KIT();
  const bead = K.Bag();
  K.revolve(bead, [0, r, zTop], [0, 0, -1], [[0.0014, 0], [0.0014, 0.0006], [0.0008, 0.0012], [0, 0.0014]], 10, false);
  bead.mesh(g, CL && CL.lensMat ? CL.lensMat('instr', 0, 0xffc47a) : matFor('needle'));
}
function knobAt(parent, x, y, z, key, v) {
  const K = KIT();
  // THE KIT'S POINTER KNOB when it is in, its nose turned to 12 o'clock at
  // rest so the law's −135° + 270°·v reads as every other knob's
  if (hwGet('hw_knob')) {
    const g = gaugeAt(parent, 'edGauge_sw_' + key, [x, y, z - 0.0005], [0, 0, 1], 'sw_' + key, 'knob',
      { k: 270 * Math.PI / 180, sgn: 1 });
    hwStand(g, 'hw_knob', 0, 0, 0, -hwPointer('hw_knob'));
    const bb = hwGet('hw_knob').bb;
    // (hwStand turns the pack: its +z is the nose at 12 o'clock = the group's +y, its height +y = the group's -z)
    knobBead(g, bb ? Math.max(0.004, bb[5] * 0.8) : 0.0075, bb ? -bb[4] : -0.012);
    g.rotation.z = clockRad(-135 + 270 * (v || 0));
    return g;
  }
  const skirt = K.Bag();
  K.revolve(skirt, [x, y, z + 0.0005], [0, 0, -1], [[0.0115, 0], [0.0115, 0.0015], [0.0100, 0.0022], [0, 0.0022]], 32, false);
  skirt.mesh(parent, matFor('plate'));
  const g = gaugeAt(parent, 'edGauge_sw_' + key, [x, y, z - 0.002], [0, 0, 1], 'sw_' + key, 'knob',
    { k: 270 * Math.PI / 180, sgn: 1 });
  const body = K.Bag();
  // eighteen ridges, 20 mm at the skirt tapering to 16 mm at the top, 12 mm tall
  K.sweep(body, [[0, 0, 0], [0, 0, -0.0105], [0, 0, -0.012]],
    t => ridgedSect(0.0100 - 0.0020 * Math.min(1, t / 0.875) - (t > 0.9 ? 0.0012 : 0), 18, 0.045, 54), true, [0, 1, 0]);
  body.mesh(g, matFor('knob'));
  // the pointer: a pale line from the centre out on the top, and down the side
  const p = K.Bag();
  K.boxIn(p, [0, 0.0045, -0.0122], [0.0007, 0.0035, 0.0004], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  K.boxIn(p, [0, 0.0084, -0.0062], [0.0007, 0.0004, 0.0055], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  p.mesh(g, matFor('needle'));
  knobBead(g, 0.0065, -0.0122);                       // G442.3: the pointer's lamp
  g.rotation.z = clockRad(-135 + 270 * (v || 0));   // the editor's pose
  return g;
}
// ENGUNITS E3: THE ENGINE SELECTOR - a ridged knob with a pointer over one position an engine, -135 to +135 degrees, engine 1
// first. Its numbers are silk-screened on the plate as strokes (no canvas, no tape, nothing that changes in flight: the
// simplified cabin refreshes only the parts of kind 'gauge', and this knob is one); past ten engines every second one
const SEL_SPAN = 270;
const engSelCount = P => { const PT = window.CAGE_PARTS; return P && +P.engOn && PT && PT.engineCount ? PT.engineCount(P) : 0; };
const engSelOf = P => { const CH = window.CAGE_CHAIN; return P && CH && CH.derived ? CH.derived(P, 'panel:engineCount', engSelCount) : engSelCount(P); };
const SEG7 = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
function digitsInto(bag, str, cx, cy, h) {
  const K = KIT(), w = h * 0.55, t = h * 0.085, adv = w + h * 0.3, X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  [...str].forEach((ch, i) => {
    const x = cx - (i - (str.length - 1) / 2) * adv;                 // (cage +x is the pilot's left: the text runs toward -x)
    const L = x + w / 2, R = x - w / 2;
    const S = { a: [x, cy + h / 2, 1], g: [x, cy, 1], d: [x, cy - h / 2, 1], f: [L, cy + h / 4, 0], b: [R, cy + h / 4, 0], e: [L, cy - h / 4, 0], c: [R, cy - h / 4, 0] };
    for (const s of SEG7[+ch]) { const q = S[s]; K.boxIn(bag, [q[0], q[1], -0.0003], q[2] ? [w / 2 + t, t, 0.0003] : [t, h / 4 + t, 0.0003], X, Y, Z); }
  });
}
function selectorAt(parent, n, pitch) {
  const K = KIT(), ink = K.Bag(), step = SEL_SPAN / (n - 1), rT = 0.0115, rN = Math.max(0.0145, Math.min(0.0165, (pitch || 0.04) - 0.0115));
  for (let i = 0; i < n; i++) {
    const a = clockRad(-SEL_SPAN / 2 + step * i), rd = [-Math.sin(a), Math.cos(a), 0], tg = [Math.cos(a), Math.sin(a), 0];
    K.boxIn(ink, [rd[0] * rT, rd[1] * rT, -0.0003], [0.0008, 0.0003, 0.0003], rd, tg, [0, 0, 1]);
    if (n <= 10 || i % 2 === 0) digitsInto(ink, String(i + 1), rd[0] * rN, rd[1] * rN, n <= 10 ? 0.0028 : 0.0022);
  }
  ink.mesh(parent, matFor('needle'));
  const g = gaugeAt(parent, 'edGauge_engSel', [0, 0, -0.0005], [0, 0, 1], 'engSel', 'engSel', { k: step * Math.PI / 180, sgn: 1 });
  const body = K.Bag(), p = K.Bag();
  K.sweep(body, [[0, 0, 0], [0, 0, -0.0105], [0, 0, -0.012]],
    t => ridgedSect(0.0085 - 0.0015 * Math.min(1, t / 0.875) - (t > 0.9 ? 0.0012 : 0), 14, 0.045, 42), true, [0, 1, 0]);
  body.mesh(g, matFor('knob'));
  K.boxIn(p, [0, 0.0040, -0.0122], [0.0007, 0.0030, 0.0004], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  K.boxIn(p, [0, 0.0076, -0.0062], [0.0007, 0.0004, 0.0055], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  p.mesh(g, matFor('needle'));
  g.rotation.z = clockRad(-SEL_SPAN / 2);                            // the editor's pose: engine 1
  return g;
}
// the button's cap: the light layer's cup material (an emissive the flight
// drives per switch through its lamp records), keyed by the switch
// (G311, the user: "the lit buttons should only be lit in the on position,
// and unlit in the off position": the cache was per key alone, so the first
// call's `on` stuck for the page's life — it is per key AND state now, and
// the shed keeps a state per button, `swMaster` / `swAlt`, off by default)
const litCaps = {};
function litCapMat(key, on) {
  const id = key + (on ? ':on' : ':off');
  if (litCaps[id]) return litCaps[id];
  const L = window.CAGE_LIGHT;
  let m = L && L.cupMat ? L.cupMat(on ? 0.6 : 0, 0xf2ead6, true, key) : null;
  if (!m) { m = matFor('rocker'); return m; }
  return (litCaps[id] = m);
}
// a rocker (master, alternator): a bezel let into the dash and a pale
// chamfered cap that tips about a lateral pivot — on = the top pressed in
function rockerAt(parent, x, y, z, key, on) {
  const K = KIT();
  // THE LIT PUSH BUTTON (session 4d, the user: "I liked the push button,
  // especially if they can be lit when on. You could keep those"): the
  // bevelled bezel let into the dash, the pale chamfered cap that tips,
  // and the cap's material is a LAMP — stamped `lampCup` so the join gives
  // it a bucket of its own and the cockpit lights it when the switch is on
  const bez = K.Bag();
  bevelBlockInto(bez, x, y, z + 0.0005, z - 0.0030, 0.0075, 0.0120, 0.0008);
  bez.mesh(parent, matFor('plate'));
  const g = gaugeAt(parent, 'edGauge_sw_' + key, [x, y, z - 0.0030], [1, 0, 0], 'sw_' + key, 'switch',
    { k: 0.22, sgn: 1 });
  const cap = K.Bag();
  bevelBlockInto(cap, 0, 0, 0.0005, -0.0050, 0.0060, 0.0100, 0.0010);
  cap.mesh(g, litCapMat(key, on));
  g.rotation.x = (on ? 1 : -1) * 0.22;
  return g;
}
// the key: a dished escutcheon on the dash, the lock barrel standing out of
// it with its keyway, and a brass key — a bow with a hole, a neck, a bitted
// blade — turning about the panel's normal: OFF / L / R / BOTH / START at
// 0, 30, 60, 90, 120 degrees clockwise
// THE FLAP SWITCH (G335): a Cessna's. A black escutcheon 22 x 44 on the
// plate with a 7 x 30 slot down its middle and four white marks beside it
// (up, and three notches); the lever pivots 12 mm INSIDE the dash, 10 mm
// above the slot's centre, and comes out through the slot to a white pill
// of a knob — at rest it points at the pilot from the slot's top, pulled
// down through the marks as the flaps go down (law 'flap': the command
// on sim.ctl, 0.75 rad over the travel, sgn -1 so down is down).
function flapAt(parent, x, y, z) {
  const K = KIT();
  const esc = K.Bag(), marks = K.Bag();
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  // the escutcheon as four bars round the slot, 1.5 mm proud, and a dark
  // well behind the slot
  K.boxIn(esc, [x - 0.0075, y, z - 0.00075], [0.0035, 0.022, 0.00075], X, Y, Z);
  K.boxIn(esc, [x + 0.0075, y, z - 0.00075], [0.0035, 0.022, 0.00075], X, Y, Z);
  K.boxIn(esc, [x, y + 0.019, z - 0.00075], [0.011, 0.003, 0.00075], X, Y, Z);
  K.boxIn(esc, [x, y - 0.019, z - 0.00075], [0.011, 0.003, 0.00075], X, Y, Z);
  K.boxIn(esc, [x, y, z + 0.006], [0.0035, 0.015, 0.006], X, Y, Z);
  esc.mesh(parent, matFor('plate'));
  for (let i = 0; i < 4; i++)
    K.boxIn(marks, [x + 0.0145, y + 0.012 - 0.008 * i, z - 0.0004], [i ? 0.0020 : 0.0030, 0.0006, 0.0003], X, Y, Z);
  marks.mesh(parent, matFor('needle'));
  const g = gaugeAt(parent, 'edGauge_flap', [x, y + 0.010, z + 0.012], [1, 0, 0], 'flap', 'flap', { k: 0.75, sgn: -1 });
  const arm = K.Bag(), knob = K.Bag();
  K.revolve(arm, [0, 0, 0.002], [0, 0, -1], [[0.0022, 0], [0.0022, 0.036]], 14, true);
  K.revolve(knob, [0, 0, -0.030], [0, 0, -1],
    [[0.0022, 0], [0.0048, 0.0015], [0.0060, 0.0050], [0.0060, 0.0130], [0.0046, 0.0170], [0.0020, 0.0190], [0, 0.0192]], 24, true);
  arm.mesh(g, matFor('lever')); knob.mesh(g, matFor('needle'));
  return g;
}
// SKIS (13 Nov): THE WHEEL-SKIS' CONTROL BOX - AN ADD-ON, BOLTED ON AFTER THE FACT (the user: "very few planes are
// coming with this straight ... clearly bolted on after the fact on the dashboard, relatively small, but realistic";
// "push buttons and potentiometers have somewhat standard sizes, size from these references").
// What the kits put in the cockpit (Wipaire's Fli-Lite 4000 ICA: a cockpit-mounted UP / DN gear switch, a PUMP ON lamp,
// the pump's breakers; Airglas LH4000 / GLH3000: a toggle on the panel, a yellow lamp while the pump runs, a green one
// when the skis are locked down), each part at its standard's size:
//   the TOGGLE    an MS35058-class switch: a 15/32-32 bushing (11.9 mm) standing ~0.47 in, a 9/16 in panel nut (14.3 mm
//                 across the flats, 3 mm), a lever ~0.69 in long (17.5 mm, tapering 4.8 -> 3.6 mm) [the lever: EST]
//   the LAMPS     MS25041 press-to-test lights: 15/32 in in the hole, 0.625-0.65 in over the cap (16.5 mm), the
//                 coloured cap standing ~14 mm proud [EST], a black flange
//   the BREAKER   a Klixon 7277 push-pull: a 0.445 in hole (a 7/16 in bushing), a 9/16 in nut, its black button
//                 ~0.34 in (8.6 mm) standing 9 mm [the button: EST - the catalog's drawing was not reachable]
//   the LABELS    embossed tape, 3/8 in (9.5 mm) wide, its letters raised in white
//   the PITCH     one inch between the parts: the face 4 x 2 in (102 x 51 mm); a bent 1.5 mm aluminium box hung under the
//                 panel's edge on a 20 mm flange with three #6 pan heads, its face tilted up to the pilot, its loom of
//                 three wires and a tie dressed back under the dash.
// Laws: the toggle 'ski' (up = SKIS UP, on the wheels; down = SKIS DN), the lamps 'skiLamp' (amber PUMP: in transit;
// green DN: down and locked - off the solver's out.ski). Local frame: the plate's face at z 0, the pilot at -z, +y up.
const IN = 0.0254;
function skiAddonAt(parent) {
  const K = KIT();
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const W = 4 * IN, H = 2 * IN, Dp = 0.030, tilt = 0.26, T = 0.0015, FL = 0.020;
  const box = K.Bag(), screws = K.Bag(), tape = K.Bag(), tapeT = K.Bag(), wireR = K.Bag(), wireW = K.Bag(), wireK = K.Bag(), tie = K.Bag();
  // the flange on the panel's face and its three #6 pan heads (0.262 in heads)
  K.boxIn(box, [0, 0.5 * FL - 0.002, -0.0022], [W / 2, 0.5 * FL, T / 2], X, Y, Z);
  for (const sx of [-0.4 * W, 0, 0.4 * W]) K.revolve(screws, [sx, FL - 0.008, -0.003], [0, 0, -1], [[0.0033, 0], [0.0031, 0.0010], [0.0015, 0.0019], [0, 0.0020]], 12, true);
  // the box: its top, two cheeks, the tilted face
  const cT = Math.cos(tilt), sT = Math.sin(tilt);
  const FY = [0, cT, -sT], FZ = [0, sT, cT];
  const fc = [0, -0.003 - 0.5 * H * cT, -Dp - 0.5 * H * sT];
  K.boxIn(box, fc, [W / 2, H / 2, T / 2], X, FY, FZ);
  K.boxIn(box, [0, -0.0015, -Dp / 2 - 0.001], [W / 2, T / 2, Dp / 2 + 0.001], X, Y, Z);
  for (const sx of [-1, 1]) {
    const c = [sx * (W / 2 - T / 2), -0.003 - 0.5 * H * cT, -0.5 * (Dp + 0.5 * H * sT)];
    K.boxIn(box, c, [T / 2, 0.5 * H * cT + 0.0015, 0.5 * (Dp + 0.5 * H * sT)], X, Y, Z);
  }
  box.mesh(parent, matFor('barrel'));
  screws.mesh(parent, matFor('screw'));
  // a point on the face: u across (the PILOT'S rightward: the plate's local +x is port), v up the face, out to the pilot
  const on = (u, v, out) => [-u, fc[1] + v * FY[1] - out * FZ[1], fc[2] + v * FY[2] - out * FZ[2]];
  const nrmOut = FZ.map(v => -v);
  // the parts' places: one inch apart, a little under the face's middle (the tape over them)
  const uT = -1.5 * IN, uP = -0.5 * IN, uD = 0.5 * IN, uB = 1.5 * IN, vC = -0.005, vL = 0.0135;
  // the tape labels (3/8 in): UP over the toggle and DN under it, PUMP and DN over the lamps, CB over the breaker
  const label = (u, v, nL, w) => {
    w = w || (0.0045 + 0.0042 * nL);
    K.boxIn(tape, on(u, v, 0.0009), [w / 2, 0.0095 / 2, 0.0003], X, FY, FZ);
    for (let i = 0; i < nL; i++) K.boxIn(tapeT, on(u - w / 2 + 0.00225 + (i + 0.5) * (w - 0.0045) / nL, v, 0.0013), [0.0014, 0.0024, 0.0001], X, FY, FZ);
  };
  label(uT, vL, 2); label(uT, vC - 0.0135, 2);                       // UP over the toggle, DN under it
  label(uP, vL, 4); label(uD, vL, 2); label(uB, vL, 2);               // PUMP, DN over the lamps; CB over the breaker
  tape.mesh(parent, matFor('hub')); tapeT.mesh(parent, matFor('needle'));
  // the toggle: the bushing, its 9/16 in nut and lock washer, the lever on its pivot inside the bushing's mouth
  const tg = K.Bag(), nut = K.Bag();
  K.revolve(nut, on(uT, vC, 0.0008), nrmOut, [[0.0090, 0], [0.0090, 0.0006]], 20, true);                  // the washer
  K.revolve(nut, on(uT, vC, 0.0014), nrmOut, [[0.00825, 0], [0.00825, 0.0030], [0.0072, 0.0034]], 6, true);   // the hex (across the flats 14.3)
  K.revolve(tg, on(uT, vC, 0.0040), nrmOut, [[0.00595, 0], [0.00595, 0.0080], [0.0050, 0.0088]], 20, true);   // the bushing, 15/32 in
  nut.mesh(parent, matFor('barrel')); tg.mesh(parent, matFor('barrel'));
  const g = gaugeAt(parent, 'edGauge_ski', on(uT, vC, 0.0115), [1, 0, 0], 'ski', 'ski', { k: 0.42, sgn: -1 });
  const lev = K.Bag();
  K.revolve(lev, [0, 0, 0], nrmOut, [[0.0024, 0], [0.0018, 0.0160], [0.0021, 0.0166], [0.0021, 0.0172], [0.0010, 0.0175], [0, 0.0175]], 16, true);
  lev.mesh(g, matFor('lever'));
  // the two lamps: the black flange, the coloured cap (always), its LIT cap shown off the solver's state
  for (const [u, drv, col, colLit] of [[uP, 'skiPump', 'amber', 0xffb733], [uD, 'skiDn', 'green', 0x52ff7a]]) {
    const fl = K.Bag(), cap = K.Bag(), lit = K.Bag();
    K.revolve(fl, on(u, vC, 0.0008), nrmOut, [[0.00825, 0], [0.00825, 0.0026], [0.0074, 0.0030]], 24, true);
    fl.mesh(parent, matFor('hub'));
    const prof = [[0.0074, 0], [0.0074, 0.0100], [0.0068, 0.0118], [0.0050, 0.0132], [0.0026, 0.0139], [0, 0.0140]];
    K.revolve(cap, on(u, vC, 0.0030), nrmOut, prof, 24, true);
    cap.mesh(parent, matFor(col));
    const lg = gaugeAt(parent, 'edGauge_' + drv, on(u, vC, 0.0030), [1, 0, 0], drv, 'skiLamp', { k: 0 });
    K.revolve(lit, [0, 0, 0], nrmOut, prof.map(([r, h]) => [r * 1.02, h * 1.01]), 24, true);
    lit.mesh(lg, new THREE.MeshBasicMaterial({ userData: { progOwner: 'aircraft / instrument panel / ski lamp lit cap' }, color: colLit }));   // pre-ok: a lit lamp's cap (self-lit, as the dash's own)
    lg.visible = false;
  }
  // the pump's breaker (the Klixon's): its nut, its bushing, its black button with the rating's white face
  const cbN = K.Bag(), cb = K.Bag(), cbW = K.Bag();
  K.revolve(cbN, on(uB, vC, 0.0008), nrmOut, [[0.00825, 0], [0.00825, 0.0025], [0.0072, 0.0029]], 6, true);
  K.revolve(cbN, on(uB, vC, 0.0030), nrmOut, [[0.0056, 0], [0.0056, 0.0040]], 18, true);
  K.revolve(cb, on(uB, vC, 0.0070), nrmOut, [[0.0043, 0], [0.0043, 0.0085], [0.0036, 0.0090], [0, 0.0090]], 20, true);
  K.revolve(cbW, on(uB, vC, 0.0161), nrmOut, [[0.0030, 0], [0.0030, 0.0002]], 16, true);
  cbN.mesh(parent, matFor('barrel')); cb.mesh(parent, matFor('knob')); cbW.mesh(parent, matFor('needle'));
  // the loom: three wires (red, white, black) out of the box's back under the edge, dressed back into the dash, a tie
  const path = (dx, sag) => { const p0 = [-dx, -0.006, -0.004], p3 = [-(dx * 0.4 - 0.012), -0.060, 0.034];
    const out = []; for (let k = 0; k <= 16; k++) { const t = k / 16, m = 1 - t;
      out.push([p0[0] * m + p3[0] * t, p0[1] * m * m + (p0[1] - sag) * 2 * m * t + p3[1] * t * t, p0[2] * m * m + (-0.002) * 2 * m * t + p3[2] * t * t]); }
    return out; };
  K.sweep(wireR, path(-0.0045, 0.030), () => K.secRound(0.0012, 6), true);
  K.sweep(wireW, path(-0.0018, 0.032), () => K.secRound(0.0012, 6), true);
  K.sweep(wireK, path(0.0009, 0.034), () => K.secRound(0.0012, 6), true);
  K.boxIn(tie, [0.0018, -0.030, 0.004], [0.0050, 0.0013, 0.0032], X, Y, Z);
  wireR.mesh(parent, matFor('cap')); wireW.mesh(parent, matFor('needle')); wireK.mesh(parent, matFor('hub')); tie.mesh(parent, matFor('knob'));
  return g;
}
// GEAR-LEVER (the user's ruling, 8 Nov: "Arrow/RG style; red with horn; greens together; no press-to-test in v1; the
// lever only on retract builds"): THE LANDING GEAR SELECTOR, a Piper Arrow's. A black escutcheon 24 x 66 on the plate
// with a 7 x 44 slot, UP over it and DOWN under it on tapes; the lever pivots 30 mm INSIDE the dash on a lateral axis
// and comes out through the slot to a knob shaped as a little WHEEL (a black tyre on a white hub, its axle across the
// cockpit) - up in the gate is gear up, down is gear down (law 'gear': the handle ctl.gear, +-0.5 rad, the editor's
// pose down). Beside it the lamps (PANEL_GEN.gearLamps): a bezel and a lens per lamp, the lens a lamp CUP keyed
// gearG / gearR / gearB (the join buckets each key with its colour; the cockpit lights them off out.gear on the bus)
const GEAR_K = 0.50;
const GEAR_LAMP_COL = { gearG: 0x38ff5c, gearR: 0xff2a18, gearB: 0x3a86ff };
const gearLampMats = {};
function gearLampMat(key) {
  if (gearLampMats[key]) return gearLampMats[key];
  const Lg = window.CAGE_LIGHT;
  const m = Lg && Lg.cupMat ? Lg.cupMat(0, GEAR_LAMP_COL[key], true, key, 3) : matFor('amber');
  return (gearLampMats[key] = m);
}
const GEAR_TAPE = ['UP', 'DOWN'];
let gearTapeMat = null;
function gearTapeMaterial() {
  if (gearTapeMat) return gearTapeMat;
  const n = GEAR_TAPE.length;
  const cv = HAS_DOM ? document.createElement('canvas') : null;
  if (cv) { cv.width = 512; cv.height = 160 * n; }
  const tex = cv ? new THREE.CanvasTexture(cv) : null;
  if (tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; }
  gearTapeMat = new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / instrument panel / gear tape' }, map: tex, color: 0xffffff, roughness: 0.92, metalness: 0,
    transparent: true, alphaTest: 0.02, depthWrite: false, side: THREE.FrontSide });
  gearTapeMat.userData.aeroskin = 1;
  gearTapeMat.userData.panelSet = 'geartape';        // the join buckets it, the flight rebuilds it (material('geartape'))
  gearTapeMat.userData.inside = 1;
  const paint = () => {
    if (!cv) return;
    const g = cv.getContext('2d'), sh = labelSheet();
    if (!g || !g.clearRect) return;
    g.clearRect(0, 0, 512, 160 * n);
    const bi = sh ? sh.names.indexOf('blank') : -1;
    GEAR_TAPE.forEach((word, i) => {
      if (sh && sh.img && sh.img.complete && sh.img.naturalWidth && bi >= 0)
        g.drawImage(sh.img, 0, bi * sh.h, sh.w, sh.h, 0, i * 160, 512, 160);
      else { g.fillStyle = '#e6e1d5'; g.fillRect(24, i * 160 + 30, 464, 100); }
      g.fillStyle = '#1b1b1d'; g.font = `700 84px ${FONT_REG}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(word, 256, i * 160 + 84);
    });
    if (tex) tex.needsUpdate = true;
  };
  paint();
  const sh = labelSheet();
  if (sh && sh.img && !(sh.img.complete && sh.img.naturalWidth)) sh.img.addEventListener('load', paint);
  return gearTapeMat;
}
// the unit at the stand group's origin (the gate's centre); Lg = the layout's record (lamps, side), down = the pose
function gearLeverAt(parent, Lg, down) {
  const K = KIT(), PGn = PG();
  const GG = (PGn && PGn.GEAR_GATE) || { w: 0.024, h: 0.066, slot: 0.044, tapeY: 0.041, tapeW: 0.022, tapeH: 0.0068 };
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  // the escutcheon: four bars round the slot, 1.5 mm proud, a dark well behind the slot
  const esc = K.Bag(), well = K.Bag();
  const hw = GG.w / 2, hh = GG.h / 2, sw = 0.0035, sh = GG.slot / 2;
  K.boxIn(esc, [hw - (hw - sw) / 2, 0, -0.00075], [(hw - sw) / 2, hh, 0.00075], X, Y, Z);
  K.boxIn(esc, [-hw + (hw - sw) / 2, 0, -0.00075], [(hw - sw) / 2, hh, 0.00075], X, Y, Z);
  K.boxIn(esc, [0, sh + (hh - sh) / 2, -0.00075], [sw, (hh - sh) / 2, 0.00075], X, Y, Z);
  K.boxIn(esc, [0, -sh - (hh - sh) / 2, -0.00075], [sw, (hh - sh) / 2, 0.00075], X, Y, Z);
  K.boxIn(well, [0, 0, 0.010], [sw, sh, 0.010], X, Y, Z);
  esc.mesh(parent, matFor('plate')); well.mesh(parent, matFor('hub'));
  // the lever: the arm from the pivot through the slot, the wheel on its end
  const g = gaugeAt(parent, 'edGauge_gear', [0, 0, 0.030], [1, 0, 0], 'gear', 'gear', { k: GEAR_K, sgn: 1, padR: 0.022 });
  const arm = K.Bag(), tyre = K.Bag(), hub = K.Bag();
  K.revolve(arm, [0, 0, 0.004], [0, 0, -1], [[0.0024, 0], [0.0024, 0.074]], 14, true);
  const kc = [0, 0, -0.070];
  K.revolve(tyre, kc, [1, 0, 0], [[0.0062, -0.0058], [0.0098, -0.0060], [0.0119, -0.0045], [0.0127, 0], [0.0119, 0.0045],
                                   [0.0098, 0.0060], [0.0062, 0.0058], [0.0062, -0.0058]], 32, false);
  K.revolve(hub, kc, [1, 0, 0], [[0, -0.0050], [0.0064, -0.0050], [0.0064, 0.0050], [0, 0.0050]], 24, true);
  arm.mesh(g, matFor('lever')); tyre.mesh(g, matFor('knob')); hub.mesh(g, matFor('needle'));
  g.rotation.x = (down ? -1 : 1) * GEAR_K;
  // the lamps: a bezel ring and a domed lens, each lens its key's lamp cup
  const bez = K.Bag(), R0 = (PGn && PGn.GEAR_LAMP_R) || 0.0034;
  const lens = {};
  for (const l of Lg.lamps || []) {
    K.revolve(bez, [l.x, l.y, 0], [0, 0, -1], [[R0, 0.0002], [R0 + 0.0013, 0.0004], [R0 + 0.0011, 0.0024], [R0, 0.0026]], 20, false);
    const b = lens[l.k] || (lens[l.k] = K.Bag());
    K.revolve(b, [l.x, l.y, 0], [0, 0, -1], [[R0, 0.0010], [R0 * 0.8, 0.0028], [R0 * 0.45, 0.0036], [0, 0.0038]], 20, false);
  }
  bez.mesh(parent, matFor('bezel'));
  for (const k of Object.keys(lens)) lens[k].mesh(parent, gearLampMat(k));
  return g;
}
function keyAt(parent, x, y, z, pos) {
  const K = KIT();
  // THE KIT'S KEY when it is in, in the lock the user described: "a simple
  // chamfered cylinder, very thin, with an inside ridge and a keyhole with
  // the key slotted in. Metal material." The escutcheon is a 22 mm disc
  // chamfered at its rim, 2.5 mm proud, with a raised ring round the keyway;
  // the keyway a dark slot; the key stands out of it, its bow down, and
  // turns with the lock's law.
  if (hwGet('hw_key')) {
    const lock = K.Bag();
    // 15 mm radius, chamfered, 3 mm proud, an inside ridge round a keyway
    // the key's blade fills (session 4d: "slightly bigger so it can slot in
    // the full key")
    K.revolve(lock, [x, y, z + 0.0005], [0, 0, -1],
      [[0.0125, 0], [0.0125, 0.0020], [0.0112, 0.0032], [0.0072, 0.0032], [0.0066, 0.0044], [0.0052, 0.0044], [0.0046, 0.0032], [0.0046, 0.0022], [0, 0.0022]], 48, false);
    lock.mesh(parent, matFor('barrel'));
    // OFF sits at half past seven (session 4e, the user: "rotate it 45°"):
    // a wrapper turned 45° clockwise carries the key's group, so the law's
    // 30° steps run OFF 7:30 → L → R → BOTH 10:30 → START 11:30, the way an
    // ignition switch is marked
    const wrap = new THREE.Group();
    wrap.position.set(x, y, z - 0.0038);
    wrap.rotation.z = clockRad(45);
    parent.add(wrap);
    const g = gaugeAt(wrap, 'edGauge_key', [0, 0, 0], [0, 0, 1], 'key', 'key',
      { k: Math.PI / 6, sgn: 1, steps: ['off', 'l', 'r', 'both', 'start'] });
    // THE ROTOR TURNS WITH THE KEY (G291, the user: "if the key is slotted
    // 45°, the keyslot should also be rotated 45°"): the barrel's plug — a
    // 4.4 mm disc inside the ridge — and the keyway across it live in the
    // key's own group, so they wear the 45° and turn through the law's
    // steps with it; the escutcheon and the ridge stay put
    {
      const rotor = K.Bag(), way = K.Bag();
      K.revolve(rotor, [0, 0, 0.0016], [0, 0, -1], [[0.0044, 0], [0.0044, 0.0012], [0, 0.0012]], 32, false);
      K.boxIn(way, [0, 0, 0.0002], [0.0011, 0.0040, 0.0005], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
      rotor.mesh(g, matFor('barrel')); way.mesh(g, matFor('hub'));
    }
    // the key lies flat in its own x-y plane in the bake, blade toward +x,
    // bow at −x, 1.5 mm thick along z. In the lock: the blade INTO the lock
    // (pack +x → local +z), the blade's width up the keyway (pack y → local
    // −y), the thickness across (pack z → local +x); the blade's tip 12 mm
    // in, so 50 mm of key stands out toward the pilot
    const k = hwGet('hw_key');
    const kg = new THREE.Group();
    kg.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
      new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0), new THREE.Vector3(1, 0, 0)));
    // (4f: "much too big as it stands. It just needed to be thicker in its
    // slice thickness, not bigger overall") — 0.8 of the delivered 62 mm,
    // and twice as thick in the slice. IN THE PACK'S OWN AXES (G289, the
    // user: "the key looks odd, are you sure it did not get squeezed? Its
    // head should be round"): Object3D scales before it rotates, so the
    // three numbers are the pack's x (the blade's length), y (its width)
    // and z (the slice) — 4f wrote them in the lock's frame and stretched
    // the key 1.6 along its length while thinning the slice: an oval bow
    // and a wafer of a key. The bow is round again.
    kg.scale.set(0.8, 0.8, 1.6);
    // (G282, the user: "the key should be slotted in maybe 8 mm more") —
    // the blade's tip 20 mm in, 42 mm of key toward the pilot
    kg.position.set(0, 0, 0.020 - k.bb[3] * 0.8);
    for (const p of k.parts) { const m = new THREE.Mesh(p.geo, p.mat); m.userData.sharedGeo = true; kg.add(m); }
    g.add(kg);
    // THE RING (G446.2, the user: "let's fix the key's bow"): a flat key's
    // bow is symmetric about its blade, so seen from the seat its angle read
    // mod 180 - OFF at half past seven looked like half past one, and the
    // law's five steps could not be told apart. A split ring hangs off the
    // bow's hole, in the plane the hole's axis lies in (the key's thickness,
    // local x - so the ring faces the pilot as a circle), straight down the
    // key's own six o'clock; it turns in the key's group, so it reads OFF at
    // 7:30 -> BOTH 10:30 -> START 11:30 the way the wrapper meant. The bow
    // spans local z -0.030..-0.008 (pack x scaled 0.8 from the tip at
    // +0.020), its lower edge local y -0.0127 (pack +y, the wide lobe); the
    // hole 3 mm in from that edge, the ring 9 mm radius through it.
    {
      const R = 0.009, T = 0.0008;
      const yEdge = -k.bb[4] * 0.8, zBow = kg.position.z + (k.bb[0] + (k.bb[3] - k.bb[0]) * 0.2) * 0.8;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R, T, 8, 28), matFor('barrel'));
      ring.position.set(0, yEdge + 0.003 - R, zBow);
      ring.name = 'keyRing';
      g.add(ring);
    }
    const idx = ['off', 'l', 'r', 'both', 'start'].indexOf(pos || 'both');
    g.rotation.z = clockRad(30 * Math.max(0, idx));
    return g;
  }
  const lock = K.Bag();
  K.revolve(lock, [x, y, z + 0.0005], [0, 0, -1], [[0.0115, 0], [0.0115, 0.0015], [0.0100, 0.0028], [0.0068, 0.0028]], 32, false);   // the escutcheon
  K.revolve(lock, [x, y, z - 0.0028], [0, 0, -1], [[0.0068, 0], [0.0064, 0.0035], [0.0058, 0.0042], [0, 0.0042]], 32, false);      // the barrel
  lock.mesh(parent, matFor('barrel'));
  const way = K.Bag();                                  // the keyway, dark
  K.boxIn(way, [x, y, z - 0.0070], [0.0010, 0.0038, 0.0003], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  way.mesh(parent, matFor('hub'));
  const g = gaugeAt(parent, 'edGauge_key', [x, y, z - 0.0070], [0, 0, 1], 'key', 'key',
    { k: Math.PI / 6, sgn: 1, steps: ['off', 'l', 'r', 'both', 'start'] });
  const kb = K.Bag();
  // the blade: in the keyway, out to the neck
  K.boxIn(kb, [0, -0.0035, -0.0012], [0.0009, 0.0060, 0.0009], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  // the neck: the flat shank between the lock and the bow
  bevelBlockInto(kb, 0, -0.0125, -0.0010, -0.0030, 0.0030, 0.0040, 0.0006);
  // the bow: a flat ring, 17 mm across with a 6 mm hole, 2 mm thick
  K.revolve(kb, [0, -0.0235, -0.0010], [0, 0, -1],
    [[0.0030, 0], [0.0085, 0], [0.0085, 0.0020], [0.0030, 0.0020], [0.0030, 0]], 28, false);
  kb.mesh(g, matFor('key'));
  // the bittings: three dark notches along the blade's edge
  const bits = K.Bag();
  for (const [yy, d] of [[-0.0020, 0.0006], [-0.0042, 0.0009], [-0.0064, 0.0005]])
    K.boxIn(bits, [-0.0009 + d / 2, yy, -0.0012], [d / 2, 0.0007, 0.0010], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  bits.mesh(g, matFor('hub'));
  const idx = ['off', 'l', 'r', 'both', 'start'].indexOf(pos || 'both');
  g.rotation.z = clockRad(30 * Math.max(0, idx));
  return g;
}

// ---- G2802: THE BREAKERS (AVIONICS-GPS phase 2) -------------------------------------
// A push-to-reset thermal breaker (a Klixon 7274's size): a plated 9 mm collar on the plate, a black 6 mm button
// standing out of it with a white band round its foot that shows only when the button is OUT - pulled by the hand
// or popped by an overload (the bus, 31_elec.js). Law 'switch', k 0, a 4 mm slide on `cb_<key>` (1 = out), its own
// 7 mm pick pad (the 16 mm pitch would let the generic pad pick the neighbour).
function breakerAt(parent, x, y, z, key, out) {
  const K = KIT();
  const base = K.Bag();
  K.revolve(base, [x, y, z + 0.0005], [0, 0, -1],
    [[0.0045, 0], [0.0045, 0.0018], [0.0038, 0.0026], [0, 0.0026]], 24, false);
  base.mesh(parent, matFor('barrel'));
  const g = gaugeAt(parent, 'edGauge_cb_' + key, [x, y, z - 0.0026], [0, 0, 1], 'cb_' + key, 'switch',
    { k: 0, sgn: 1, slide: [0, 0, -0.004], slideDrive: 'cb_' + key, padR: 0.007 });
  const btn = K.Bag();
  K.revolve(btn, [0, 0, 0.0040], [0, 0, -1],
    [[0.0030, 0], [0.0030, 0.0095], [0.0025, 0.0102], [0, 0.0102]], 20, false);
  btn.mesh(g, matFor('knob'));
  const band = K.Bag();                               // the white band, inside the collar while the button is in
  K.revolve(band, [0, 0, 0.0038], [0, 0, -1], [[0.00305, 0], [0.00305, 0.0034], [0, 0.0034]], 20, false);
  band.mesh(g, matFor('needle'));
  if (out) g.position.z -= 0.004;
  return g;
}
// the tape over the row: each breaker's name and its rating, on one canvas (`panelSet: 'cbtape'`, the reg tape's
// contract: one material the join buckets and the flight rebuilds through material('cbtape')), repainted when the
// row changes. Cells left to right are the row's +x first (the mirror rule: u runs against x).
const CB_LABEL = { fuel: 'FUEL', volts: 'VOLT', aiE: 'ATT', turn: 'TURN', hobbs: 'HOBBS', com: 'COM', xpdr: 'XPDR',
                   nav: 'NAV', gps: 'GPS', field: 'ALT FLD', navLt: 'NAV LT', beaconLt: 'BCN', landLt: 'LDG',
                   taxiLt: 'TAXI', cabinLt: 'CABIN' };
let cbMat = null, cbCv = null, cbTex = null, cbSig = null;
function cbTapeMaterial(rows) {
  if (!cbMat) {
    cbCv = HAS_DOM ? document.createElement('canvas') : null;
    if (cbCv) { cbCv.width = 1024; cbCv.height = 96; }
    cbTex = cbCv ? new THREE.CanvasTexture(cbCv) : null;
    if (cbTex) { cbTex.colorSpace = THREE.SRGBColorSpace; cbTex.anisotropy = 8; }
    cbMat = new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / instrument panel / breaker tape' }, map: cbTex, color: 0xffffff, roughness: 0.92, metalness: 0,
      transparent: true, alphaTest: 0.02, depthWrite: false, side: THREE.FrontSide });
    cbMat.userData.aeroskin = 1;
    cbMat.userData.panelSet = 'cbtape';
    cbMat.userData.inside = 1;
  }
  // `rows`: [[{key, A}]] - one band of the canvas per row, the row's cells left to right (+x first)
  if (rows && cbCv) {
    const sig = JSON.stringify(rows.map(r => r.map(b => [b.key, b.A])));
    if (sig !== cbSig) {
      cbSig = sig;
      const g = cbCv.getContext('2d');
      if (g && g.clearRect) {
        const nMax = Math.max(1, ...rows.map(r => r.length)), cw = Math.min(160, Math.floor(2048 / nMax));
        cbCv.width = cw * nMax; cbCv.height = 96 * rows.length;
        g.clearRect(0, 0, cbCv.width, cbCv.height);
        g.textAlign = 'center'; g.textBaseline = 'middle';
        rows.forEach((r, ri) => r.forEach((b, i) => {
          const x0 = i * cw, y0 = ri * 96;
          g.fillStyle = '#e6e1d5'; g.fillRect(x0 + 4, y0 + 6, cw - 8, 84);
          g.fillStyle = '#1b1b1d';
          g.font = `700 ${cw >= 120 ? 26 : 20}px ${FONT_REG}`;
          g.fillText(CB_LABEL[b.key] || String(b.key).toUpperCase(), x0 + cw / 2, y0 + 32);
          g.font = `600 30px ${FONT_REG}`;
          g.fillText(b.A ? String(b.A) : '', x0 + cw / 2, y0 + 68);
        }));
        if (cbTex) cbTex.needsUpdate = true;
      }
    }
  }
  return cbMat;
}
// ---- G2803: THE GPS UNIT ------------------------------------------------------------
// the fitted GPS's face (GEN_AVIONICS.gps[kind].face), or null with none fitted
function gpsFace(R) {
  const k = R && R.avionics && R.avionics.gps;
  const row = k && k !== 'none' && typeof GEN_AVIONICS !== 'undefined' && GEN_AVIONICS.gps[k];
  return row && row.face ? Object.assign({}, row.face) : null;
}
// G2815: the screens the fit asks the dash for - one unit on the pilot's line (or a single 10 in display on the
// passenger's), or a pair: the PFD on the pilot's line, the MFD towards the panel's middle
function gpsScreens(R) {
  const f = gpsFace(R);
  if (!f) return [];
  const kd = SY.layoutV === 2 ? { kind: R.avionics.gps } : {};   // (v2 reads the kind: a navigator's side, a glass PFD's)
  if (f.n === 2) return [Object.assign({ k: 'gps', line: 'pilot' }, kd, f), Object.assign({ k: 'gps2', line: 'centre' }, kd, f)];
  return [Object.assign({ k: 'gps', cradle: R.avionics.gps === 'portable', line: R.avionics.gpsSide === 'copilot' ? 'copilot' : 'pilot' },
                       SY.layoutV === 2 ? { kind: R.avionics.gps } : {}, f)];
}
// the screen's material is the moving map's own (src/viewer/gps_face.js: FLYDIY_GPS.material(), one instance the
// shed, the flight and a parked aeroplane share); a page without it (the bench) gets a dark glass in its place
let gpsFallback = null, gpsFallback2 = null;
function gpsMaterial(aspect, kind, ui) {
  const G = typeof window !== 'undefined' ? window.FLYDIY_GPS : null;
  // (the unit stands in the shed off, its name on the glass - app.js puts it back in standby on the way into the
  // garage; a flight's bind darkens it and the bus lights it; while a flight holds it, this call changes nothing)
  if (G && typeof G.material === 'function') { const m = G.material(aspect, kind, ui || 0); if (m) return m; }
  if (ui) {                                         // (G2815: a pair's second display, on a page without the module)
    if (!gpsFallback2) { gpsFallback2 = new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / instrument panel / gps second screen fallback' }, color: 0x0b0d10, roughness: 0.25, metalness: 0, side: THREE.FrontSide });
      gpsFallback2.userData.aeroskin = 1; gpsFallback2.userData.panelSet = 'gps2'; gpsFallback2.userData.inside = 1; }
    return gpsFallback2;
  }
  if (!gpsFallback) {
    gpsFallback = new THREE.MeshStandardMaterial({ userData: { progOwner: 'aircraft / instrument panel / gps screen fallback' }, color: 0x0b0d10, roughness: 0.25, metalness: 0, side: THREE.FrontSide });
    gpsFallback.userData.aeroskin = 1; gpsFallback.userData.panelSet = 'gps'; gpsFallback.userData.inside = 1;
  }
  return gpsFallback;
}
// the unit: a bevelled block 10 mm proud of the plate, its screen one quad 0.3 mm proud of that, and two knobs
// where the face leaves a margin beside the screen (the pilot's right, -x)
// G2812 (the user, 27 Oct: "fix the bezel so the screen fills it ... a few generic buttons straight on the GPS ...
// accurately modelled in 3D, with a professional look"). THE UNIT, round its screen: a housing with rounded corners and
// a chamfered front edge (bevelBlockInto drew it on its side: its sweep runs the first half-size along y - the 198 mm
// glass unit stood 198 tall round a 93 mm screen), the screen behind a gloss lip, four SOFTKEYS - generic, their
// labels painted on the screen at each key (gps_face.js, the same KEYS order) - and on a face with the room, the dual
// concentric knob on the pilot's right. Cage frame: +x is the pilot's LEFT (the mirror rule), the front is -z.
// A softkey is a gauge on the `gpskey` law (cockpit.js: a click presses it 1.2 mm in and calls FLYDIY_GPS.key).
const GPS_KEYS = ['rngDn', 'rngUp', 'orient', 'page'];      // (gps_face.js KEYS: the left-to-right order on the glass)
// a rounded rectangle, half-sizes hx (x) by hy (y), corner radius rad, in the kit sweep's (u, v) = (y, x) plane
const roundSect = (hx, hy, rad) => {
  const o = [], n = 5, r = Math.max(0, Math.min(rad, hx, hy));
  for (const [cx, cy, a0] of [[hx - r, hy - r, 0], [-hx + r, hy - r, 90], [-hx + r, -hy + r, 180], [hx - r, -hy + r, 270]])
    for (let i = 0; i <= n; i++) { const a = (a0 + 90 * i / n) * Math.PI / 180; o.push([cy + r * Math.sin(a), cx + r * Math.cos(a)]); }
  return o;
};
// a rounded block standing OUT of its plane (-z) from z0 to z1, its front edge chamfered by ch
function roundBlockInto(bag, x, y, z0, z1, hx, hy, rad, ch) {
  KIT().sweep(bag, [[x, y, z0], [x, y, z1 + ch], [x, y, z1]],
    t => (t > 0.99 ? roundSect(hx - ch, hy - ch, rad - ch * 0.6) : roundSect(hx, hy, rad)), true, [0, 1, 0]);
}
// the unit's plan: where the screen, the keys and the knob sit on a face (shared with GATE GPSFACE).
// G2815: a 10 in display (face.knobs 'both', face.keysN caps of which face.keySlots switch): its screen centred, a dual
// knob in each margin, a row of keysN caps under the glass (P.keys the four that switch, P.caps the rest).
// G2814: and every unit's POWER BUTTON (P.pwr): above the knob on the pilot's right, above the left knob on a 10 in
// display, at the right end of the key band on a portable
function gpsPlan(S, keysAt, knob, face) {
  face = face || {};
  const W = S.w, H = S.h, sw = S.sw, sh = S.sh, both = face.knobs === 'both';
  const m = Math.min(0.007, Math.max(0.003, (H - sh) / 2 - 0.0005));          // the frame round the glass
  const P = { W, H, sw, sh, m, keys: [], caps: [], knob: null, knob2: null, pwr: null };
  let yk = 0, ky = 0;
  if (keysAt === 'left') {
    const kw = 0.011, colX = W / 2 - m - kw / 2;                                   // a column on the pilot's left
    P.xs = colX - kw / 2 - 0.004 - sw / 2; P.ys = 0;
    for (let i = 0; i < GPS_KEYS.length; i++)
      P.keys.push({ k: GPS_KEYS[i], x: colX, y: sh / 2 - (i + 0.5) * sh / GPS_KEYS.length, hx: kw / 2, hy: Math.min(0.0032, sh / GPS_KEYS.length / 2 - 0.0012) });
  } else {
    P.xs = both ? 0 : knob ? W / 2 - m - sw / 2 : 0; P.ys = H / 2 - m - sh / 2;  // the screen at the top (left of the knob)
    const band = (P.ys - sh / 2) + H / 2;
    yk = -H / 2 + band / 2;                                                        // the band under it
    const nK = face.keysN > GPS_KEYS.length && Array.isArray(face.keySlots) ? face.keysN : GPS_KEYS.length;
    const kx = Math.min(0.0062, sw / nK / 2 - 0.003);
    ky = Math.min(0.0034, band / 2 - 0.0022);
    if (ky > 0.0015)
      for (let c = 0; c < nK; c++) {
        const j = nK === GPS_KEYS.length ? c : face.keySlots.indexOf(c), x = P.xs + sw / 2 - (c + 0.5) * sw / nK;
        if (j >= 0) P.keys.push({ k: GPS_KEYS[j], x, y: yk, hx: kx, hy: ky }); else P.caps.push({ x, y: yk, hx: kx, hy: ky });
      }
  }
  // the knob: in the margin on the pilot's right (-x) when it is wide enough (both margins on a 10 in display)
  const right = (P.xs - sw / 2) + W / 2;
  if (knob && right >= 0.016) P.knob = { x: -W / 2 + right / 2, y: keysAt === 'left' ? 0 : P.ys, r: Math.min(0.0075, right / 2 - 0.003) };
  if (both && P.knob) P.knob2 = { x: -P.knob.x, y: P.knob.y, r: P.knob.r };
  // the power button, 3 mm round
  const kb = both ? P.knob2 : P.knob;
  if (kb) {
    const top = kb.y + kb.r * 1.12, room = H / 2 - 0.002 - top;
    P.pwr = room >= 0.009 ? { x: kb.x, y: top + room / 2, r: 0.003 } : { x: kb.x, y: kb.y - kb.r * 1.12 - 0.0055, r: 0.003 };
  } else if (keysAt !== 'left' && ky > 0.0015) {
    const side = W / 2 - (P.xs + sw / 2 > -P.xs + sw / 2 ? P.xs + sw / 2 : sw / 2);
    if (side >= 0.008) P.pwr = { x: -W / 2 + side / 2, y: yk, r: Math.min(0.003, side / 2 - 0.0012) };
  }
  return P;
}
function gpsUnitAt(parent, S, kind, ui) {
  const K = KIT();
  const AV = typeof GEN_AVIONICS !== 'undefined' ? GEN_AVIONICS : null;
  const face = (AV && AV.gps[kind] && AV.gps[kind].face) || {};
  const keysAt = S.keys || face.keys || 'below';
  const P = gpsPlan(S, keysAt, S.knob != null ? !!S.knob : !!face.knob, face);
  const sfx = ui ? '2' : '', zF = -0.010;                                         // (G2815: the second display's names)
  // the housing: 10 mm proud, 4 mm corners, a 1.2 mm chamfer round its front
  const bez = K.Bag();
  roundBlockInto(bez, 0, 0, 0.0005, zF, P.W / 2, P.H / 2, 0.004, 0.0012);
  bez.mesh(parent, matFor('hub'));                  // (near-black: the keys and the knob read against it)
  // the glass's lip: a gloss frame 0.8 mm proud of the housing round the screen
  const lip = K.Bag(), lw = 0.0016, zl = zF - 0.0004, ez = 0.0004;
  const hw = P.sw / 2, hh = P.sh / 2;
  K.boxIn(lip, [P.xs, P.ys + hh + lw / 2, zl], [hw + lw, lw / 2, ez], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  K.boxIn(lip, [P.xs, P.ys - hh - lw / 2, zl], [hw + lw, lw / 2, ez], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  K.boxIn(lip, [P.xs + hw + lw / 2, P.ys, zl], [lw / 2, hh, ez], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  K.boxIn(lip, [P.xs - hw - lw / 2, P.ys, zl], [lw / 2, hh, ez], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  lip.mesh(parent, matFor('ball'));
  // the screen: one quad, flush with the lip's inner edge (u runs against x: the mirror rule)
  const sb = UVBag(gpsMaterial(P.sw / P.sh, kind, ui)), z = zF - 0.0003;
  sb.v([P.xs + hw, P.ys - hh, z], [0, 0]); sb.v([P.xs - hw, P.ys - hh, z], [1, 0]);
  sb.v([P.xs - hw, P.ys + hh, z], [1, 1]); sb.v([P.xs + hw, P.ys + hh, z], [0, 1]);
  sb.quad(0, 1, 2, 3);
  sb.mesh(parent, 'edGauge_gps' + sfx);
  // THE SOFTKEYS: a rounded cap 2.2 mm proud, its front chamfered, on its own gauge (press: 1.2 mm in, gk_<key>; a pair's
  // second display gk1_<key>)
  for (const q of P.keys) {
    const g = gaugeAt(parent, 'edGauge_gps' + sfx + 'key_' + q.k, [q.x, q.y, zF], [0, 0, 1], 'gk' + (ui ? '1' : '') + '_' + q.k, 'gpskey',
      { k: 0, sgn: 1, slide: [0, 0, 0.0012], slideDrive: 'gk' + (ui ? '1' : '') + '_' + q.k, padR: Math.min(0.008, Math.max(q.hx, q.hy) + 0.002) });
    const cap = K.Bag();
    roundBlockInto(cap, 0, 0, 0.0004, -0.0022, q.hx, q.hy, Math.min(q.hx, q.hy) * 0.55, 0.0006);
    cap.mesh(g, matFor('grip'));
    // its legend, inlaid white on the cap: - (range down), + (range up), a chevron (north / track up), stacked bars (page).
    // G2813: not on the glass units - their keys are the page's (the PFD's SVT and TERR, the map's range), so their caps
    // are blank and their labels are painted on the glass over each, as a Garmin's softkeys
    if (PFD_KINDS_3D[kind]) continue;
    const lg = K.Bag(), zt = -0.0022 - 0.0001, t = 0.00045, s2 = Math.min(q.hx, q.hy) * 0.55;
    const bar = (cx, cy, hl, a) => { const c = Math.cos(a), sn = Math.sin(a);
      K.boxIn(lg, [cx, cy, zt], [hl, t, 0.00012], [c, sn, 0], [-sn, c, 0], [0, 0, 1]); };
    if (q.k === 'rngDn') bar(0, 0, s2, 0);
    else if (q.k === 'rngUp') { bar(0, 0, s2, 0); bar(0, 0, s2, Math.PI / 2); }
    else if (q.k === 'orient') { bar(s2 * 0.42, s2 * 0.05, s2 * 0.62, -0.85); bar(-s2 * 0.42, s2 * 0.05, s2 * 0.62, 0.85); }   // a chevron, point up
    else if (q.k === 'page') { bar(0, s2 * 0.42, s2 * 0.85, 0); bar(0, -s2 * 0.42, s2 * 0.85, 0); }
    lg.mesh(g, matFor('needle'));
  }
  // G2815: the row's other caps (a 10 in display's twelve; these do nothing yet), one mesh
  if (P.caps.length) {
    const cb = K.Bag();
    for (const q of P.caps) roundBlockInto(cb, q.x, q.y, 0.0004 + zF, zF - 0.0022, q.hx, q.hy, Math.min(q.hx, q.hy) * 0.55, 0.0006);
    cb.mesh(parent, matFor('grip'));
  }
  // THE DUAL KNOB: an outer ring with a ridged grip and an inner knob standing out of it, on a collar (one each side on
  // a 10 in display)
  for (const kn of [P.knob, P.knob2]) {
    if (!kn) continue;
    const kb = K.Bag(), r = kn.r, x = kn.x, y = kn.y;
    K.revolve(kb, [x, y, zF], [0, 0, -1], [[r * 1.12, 0], [r * 1.12, 0.0012], [0, 0.0012]], 28, false);   // the collar
    kb.mesh(parent, matFor('barrel'));
    const ko = K.Bag();
    K.sweep(ko, [[x, y, zF - 0.0012], [x, y, zF - 0.0072]], () => ridgedSect(r, 18, 0.06, 54), true, [0, 1, 0]);
    ko.mesh(parent, matFor('grip'));                    // the outer ring
    const ki = K.Bag();
    K.revolve(ki, [x, y, zF - 0.0072], [0, 0, -1], [[r * 0.62, 0], [r * 0.62, 0.0062], [r * 0.55, 0.0070], [0, 0.0070]], 28, false);
    ki.mesh(parent, matFor('knob'));                    // the inner knob
  }
  // G2814: THE POWER BUTTON (the user: "the button should be clickable, like the light buttons. In the garage, it shows
  // OFF, and ON in the world"): a latching push button on the `switch` law (sw_gps, a pair's second sw_gps2) - out in
  // the shed, 1 mm in when on (cockpit.js turns it on at the bind; a click turns the display off and on again); a
  // power symbol inlaid on its cap
  if (P.pwr) {
    const q = P.pwr, drv = ui ? 'sw_gps2' : 'sw_gps';
    const g = gaugeAt(parent, 'edGauge_gpspwr' + sfx, [q.x, q.y, zF], [0, 0, 1], drv, 'switch',
      { k: 0, sgn: 1, slide: [0, 0, 0.0010], slideDrive: drv, padR: Math.max(0.006, q.r + 0.003) });
    const pb = K.Bag(), r = q.r;
    K.revolve(pb, [0, 0, 0.0004], [0, 0, -1], [[r, 0], [r, 0.0020], [r * 0.82, 0.0026], [0, 0.0026]], 24, false);
    pb.mesh(g, matFor('grip'));
    const lg = K.Bag(), zt = -0.0022 - 0.0001, rr = r * 0.52, t = 0.00035;
    for (let i = 1; i < 8; i++) {                       // the ring, open at the top
      const a = Math.PI / 2 + i * Math.PI * 2 / 8, c = Math.cos(a), sn = Math.sin(a);
      K.boxIn(lg, [rr * c, rr * sn, zt], [rr * 0.32, t, 0.00012], [-sn, c, 0], [-c, -sn, 0], [0, 0, 1]);
    }
    K.boxIn(lg, [0, rr * 0.55, zt], [t, rr * 0.55, 0.00012], [1, 0, 0], [0, 1, 0], [0, 0, 1]);   // the bar through it
    lg.mesh(g, matFor('needle'));
  }
}
const PFD_KINDS_3D = { glass: 1, flat: 1, flatPair: 1 };

// ---- the build ------------------------------------------------------------------
const EXT_LIGHTS = ['taxi', 'beacon', 'land', 'nav'];
const INT_LIGHTS = ['flood', 'instr', 'pedal', 'pax'];
// G2796: each light fitted on its own (_cage_light.js `li_<k>Fit`, 1 by default)
const litFitted = (P, k) => !P || P['li_' + k + 'Fit'] == null || !!+P['li_' + k + 'Fit'];
let LAST = null, fontsWaited = false, extrasSig = null;
// THE HOLES (G279): [{ g (the dial's group), r }] as built, resolved by
// `holesIn(parent)` to centres in the parent's frame once the tree stands
let HOLES = [];
function holesIn(parent) {
  parent.updateWorldMatrix(true, true);
  const v = new THREE.Vector3();
  return HOLES.slice(0, 2).map(h => {
    h.g.getWorldPosition(v); parent.worldToLocal(v);
    return { x: +v.x.toFixed(4), y: +v.y.toFixed(4), z: +v.z.toFixed(4), r: +h.r.toFixed(4) };
  });
}
function build(parent, A, P, pilotX) {
  HOLES = [];
  const G = PG(), K = KIT();
  if (!G || !K) return null;
  MOVING = [];
  const R = resolve(P);
  if (!R) return null;
  const units = R.units;
  const radios = ['com', 'xpdr', 'nav'].filter(k => R.avionics[k] !== 'none');   // G2808: the NAV head drawn
  const lightsOn = P && +P.lightOn;
  const L = G.layout(A, {
    items: R.items, side: R.side, pilotX, radios,
    elec: { hasBus: R.hasBus, altA: R.altA },
    avionics: ['com', 'xpdr', 'nav', 'gps'].some(k => R.avionics[k] !== 'none'),   // G2801: the avionics bus's master
    energyKind: R.energyKind,                                 // G442.1: the key's kind (a pack's power key)
    handProp: !!(R.elec && R.elec.starter === 'none'),         // WS-045: no starter fitted - no ignition key drawn
    // G2796: a switch only for a light that is FITTED
    extLights: lightsOn && +P.lightSw ? EXT_LIGHTS.filter(k => litFitted(P, k)) : [],
    intLights: lightsOn && +P.lightSw ? INT_LIGHTS.filter(k => litFitted(P, k)) : [],
    // G335; WS-030: no flaps fitted, no flap switch either (the crew layer's own test)
    flapSwitch: P && Math.round(+P.flapCtl || 0) === 1 && (!window.CAGE_FLAPS_FITTED || window.CAGE_FLAPS_FITTED(P)),
    skiSwitch: P && Math.round(+P.gearSki || 0) === 3 && !+P.gearRetract && !+P.gearFloats,   // SKIS: the wheel-skis' selector
    swStyle: (SY.look && SY.look.sw) || 'toggle',             // G371
    // G2802 / G2803: the breaker row and the GPS unit, placed in what the dials and switches left free
    breakers: (R.breakers || []).map(b => b.key),
    screens: gpsScreens(R),
    // ENGUNITS E3: the engine selector, above four engines only (the key absent on every other build). Off the unit list, as a
    // derived read: the crew's levers' rule (_cage_crew.js leverPlan)
    ...(engSelOf(P) > 4 ? { engSel: engSelOf(P) } : {}),
    // GEAR-LEVER: the selector and its lamps, a retracting gear's only (the key absent on every other build)
    ...(gearLeverOf(P) ? { gearLever: gearLeverOf(P) } : {}),
    // WS-553: the v2 rules (GPS, then the controls in groups, then the dials; the pilot's and the passenger's sides)
    ...(SY.layoutV === 2 ? { layoutV: 2 } : {}),
  });
  // WEIGHT STUDY (the user, 13 Nov: no dashboard, the gauges in glider size on a small mount): THE INSTRUMENT POD
  // (cage instPod, the dash off): the fitted dials in ONE ROW of 57 mm faces (GEN_INSTR_POD.d) centred on the pilot's
  // line at the band's middle, on a moulded pod drawn below with its stalk to the floor. No switch row: a pod build has
  // no electrics to switch (the key stays, a pack's)
  const POD = !!(P && +P.instPod && !+P.intDash);
  if (POD) {
    const DS = (typeof GEN_INSTR_POD !== 'undefined' && GEN_INSTR_POD.d) || 0.0572, GP = 0.008;
    const row = L.dials.filter(d => !d.coaming), n = row.length, x0 = Number.isFinite(pilotX) ? pilotX : 0;
    // WHERE: not the dash's place (a long nose puts that outside the skin, ahead of the screen) - the pilot's: podZ
    // ahead of the seat back, podY over the floor there (the cage's instPodZ / instPodY, absent at these)
    const zP = (A.zBack != null ? A.zBack : L.zFace - 0.8) + (P.instPodZ != null ? +P.instPodZ : 0.80);
    const fl = A.floorAt ? A.floorAt(zP) : null;
    const yP = (Number.isFinite(fl) ? fl : L.yMid - 0.4) + (P.instPodY != null ? +P.instPodY : 0.42);
    row.forEach((d, i) => { d.cx = x0 + (i - (n - 1) / 2) * (DS + GP); d.cy = yP; d.r = DS / 2; });
    L.pod = { x: x0, y: yP, z: zP, w: n * (DS + GP) - GP, h: DS };
  }
  const grp = new THREE.Group();
  grp.name = 'edPanel';
  parent.add(grp);
  // THE PLATE'S OWN FRAME (session 4b): the dials stand on the dash's face
  // plate, which the crew measured (A.face → L.plane): the group's origin is
  // the plate's top-centre, its +y runs up the plate and its +z is the
  // plate's normal into the dash, so the lean the cage draws the plate with
  // is the group's rotation and every builder keeps its flat (x, y, z). A
  // dial's cage y becomes a distance along the plate; z = 0 IS the plate.
  // Without a measured plate (the bench's flat dash, an older crew record)
  // the frame sits at the band's face, unrotated, as before.
  const PL = POD ? null : L.plane;                         // (the pod: its own upright frame at its own station)
  const face = new THREE.Group();
  face.name = 'edPanelFace';
  if (PL) { face.position.set(0, PL.yTop, PL.zTop); face.rotation.x = -PL.tilt; }
  else face.position.set(0, 0, POD && L.pod ? L.pod.z : L.zFace);
  grp.add(face);
  const cosT = PL ? Math.cos(PL.tilt) : 1;
  // (the instrument pod's shell and stalk, in the face's frame: +z into where the dash was, y up)
  if (POD && L.pod) {
    const Q = L.pod, mg = 0.012, dep = 0.035, sh = K.Bag(), st = K.Bag();
    const yc = PL ? (Q.y - PL.yTop) / cosT : Q.y;
    K.boxIn(sh, [Q.x, yc, dep], [Q.w / 2 + mg, Q.h / 2 + mg, dep], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
    sh.mesh(face, matFor('plate'));
    const zCage = Q.z + dep, yF = A.floorAt ? A.floorAt(zCage) : null;
    const yBot = Number.isFinite(yF) ? (PL ? (yF - PL.yTop) / cosT : yF) : yc - 0.30;
    if (yBot < yc - Q.h / 2 - mg - 0.02) {
      K.tube(st, [Q.x, yc - Q.h / 2 - mg, dep + 0.01], [Q.x, yBot, dep + 0.05], 0.011, 10);
      st.mesh(face, matFor('plate'));
    }
  }
  const ly = cy => PL ? (cy - PL.yTop) / cosT : cy;       // cage y → along the plate
  // ...and the plate's own depth there (session 4c): the fitted plane is
  // within millimetres of the plate, and millimetres are what a face's
  // standing needs — each dial and switch is seated at the plate's
  // measured z under it, as an offset along the frame's normal
  const dzAt = (cx, cy) => {
    if (!PL || !A.face || !A.face.depthAt) return 0;
    const zPlane = PL.zTop + (PL.yTop - cy) * Math.tan(PL.tilt);
    return (A.face.depthAt(cx, cy) - zPlane) * cosT;
  };
  const zF0 = 0;                                           // the fitted plane
  // ...and its LOCAL NORMAL (session 4c, the user: "you struggle matching
  // the pitch of those to align them with the dashboard plane"): seating a
  // dial's centre on the plate is not enough on a curved plate — its lower
  // half went behind the surface. Each dial and switch stands in its own
  // group, turned to the plate's slope under it (the chord across its own
  // width and height), so its face lies ON the plate all round.
  const slopeAt = (cx, cy, h) => {
    if (!PL || !A.face || !A.face.depthAt) return [0, 0];
    const sy = (dzAt(cx, cy + h) - dzAt(cx, cy - h)) / (2 * h / cosT);   // along the plate, up
    const sx = (dzAt(cx + h, cy) - dzAt(cx - h, cy)) / (2 * h);           // across
    return [Math.atan(sy), -Math.atan(sx)];                                // rotation.x, rotation.y
  };
  const standOn = (cx, cy, r) => {                         // a group on the plate at a cage (cx, cy)
    const g2 = new THREE.Group();
    g2.position.set(cx, ly(cy), zF0 + dzAt(cx, cy));
    const [rx, ry] = slopeAt(cx, cy, Math.max(0.01, r * 0.8));
    g2.rotation.set(rx, ry, 0);
    face.add(g2);
    return g2;
  };
  // ---- the atlas: a slot per face, a strip for the ball, roses for the cards
  const faces = [];
  let slot = 0;
  const slotOf = {};
  const want = (key, painter) => { slotOf[key] = slot; faces.push({ key, slot: slot++, painter }); return slotOf[key]; };
  // a strip takes four slots in one row: start it on a row boundary
  const wantWide = (key, painter, n) => {
    if (slot % G.COLS > G.COLS - n) slot = Math.ceil(slot / G.COLS) * G.COLS;
    slotOf[key] = slot; faces.push({ key, slot, painter, wide: n }); slot += n; return slotOf[key];
  };
  for (const d of L.dials) {
    if (d.k === 'compass') { wantWide('compass:strip', 'compassStrip', 4); continue; }
    if (d.k === 'dg') { want('dg', 'dg'); want('dg:rose', 'rose'); continue; }
    if (d.k === 'ai' || d.k === 'aiE') { want(d.k, 'ai'); want(d.k + ':ball', 'aiBall'); continue; }
    want(d.k, G.FACES[d.k] ? G.FACES[d.k].painter : null);
  }
  const facts = scaleFacts(P);
  const sig = JSON.stringify([units, faces.map(f => f.key), facts]);
  const cv = atlas();
  if (sig !== atlasSig) {
    const g2 = cv.getContext('2d');
    G.paintAtlas(g2, faces, units, facts);
    atlasSig = sig;
    if (atlasTex) { atlasDown(); atlasTex.needsUpdate = true; }
  }
  const fm = facesMaterial();
  fm.emissiveIntensity = faceDim(P) * 1.6;  // pre-ok: the cage's face drive (garage); in flight CK.glow drives it x P
  // ---- the dials
  const bowl = K.Bag(), symC = K.Bag();
  const rest = G.REST;
  for (const d of L.dials) {
    const r = d.r;
    // on the plate: the dial's own group, and (0, 0, 0) is its centre on the
    // plate's surface; on the coaming: the panel's own frame
    const dg = d.coaming ? null : standOn(d.cx, d.cy, r);
    const cx = d.coaming ? d.cx : 0;
    const cy = d.coaming ? d.cy : 0;
    const zF = 0;
    const bez = K.Bag(), hub = K.Bag(), sym = K.Bag(), plate = K.Bag(), can = K.Bag();
    const screw = K.Bag(), slotB = K.Bag(), post = K.Bag(), postLens = K.Bag();
    const faceBag = UVBag(fm), aoBag = UVBag(aoMaterial());
    if (d.coaming) {
      // THE COMPASS: a bowl standing on the coaming, the card turning inside
      // it, read through the aft window. The bowl is a revolve about +y. It
      // is not on the plate: it stands on the glareshield, in the panel's
      // own (unrotated) group, a little forward of the lip.
      const zc = d.z != null ? d.z : (A.dashAftZ != null ? A.dashAftZ : L.zFace) + 0.045;
      // the bowl: a base cup, a cap, and the aft half of the band between
      // them (the card shows through the open front — a real bowl's window)
      // THE MOUNT (session 4c, the user: "the compass mesh could be higher
      // poly and more detailed, including its mount on the dashboard"): a
      // chamfered base plate on the glareshield with two screws, a short
      // pedestal, the bowl on it — base cup, chrome band round the card's
      // window, domed cap — 48 segments round.
      const yB = cy - r * 0.5;                      // the bowl's foot
      const mount = K.Bag();
      K.revolve(mount, [cx, yB - 0.003, zc], [0, 1, 0],
        [[r * 0.98, 0], [r * 0.98, 0.0025], [r * 0.92, 0.0032], [r * 0.58, 0.0032], [r * 0.58, 0.0060], [r * 0.52, 0.0060], [0, 0.0060]], 48, false);
      K.bolt(mount, [cx + r * 0.82, yB - 0.003 + 0.0032, zc + r * 0.02], [0, 1, 0], 0.0022, 0.0012);
      K.bolt(mount, [cx - r * 0.82, yB - 0.003 + 0.0032, zc + r * 0.02], [0, 1, 0], 0.0022, 0.0012);
      K.revolve(bowl, [cx, yB, zc], [0, 1, 0],
        [[r * 0.52, 0], [r * 0.90, r * 0.10], [r, r * 0.22], [r * 0.7, r * 0.26], [0, r * 0.26]], 48, true);
      {
        // the cap: a quarter-ellipse sampled fine (session 4d: "the top is too
        // low poly. Ensure that this is smooth and rounded from the pilot
        // perspective") — 16 points from the band to the crown
        const prof = [[0, r * 0.74], [r * 0.7, r * 0.74], [r, r * 0.76]];
        for (let i = 1; i <= 16; i++) {
          const t = i / 16, a = t * Math.PI / 2;
          prof.push([r * Math.cos(a) * (1 - 0.02 * t), r * 0.76 + r * 0.64 * Math.sin(a)]);
        }
        K.revolve(bowl, [cx, yB, zc], [0, 1, 0], prof, 64, true);
      }
      {
        // the aft half-band (the bowl's back) and, on the front, the chrome
        // frame round the window: two arcs and two uprights, swept tubes
        const seg = 32, y0 = yB + r * 0.24, y1 = yB + r * 0.76;
        const ring = [];
        for (let i = 0; i <= seg; i++) {
          const a = Math.PI * i / seg;                    // the aft half: z >= zc
          const x = cx + r * Math.cos(a), z = zc + r * Math.sin(a);
          ring.push([bowl.v([x, y0, z]), bowl.v([x, y1, z]), bowl.v([x, y0, z + 0.003]), bowl.v([x, y1, z + 0.003])]);
        }
        for (let i = 0; i < seg; i++) {
          const p = ring[i], q = ring[i + 1];
          bowl.quad(p[0], q[0], q[1], p[1]); bowl.quad(p[3], q[3], q[2], p[2]);
        }
        const arc = yy => { const o = []; for (let i = 0; i <= 24; i++) { const a = Math.PI * i / 24; o.push([cx + r * Math.cos(a), yy, zc - r * Math.sin(a)]); } return o; };
        K.sweep(mount, arc(y0), () => K.secRound(0.0016, 10), true);
        K.sweep(mount, arc(y1), () => K.secRound(0.0016, 10), true);
        K.sweep(mount, [[cx + r, y0, zc], [cx + r, y1, zc]], () => K.secRound(0.0016, 10), true);
        K.sweep(mount, [[cx - r, y0, zc], [cx - r, y1, zc]], () => K.secRound(0.0016, 10), true);
      }
      mount.mesh(grp, matFor('barrel'));
      {
        const sb = UVBag(aoMaterial());
        aoDiscInto(sb, cx, yB - 0.003 + 0.0004, zc, r * 1.35, true);
        const m = sb.mesh(grp, 'edGauge_ao'); if (m) m.renderOrder = 2;
      }
      const g = gaugeAt(grp, 'edGauge_compass_card', [cx, cy, zc], [0, 1, 0], 'hdg', 'card', { sgn: -1, k: 1 });
      const cb = UVBag(fm);
      cardDrumInto(cb, slotOf['compass:strip'], r * 0.62, r * 0.5);
      cb.mesh(g);
      // the lubber line on the window
      K.boxIn(symC, [cx, cy + r * 0.32, zc - r * 0.72], [0.0008, r * 0.14, 0.0008], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
      continue;
    }
    const seg = r > 0.035 ? 40 : 28;
    // THE AI SEATS LIKE THE OTHERS (G279): the plate is cut open behind it
    // (the hole, below) and the ball lives in the can, so nothing stands
    // proud any more — the 4b/4d stand and the proud drum are gone
    const isAI = d.k === 'ai' || d.k === 'aiE';
    const zB = zF;
    bezelAt(bez, cx, cy, zB, r, 0);
    // the mounting flange: a thin annulus on the plate round the bezel (the
    // AI's wide enough to mask its drum wherever the plate's own curvature
    // would otherwise let a corner of the patch through)
    K.revolve(plate, [cx, cy, zF], [0, 0, 1],
      [[r * 0.95, -0.0010], [r * 1.04, -0.0010], [r * 1.04, 0.0015], [r * 0.95, 0.0015]], 48, false);
    // the instrument's own shadow, round the flange (a ring over a hole)
    if (isAI) aoRingInto(aoBag, cx, cy, zF, r * 1.34, r * (AI_HOLE + 0.04));
    else aoDiscInto(aoBag, cx, cy, zF, r * 1.34);
    screwsAt(screw, slotB, aoBag, cx, cy, zF, r);
    // the can behind: the AI's holds its ball, the rest a hand's depth
    canAt(can, cx, cy, zF, isAI ? r * 0.97 : r * 0.92,
          isAI ? (AI_CTR + AI_BALL) * r + 0.012 : (r > 0.035 ? 0.055 : 0.042), isAI ? 0.001 : null);
    // THE HOLE (G279): the facia's shader cuts this disc out behind the AI;
    // published in the layer's frame, the crew layer hands it to AEROSKIN
    // (and the join to the flown aeroplane) in craft space
    if (isAI && dg) HOLES.push({ g: dg, r: r * AI_HOLE });
    const F = G.FACES[d.k];
    const meshDial = () => {
      // the posts on every round face's bezel (G298)
      if (!d.coaming) {
        postsAt(post, postLens, cx, cy, zB, r);
        post.mesh(dg, matFor('hub'));                    // G442.2: a black hood, not a plated horn
        const CL = window.CAGE_LIGHT;
        postLens.mesh(dg, CL && CL.lensMat ? CL.lensMat('instr', faceDim(P), 0xffc47a) : matFor('needle'));
      }
      bez.mesh(dg, matFor(lookBezel())); hub.mesh(dg, matFor('hub')); sym.mesh(dg, matFor('symbol'));   // G371
      can.mesh(dg, matFor('hub')); plate.mesh(dg, matFor('plate'));
      screw.mesh(dg, matFor('screw')); slotB.mesh(dg, matFor('hub'));
      faceBag.mesh(dg, 'edGauge_faces');
      { const m = aoBag.mesh(dg, 'edGauge_ao'); if (m) m.renderOrder = 2; }
    };
    if (d.k === 'dg') {
      // the fixed face behind, the rose card in front turning about +z, the
      // aeroplane symbol fixed in front of the card
      faceAt(faceBag, cx, cy, zF - 0.004, r * 0.86, slotOf.dg, seg);
      const g = gaugeAt(dg, 'edGauge_dg_card', [cx, cy, zF - 0.0055], [0, 0, 1], 'hdg', 'card', { sgn: -1, k: 1 });
      const cb = UVBag(fm);
      cardDiscInto(cb, slotOf['dg:rose'], r * 0.70, 0);
      cb.mesh(g);
      const zs = zF - 0.0075;
      K.boxIn(sym, [cx, cy - r * 0.04, zs], [0.0012, r * 0.26, 0.0008], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
      K.boxIn(sym, [cx, cy, zs], [r * 0.30, 0.0012, 0.0008], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
      K.boxIn(sym, [cx, cy + r * 0.20, zs], [r * 0.12, 0.0012, 0.0008], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
      meshDial(); continue;
    }
    if (d.k === 'ai' || d.k === 'aiE') {
      // the ball first (deep), the fixed face over it with its window cut by
      // the painter being dark there, the symbol on top
      const g = gaugeAt(dg, 'edGauge_' + d.k + '_ball', [cx, cy, zF + AI_CTR * r], [0, 0, 1], 'roll', 'ball',
        { sgn: 1, k: 1, axis2: [1, 0, 0], drive2: 'pitch', sgn2: 1, k2: 1 });
      const db = UVBag(fm);
      // the ball about its own centre, doming out through the hole (G288)
      ballInto(db, slotOf[d.k + ':ball'], r);
      db.mesh(g);
      // the face over it: a ring, not a disc — the window is open
      const fb2 = faceBag;
      {
        const G2 = PG(), rIn = r * AI_WINDOW, rOut = r * 0.86, zz = zB - 0.0045;
        const inner = [], outer = [];
        for (let i = 0; i < seg; i++) {
          const a = 2 * Math.PI * i / seg;
          inner.push(fb2.v([cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn, zz], G2.faceUV(slotOf[d.k], cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn, cx, cy, 2 * rOut)));
          outer.push(fb2.v([cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut, zz], G2.faceUV(slotOf[d.k], cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut, cx, cy, 2 * rOut)));
        }
        // wound to face the pilot (−z), as faceAt's fans are
        for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; fb2.quad(inner[i], inner[j], outer[j], outer[i]); }
      }
      const zs = zB - 0.0115;                            // clear of the dome's pole (G288)
      K.boxIn(sym, [cx - r * 0.27, cy, zs], [r * 0.15, 0.0014, 0.0008], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
      K.boxIn(sym, [cx + r * 0.27, cy, zs], [r * 0.15, 0.0014, 0.0008], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
      K.revolve(sym, [cx, cy, zs], [0, 0, 1], [[r * 0.035, -0.0008], [r * 0.035, 0.0008]], 10, true);
      meshDial(); continue;
    }
    // every other face: the painted disc, then its hands
    faceAt(faceBag, cx, cy, zF - 0.004, r * 0.86, slotOf[d.k], seg);
    if (!F) { meshDial(); continue; }
    if (d.k === 'turn') {
      // the aeroplane symbol tilts about +z; the ball sits in its tube
      // (G2808, E7: with its gauge and hand, so the join bakes the law's stops - without them the symbol never banked)
      const g = gaugeAt(dg, 'edGauge_turn_plane', [cx, cy, zF - 0.0065], [0, 0, 1], 'r', 'lin', { sgn: 1, k: 1, gauge: 'turn', hand: 'plane', units });
      const sb = K.Bag();
      K.boxIn(sb, [0, 0, 0], [r * 0.62, 0.0018, 0.0008], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
      K.boxIn(sb, [0, r * 0.10, 0], [0.0018, r * 0.12, 0.0008], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
      K.boxIn(sb, [0, -r * 0.02, 0], [r * 0.10, r * 0.06, 0.0008], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
      sb.mesh(g, matFor('symbol'));
      // THE BALL (G2808, E7): it hangs in the painted tube - an arc of 1.05 r about a point 0.55 r over the face's
      // centre - and swings along it with the sideslip (FACES.slip; it was a fixed disc, drawn above the centre)
      const gb = gaugeAt(dg, 'edGauge_turn_ball', [cx, cy + r * 0.55, zF - 0.0060], [0, 0, 1], 'beta', 'lin',
        { sgn: -1, k: 1, gauge: 'slip', hand: 'ball', units });
      const bb = K.Bag(), rb = r * 0.075, prof = [];
      for (let i = 0; i <= 8; i++) { const ph = Math.PI * i / 8; prof.push([rb * Math.sin(ph), -rb * Math.cos(ph)]); }
      K.revolve(bb, [0, -r * 1.05, 0], [0, 0, 1], prof, 14, false);
      bb.mesh(gb, matFor('hub'));
      meshDial(); continue;
    }
    for (const H of F.hands) {
      if (H.kind && H.kind !== 'needle') continue;
      const v0 = rest[H.drive] != null ? rest[H.drive] : 0;
      const g = gaugeAt(dg, 'edGauge_' + d.k + '_' + H.name, [cx, cy, zF - 0.004],
        [0, 0, 1], H.drive, H.law, { sgn: 1, k: 1, hand: H.name, gauge: d.k,
          per: H.per, units });
      const nb = K.Bag();
      needleInto(nb, H, r * 0.86, 0.0025 + 0.0012 * F.hands.indexOf(H));
      const degH = G.angleOf(d.k, H, v0, units, facts);
      nb.mesh(g, needleAt(g, degH, faceDim(P)));         // lit by the posts (G305)
      g.rotation.z = clockRad(degH);
    }
    // G2808 (W5): a hand that rides this face on its own scale (the ammeter on the volt / ammeter)
    let nH = F.hands.length;
    for (const hk of Object.keys(G.FACES)) {
      const FX = G.FACES[hk];
      if (FX.host !== d.k || hk === 'slip') continue;
      for (const H of FX.hands) {
        const v0 = rest[H.drive] != null ? rest[H.drive] : 0;
        const g = gaugeAt(dg, 'edGauge_' + d.k + '_' + hk, [cx, cy, zF - 0.004], [0, 0, 1], H.drive, H.law,
          { sgn: 1, k: 1, hand: H.name, gauge: hk, units });
        const nb = K.Bag();
        needleInto(nb, H, r * 0.86, 0.0025 + 0.0012 * nH);
        const degH = G.angleOf(hk, H, v0, units, facts);
        nb.mesh(g, needleAt(g, degH, faceDim(P)));
        g.rotation.z = clockRad(degH);
        nH++;
      }
    }
    hubAt(hub, cx, cy, zF - 0.004 - 0.0012 * nH, r * 0.10);   // G442.2: the cap hides the tails
    meshDial();
  }
  // ---- SKIS: the wheel-skis' control box, an add-on hung under the panel's lower edge on the pilot's right
  const skiAddon = P && Math.round(+P.gearSki || 0) === 3 && !+P.gearRetract && !+P.gearFloats;
  // (WHERE IT IS BOLTED: the first spot along the lower edge, from the pilot's right, where its flange clears
  // everything the panel already carries - the switches, the breakers and their label tape, the dials, the screens;
  // the user's first look found it bolted over the breaker row; the box at its parts' standard sizes, 4 x 2 in)
  if (skiAddon) {
    const hwA = 2 * IN + 0.004, yA = L.yBot - 0.004, yTopA = yA + 0.020 + 0.004;
    const busy = [];
    for (const q of L.switches || []) busy.push([q.x - 0.026, q.x + 0.026, q.y - 0.020, q.y + 0.020]);   // (the key's bow and the rockers' throw)
    for (const q of (L.breakers && L.breakers.row) || []) busy.push([q.x - 0.009, q.x + 0.009, q.y - 0.009, q.y + 0.020]);   // (the tape over each row)
    for (const d of L.dials || []) busy.push([d.cx - d.r - 0.006, d.cx + d.r + 0.006, d.cy - d.r - 0.006, d.cy + d.r + 0.006]);
    for (const q of L.screens || []) busy.push([q.cx - q.w / 2 - 0.006, q.cx + q.w / 2 + 0.006, q.cy - q.h / 2 - 0.006, q.cy + q.h / 2 + 0.006]);
    const clear = x => busy.every(b => b[1] < x - hwA || b[0] > x + hwA || b[3] < yA - 0.004 || b[2] > yTopA);
    let xA = null;
    for (let i = 0; i <= 80 && xA === null; i++) { const x = -L.xLim + hwA + 0.01 + i * (2 * L.xLim - 2 * hwA - 0.02) / 80; if (clear(x)) xA = x; }
    if (xA === null) xA = -0.55 * L.xLim;
    // WS-497: the box's own place, offsets from that spot (skiX / skiY, ABSENT at 0)
    const ag = standOn(xA + ((P && +P.skiX) || 0), yA + ((P && +P.skiY) || 0), 0.03);
    ag.name = 'edSwitch_ski';                          // the shed's click finds it (G305)
    skiAddonAt(ag);
  }
  // ---- the switch row, each on the plate under it
  for (const s of L.switches) {
    const sg = standOn(s.x, s.y, 0.012);
    sg.name = 'edSwitch_' + s.k;                       // the shed's click finds it (G305)
    {
      const sb = UVBag(aoMaterial());
      aoDiscInto(sb, 0, 0, 0, { key: 0.020, rocker: 0.018, toggle: 0.011, pushpull: 0.011, knob: 0.015, flap: 0.019, ski: 0.019 }[s.kind] || 0.012);
      const m = sb.mesh(sg, 'edGauge_ao'); if (m) m.renderOrder = 2;
    }
    if (s.kind === 'key') keyAt(sg, 0, 0, 0, 'both');
    else if (s.kind === 'select') selectorAt(sg, s.n, s.pitch);   // E3
    else if (s.kind === 'flap') flapAt(sg, 0, 0, 0);
    else if (s.kind === 'rocker') rockerAt(sg, 0, 0, 0, s.k, +P[{ alt: 'swAlt', avionics: 'swAvionics' }[s.k] || 'swMaster'] > 0.5);
    else if (s.kind === 'toggle') toggleAt(sg, 0, 0, 0, s.k, +P['li_' + s.k] > 0.5);
    else if (s.kind === 'pushpull') pushPullAt(sg, 0, 0, 0, s.k, +P['li_' + s.k] > 0.5);   // G371
    else if (s.kind === 'knob') {
      knobAt(sg, 0, 0, 0, s.k, Math.max(0, Math.min(1, +P['li_' + s.k] || 0)));
      // THE GRADUATION (G284, the user: "some simple graduation straight
      // on the dashboard for the potentiometer controlling the interior
      // light intensity"): eleven silk-screened ticks round the knob on the
      // plate, on the knob's own law (-135 deg at off, +135 at full,
      // clockwise for the pilot), the ends and the middle longer
      const tk = K.Bag();
      for (let i = 0; i <= 10; i++) {
        const a = clockRad(-135 + 27 * i), major = i % 5 === 0;
        const rd = [-Math.sin(a), Math.cos(a), 0], tg = [Math.cos(a), Math.sin(a), 0];
        const rr = 0.0125 + (major ? 0.0014 : 0.0010);
        K.boxIn(tk, [rd[0] * rr, rd[1] * rr, -0.0003], [major ? 0.0014 : 0.0010, 0.0003, 0.0003], rd, tg, [0, 0, 1]);
      }
      tk.mesh(sg, matFor('needle'));
    }
    // THE TAPE (G282): stuck over the switch, a hair off the plate over the
    // shadow disc — flat (G284, the user: "they would fit horizontally, so
    // no need for the 45 degrees"), and a touch larger for it
    const sheet = labelSheet(), li = sheet ? sheet.names.indexOf(LABEL_OF[s.k]) : -1;
    // G442.1: A PACK'S POWER KEY wears OFF / ON, painted on the blank tile
    // the way the registration is (the user's sheet has no such tape)
    if (s.kind === 'key' && s.power && sheet && HAS_DOM) {
      const lg = new THREE.Group();
      lg.position.set(0, 0.021, -0.0006);
      sg.add(lg);
      const lb = UVBag(keyTapeMaterial());
      const w = 0.040, h = w * 160 / 512;
      lb.v([w / 2, -h / 2, 0], [0, 0]); lb.v([-w / 2, -h / 2, 0], [1, 0]); lb.v([-w / 2, h / 2, 0], [1, 1]); lb.v([w / 2, h / 2, 0], [0, 1]);
      lb.quad(0, 1, 2, 3);
      const m = lb.mesh(lg, 'edGauge_label'); if (m) m.renderOrder = 3;
    } else if (WORD_OF[s.k] && sheet && HAS_DOM) {
      // G2808 (W6): the taxi light's and the flood's own words
      const lg = new THREE.Group();
      lg.position.set(0, 0.019, -0.0006);
      sg.add(lg);
      const lb = UVBag(wordTapeMaterial());
      const w = Math.min(0.038, (s.pitch || 0.040) - 0.002), h = w * 160 / 512;
      labelInto(lb, WORD_TAPE.indexOf(WORD_OF[s.k]), WORD_TAPE.length, 0, 0, 0, w, h);
      const m = lb.mesh(lg, 'edGauge_label'); if (m) m.renderOrder = 3;
    } else if (li >= 0) {
      const lg = new THREE.Group();
      // G371: the flap switch's tape clears its 44 mm escutcheon; the key's
      // OFF/R/L/BOTH tape is wider so the four words read
      lg.position.set(0, s.kind === 'flap' ? 0.029 : s.kind === 'key' ? 0.021 : 0.019, -0.0006);
      sg.add(lg);
      const lb = UVBag(labelMaterial());
      // G442.3 (the user: "slightly increase the size of the tape on the light
      // controls, until they start overlapping"): 2 mm under the row's pitch
      const w = s.kind === 'key' ? 0.040 : Math.min(0.038, (s.pitch || 0.040) - 0.002), h = w * sheet.h / sheet.w;
      labelInto(lb, li, sheet.n, 0, 0, 0, w, h);
      const m = lb.mesh(lg, 'edGauge_label'); if (m) m.renderOrder = 3;
    }
  }
  // ---- GEAR-LEVER: the gear selector and its lamps (L.gear: placed by PANEL_GEN.placeGear, on the plate always)
  if (L.gear) {
    // WS-497 (the user 22 Dec: "all inside controls have basic options for moving"): the selector's own place, offsets
    // from the layout's (gearLX / gearLY, ABSENT at 0; the layout's keep-outs are the default's, a moved one is the user's)
    const gs = standOn(L.gear.x + ((P && +P.gearLX) || 0), L.gear.y + ((P && +P.gearLY) || 0), 0.03);
    gs.name = 'edSwitch_gear';                         // the shed's click finds it (G305)
    let gg = gs;
    // WS-495: A FULL PLATE'S SELECTOR, in its add-on box under the plate's lower edge (PANEL_GEN.placeGearUnder): the
    // flange on the plate's foot with three pan heads, the box's top, cheeks and bottom, its face 30 mm out toward the
    // pilot carrying the gate, the lever and the lamps exactly as the plate would (the same unit, the same law)
    const U = L.gear.under;
    if (U) {
      const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], T = 0.0015;
      const xc = (U.x0 + U.x1) / 2, hw = (U.x1 - U.x0) / 2, yc = -0.003 - U.h / 2;
      const ub = K.Bag(), us = K.Bag();
      K.boxIn(ub, [xc, 0.5 * U.fl - 0.002, -0.0022], [hw, 0.5 * U.fl, T / 2], X, Y, Z);              // the flange
      for (const sx of [-0.6 * hw, 0, 0.6 * hw]) K.revolve(us, [xc + sx, U.fl - 0.008, -0.003], [0, 0, -1], [[0.0033, 0], [0.0031, 0.0010], [0.0015, 0.0019], [0, 0.0020]], 12, true);
      K.boxIn(ub, [xc, -0.0015, -U.d / 2 - 0.001], [hw, T / 2, U.d / 2 + 0.001], X, Y, Z);           // the top
      K.boxIn(ub, [xc, -0.003 - U.h, -U.d / 2], [hw, T / 2, U.d / 2], X, Y, Z);                      // the bottom
      for (const sx of [-1, 1]) K.boxIn(ub, [xc + sx * (hw - T / 2), yc, -U.d / 2], [T / 2, U.h / 2 + 0.0015, U.d / 2], X, Y, Z);   // the cheeks
      K.boxIn(ub, [xc, yc, -U.d], [hw, U.h / 2, T / 2], X, Y, Z);                                    // the face
      ub.mesh(gs, matFor('barrel')); us.mesh(gs, matFor('screw'));
      gg = new THREE.Group();
      gg.position.set(0, yc, -U.d - T / 2);
      gs.add(gg);
    }
    {
      const sb = UVBag(aoMaterial());
      aoDiscInto(sb, 0, 0, 0, 0.024);
      const m = sb.mesh(gg, 'edGauge_ao'); if (m) m.renderOrder = 2;
    }
    gearLeverAt(gg, L.gear, !(P && P.gearPos != null && +P.gearPos < 0.5));
    if (HAS_DOM && labelSheet()) {
      const GGt = G.GEAR_GATE;
      for (let i = 0; i < GEAR_TAPE.length; i++) {
        const lg = new THREE.Group();
        lg.position.set(0, (i ? -1 : 1) * GGt.tapeY, -0.0006);
        gg.add(lg);
        const lb = UVBag(gearTapeMaterial());
        labelInto(lb, i, GEAR_TAPE.length, 0, 0, 0, GGt.tapeW, GGt.tapeH);
        const m = lb.mesh(lg, 'edGauge_label'); if (m) m.renderOrder = 3;
      }
    }
  }
  // ---- G2802: THE BREAKERS - a push-to-reset button per circuit on the plate, pulled (or tripped) out 4 mm, law
  // 'switch' with no turn and a slide on `cb_<key>` (the push-pull's contract): the flight's click pulls and
  // pushes it, the bus opens its loads (31_elec.js). One tape over the row names each and its rating.
  const cbRows = (L.breakers && L.breakers.rows) || [];
  for (const b of (L.breakers && L.breakers.row) || []) {
    const sg = standOn(b.x, b.y, 0.006);
    sg.name = 'edBreaker_' + b.k;
    breakerAt(sg, 0, 0, 0, b.k, false);
  }
  if (cbRows.length && HAS_DOM) {
    // ONE canvas for every row (the reg tape's contract: one material): row r's cells are the canvas's band r
    const all = (L.breakers.row || []).map(b => (R.breakers || []).find(q => q.key === b.k) || { key: b.k, A: 0 });
    const tm = cbTapeMaterial(cbRows.map(rw => rw.row.map(b => all.find(q => q.key === b.k))));
    const nMax = Math.max(...cbRows.map(rw => rw.row.length)), nR = cbRows.length;
    cbRows.forEach((rw, ri) => {
      const n = rw.row.length, pitch = rw.pitch, h = 0.0095;
      const xA = rw.row[0].x + pitch / 2, xB = rw.row[n - 1].x - pitch / 2, yT = rw.y + 0.0145;
      const tg = standOn((xA + xB) / 2, yT, 0.01);
      const tb = UVBag(tm);
      const w = xA - xB, u1 = n / nMax, v0 = 1 - (ri + 1) / nR, v1 = 1 - ri / nR;
      tb.v([w / 2, -h / 2, -0.0004], [0, v0]); tb.v([-w / 2, -h / 2, -0.0004], [u1, v0]);
      tb.v([-w / 2, h / 2, -0.0004], [u1, v1]); tb.v([w / 2, h / 2, -0.0004], [0, v1]);
      tb.quad(0, 1, 2, 3);
      const m = tb.mesh(tg, 'edGauge_cbtape'); if (m) m.renderOrder = 3;
    });
  }
  // ---- G2803: THE GPS - its unit on the plate (a bezel block, two knobs) and its screen, ONE quad on the GPS's own
  // material (`panelSet: 'gps'`: the join buckets it and the flight's gps_face.js paints the moving map into it)
  for (const S of (L.screens || [])) {
    let sg;
    if (S.coaming) {
      // the cradle on the glareshield: a foot on the coaming, a short arm, the unit leaning back 12 deg to the eye,
      // in the panel's own (unrotated) frame like the compass
      sg = new THREE.Group();
      sg.position.set(S.cx, S.cy, S.z);
      sg.rotation.x = 0.21;
      grp.add(sg);
      const K = KIT(), foot = K.Bag();
      bevelBlockInto(foot, S.cx, S.top + 0.003, S.z + 0.02, S.z - 0.02, 0.022, 0.003, 0.001);
      K.revolve(foot, [S.cx, S.top, S.z + 0.006], [0, 1, 0], [[0.006, 0], [0.006, 0.014], [0, 0.014]], 16, false);
      foot.mesh(grp, matFor('plate'));
    } else if (S.side) {
      // THE SIDE ARM (16 Nov 2026, _panel_gen's side mount): a clamp on the wall, a rod inboard to the unit's back,
      // the unit turned (S.yaw) toward the pilot and leaning back 8 deg, in the panel's own (unrotated) frame
      sg = new THREE.Group();
      sg.position.set(S.cx, S.cy, S.z);
      sg.rotation.set(0.14, S.yaw, 0, 'YXZ');
      grp.add(sg);
      const K = KIT(), arm = K.Bag(), xw = S.wallX, xb = S.cx - S.sd * 0.012;
      K.boxIn(arm, [xw - S.sd * 0.004, S.cy, S.z], [0.004, 0.028, 0.018], [1, 0, 0], [0, 1, 0], [0, 0, 1]);   // the clamp on the wall
      K.revolve(arm, [xw - S.sd * 0.008, S.cy, S.z], [-S.sd, 0, 0], [[0.006, 0], [0.006, Math.abs(xw - xb) - 0.008], [0, Math.abs(xw - xb) - 0.008]], 14, false);   // the rod
      arm.mesh(grp, matFor('plate'));
    } else sg = standOn(S.cx, S.cy, Math.min(S.w, S.h) * 0.4);
    sg.name = S.k === 'gps2' ? 'edGps2' : 'edGps';
    gpsUnitAt(sg, S, R.avionics.gps, S.k === 'gps2' ? 1 : 0);
  }
  bowl.mesh(grp, matFor('bowl')); symC.mesh(grp, matFor('needle'));   // pale: the card is black now (G311)
  // THE REGISTRATION TAPE (G318): on the dash's roll above the plate, at
  // the centre — the band between the plate's top and the glareshield —
  // stuck on the roll's aft face there, facing the seats
  if (A.dashAftAt && A.face && A.dashTop != null && HAS_DOM) {
    const y0 = A.face.yTop, y1 = A.dashTop;
    if (y1 - y0 > 0.012) {
      const yR = (y0 + y1) / 2, zR = A.dashAftAt(0, 0.06, y0 + 0.002, y1 - 0.002) - 0.0012;
      const w = Math.min(0.11, (y1 - y0) * 512 / 160 * 0.9), h = w * 160 / 512;
      const rb = UVBag(regMaterial());
      const a = rb.v([w / 2, yR - h / 2, zR], [0, 0]), b = rb.v([-w / 2, yR - h / 2, zR], [1, 0]);
      const c = rb.v([-w / 2, yR + h / 2, zR], [1, 1]), d = rb.v([w / 2, yR + h / 2, zR], [0, 1]);
      rb.quad(a, b, c, d);
      const m = rb.mesh(grp, 'edGauge_reg'); if (m) m.renderOrder = 3;
      setReg(shedReg());
    }
  }
  // the instrument light on the switchboard, as every emitter is (GATE LIGHT's
  // census), declared once per build against the material that glows
  try {
    if (window.LIGHT_RIG && window.LIGHT_RIG.board)
      window.LIGHT_RIG.board('aircraft').declare('ac_instr', 'aircraft: instrument', 'emissive',
        () => { if (facesMat) facesMat.emissiveIntensity = 0; });  // pre-ok: 0: the mute
  } catch (e) {}
  LAST = { layout: L, faces, slotOf, units, facts, group: grp };
  // G2802 / G2803: the column says where the GPS and the breakers went (G2808: and which dials found no room - the
  // bill drops them), which only this build knows - re-render it once when that answer changes (the column renders
  // before the rebuild a commit triggers)
  {
    const xs = JSON.stringify([L.overflow || [], L.extraOverflow || [], (L.screens || []).map(q => [q.k, !!q.coaming])]);
    if (xs !== extrasSig) { extrasSig = xs; if (panelBody) try { renderPanel(); } catch (e) {} }
  }
  // THE FONT LANDS AFTER THE FIRST PAINT: the vendored Plex loads async, so
  // the first atlas may be in the fallback face. When the fonts are ready the
  // sheet is painted again in place — same slots, one upload.
  if (HAS_DOM && document.fonts && document.fonts.ready && !fontsWaited) {
    fontsWaited = true;
    document.fonts.ready.then(() => {
      if (!LAST || !atlasCv) return;
      const g3 = atlasCv.getContext('2d');
      PG().paintAtlas(g3, LAST.faces, LAST.units, LAST.facts);
      if (atlasTex) { atlasDown(); atlasTex.needsUpdate = true; }
    }).catch(() => {});
  }
  return { fit: R.tier, n: L.dials.length, overflow: L.overflow.length, ext: L.ext,
           yMid: L.yMid, zFace: L.zFace, xLim: L.xLim, dials: L.dials, switches: L.switches };
}

window.CAGE_PANEL = {
  panel: panelElement,
  fromSpec, toSpec, resolve, state: () => SY,
  render: () => { if (panelBody) renderPanel(); },
  // session 3: the geometry — the crew calls build where its own panel
  // ran; the join reads `moving`; the game rebuilds the faces through
  // `material('faces')`
  build, get moving() { return MOVING; }, MAT,
  material: k => (k === 'faces' ? facesMaterial() : k === 'ao' ? aoMaterial()
                  : k === 'label' ? labelMaterial() : k === 'needle' ? needleMaterial()
                  : k === 'reg' ? regMaterial() : k === 'keytape' ? keyTapeMaterial()
                  : k === 'cbtape' ? cbTapeMaterial() : k === 'gps' ? gpsMaterial()            // G2802 / G2803
                  : k === 'wordtape' ? wordTapeMaterial()                                         // G2808
                  : k === 'geartape' ? gearTapeMaterial() : matFor(k)),                          // GEAR-LEVER
  holes: holesIn,                              // G279: the plate's cut-outs, in a parent's frame
  tape, setReg,                                // G318: a tape for any surface; the registration
  atlas: () => atlasCv, last: () => LAST, faceDim,
  facts: scaleFacts,                           // G2813: the build's speeds (the dials' arcs; the PFD's tape bands)
  switches: true,                // the light layer leaves the switch row to us
};

})();
