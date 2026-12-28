// THE COCKPIT IN FLIGHT — the panel arc, session 4 (2026-09-12).
//
// What the flown aeroplane's panel does: the READINGS every hand turns by
// (the solver's numbers, lagged the way the instrument lags), the switch
// state the cockpit's toggles / knobs / rockers / key write, the electrical
// bus (31_elec.js) that decides which of them is alive, the lamps' glow,
// and the click that works a switch in the cockpit view. app.js owns the
// model and the loop and calls in here; this file owns nothing of the
// scene except the raycast it is handed.
//
// ONE STATE FOR THE SWITCHES. `CK.sw` holds every switch the panel drew —
// `sw_<light>` 0/1 or 0..1, `sw_master`, `sw_alt`, `key` — seeded from the
// positions the design was drawn with (the snapshot's `lights`), written
// only by the cockpit's clicks, read by the lamps, the bus, the faces'
// backlight and the hands. The editor's rows are the DESIGN; this is the
// flight, and it starts where the design left the switches.
//
// THE LAWS come baked in the snapshot (the join sampled _panel_gen's
// angleOf into `stops` per hand), so nothing here needs _panel_gen loaded
// — index.html's editor block is lazy and the smoke gate never runs it.
//
// Not in the RENDER slot's execution under UISMOKE: app.js guards every
// call on `window.FLYDIY_COCKPIT`.
(() => {
'use strict';
const D2R = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const navDeg = rad => ((rad * 180 / Math.PI) % 360 + 360) % 360;
// the instruments' own lags (s), and what a dead one relaxes toward
const LAG = { ias: 0.25, alt: 0.2, vs: 2.5, rpmEng: 0.3, nz: 0.1, oilP: 1.0, oilT: 8.0,
              fuelFrac: 1.5, volts: 0.4, roll: 0.15, pitch: 0.15, r: 0.4, beta: 0.3, hdg: 0.5, ampsOut: 0.4 };
// G1107 (CUB-COCKPIT, 2026-09-30, the user from the Cub's seat: "the attitude
// indicator shows an inclination on the ground, where the plane is perfectly
// level"): session 4d's spun-down gyro LEANT to a fixed 11.5 deg bank (REST.roll
// 0.20), and a venturi gyro is spun down under 20 m/s - so every taildragger
// taxied with its horizon banked. A spun-down ball is not free: its rotor
// housing is bottom-heavy (that is how it erects), so unpowered it HANGS PLUMB
// and shows the aeroplane's attitude against gravity, slowly (LAG_HANG) -
// wings level reads level at any pitch. The rest is the ball's seed, level.
const LAG_HANG = 1.2;
const REST = { ias: 0, alt: 0, vs: 0, roll: 0, pitch: 0, r: 0, hdg: null, rpmEng: 0, nz: 1,
               nzMax: 1, nzMin: 1, oilP: 0, oilT: 15, fuelFrac: 0, volts: 0, beta: 0, ampsOut: 0 };
const PSI = 6894.757;
// G2801: the lamps' draws are the core's (GEN_LIGHT_AMPS, 60_gen_spec.js), one table for the bus, the breaker
// sizes and GATE ELEC; the literal is the fallback for a page without the core
const LIGHT_AMPS = typeof GEN_LIGHT_AMPS !== 'undefined' ? GEN_LIGHT_AMPS
  : { taxi: 5, beacon: 3, land: 8, nav: 2.5, flood: 0.5, instr: 0.6, pedal: 0.3, pax: 0.5 };
const LIGHT_BREAKER = typeof GEN_LIGHT_BREAKER !== 'undefined' ? GEN_LIGHT_BREAKER : {};
// the keys once (CK.frame turns them every frame: no Object.keys, no 'sw_' + k there)
const LIGHT_KEYS = Object.keys(LIGHT_AMPS);
const LIGHT_SW = LIGHT_KEYS.map(k => 'sw_' + k);
const KEY_STEPS = ['off', 'l', 'r', 'both', 'start'];

function interp(stops, v) {
  if (!stops || !stops.length) return 0;
  if (v <= stops[0][0]) return stops[0][1];
  const n = stops.length;
  if (v >= stops[n - 1][0]) return stops[n - 1][1];
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (stops[m][0] <= v) lo = m; else hi = m; }
  const [v0, a0] = stops[lo], [v1, a1] = stops[hi];
  return a0 + (a1 - a0) * (v - v0) / Math.max(1e-9, v1 - v0);
}

function make(THREE) {
  const CK = {
    readings: Object.assign({ clockH: 12, clockM: 0, clockS: 0 }, REST),
    sw: {}, lightOn: true, key: 'both',
    bus: null, fit: null, model: null, sim: null,
    hidden: [], pilotKey: null,
    qnh: 0,                       // the altimeter's datum: the field's elevation
    t: 0,
  };
  const raw = {};                 // the unlagged readings
  const qA = new THREE.Quaternion(), qB = new THREE.Quaternion();
  const vA = new THREE.Vector3(), vB = new THREE.Vector3();
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();

  // ---- bind to a built aeroplane ------------------------------------------
  // model: app.js's model record (grp, meshes, gauges[], lamps[], mats);
  // data: the snapshot (its `lights`); sim: the live solver; spec: the
  // resolved spec (its `systems` decides the bus)
  CK.bind = (model, data, sim, spec, opts) => {
    CK.model = model; CK.sim = sim; CK.t = 0;
    opts = opts || {};
    CK.engOrder = opts.engOrder || null;           // ENGUNITS E3: the engine each of the selector's positions is (50_model_codec.js engOrder)
    const L = (data && data.lights) || {};
    CK.lightOn = L.on !== false;
    // G2808 (W7): the beacon flashes at the rate the design turns its mirror (the shed's li_beaconRpm), 45 rpm unset
    CK.beaconHz = (L.beaconRpm != null && isFinite(+L.beaconRpm) ? Math.max(0, +L.beaconRpm) : 45) / 60;
    // G2796: the lights the builder did not fit (the join names them): no load
    CK.unfit = new Set(Array.isArray(L.unfit) ? L.unfit : []);
    for (const k of Object.keys(LIGHT_AMPS)) CK.sw['sw_' + k] = L[k] != null ? +L[k] : 0;
    CK.sw.sw_master = 1; CK.sw.sw_alt = 1; CK.key = 'both'; CK.sw.key = 3;
    // G318: the avionics master on, the fuel selector on BOTH, the brake off
    CK.sw.sw_avionics = 1; CK.sw.fuel = 3; CK.park = false; CK.parkT = null;
    CK.sw.engSel = 0;                              // ENGUNITS E3: the engine dials on engine 1
    // G2814: each GPS display's power button ON in flight (in the shed the panel stands OFF: the button out)
    CK.sw.sw_gps = 1; CK.sw.sw_gps2 = 1;
    // the registration on the dash's blank tape, from the spec
    try {
      const W1 = typeof window !== 'undefined' ? window : {};
      const reg = spec && ((spec.meta && spec.meta.reg) || spec.reg);
      if (W1.CAGE_PANEL && W1.CAGE_PANEL.setReg) W1.CAGE_PANEL.setReg(reg || '');
    } catch (e) {}
    CK.qnh = opts.fieldElev || 0;
    CK.pilotKey = opts.pilotKey || null;
    // the bus from the fit (G2801: with the lights the build has FITTED, so the breaker panel has theirs)
    const litFit = CK.lightOn ? LIGHT_KEYS.filter(k => !CK.unfit.has(k)) : [];
    let fit = null;
    try { if (typeof genSystemsResolve === 'function') fit = genSystemsResolve(spec || {}, { lights: litFit }); } catch (e) {}
    CK.fit = fit;
    // A3: WHAT THE FUEL / CHARGE GAUGE READS AGAINST - the build's energy
    // kind and its DESIGN capacity (litres or kWh), the same rule the dash
    // painted its F by (_cage_panel scaleFacts). The solver's `litres0` is
    // what was loaded, which is not what F means on a half-filled tank.
    {
      const battery = !!(spec && spec.energy && spec.energy.kind === 'battery');
      const cap = battery ? +((spec.energy && spec.energy.kWh) || 0)
                : (spec && spec.fuel && spec.fuel.designL > 0) ? +spec.fuel.designL : +((spec && spec.fuel && spec.fuel.litres) || 0);
      CK.energy = { kind: battery ? 'battery' : 'fuel', capacity: cap > 0 ? cap : 0 };
    }
    // ENGINE-COOLING (12 Nov): the resolved spec the oil needle reads its cooling off (62_gen_aero genCoolOilC: the air
    // the drawn openings pass now against the air the engine needs now). Null = the needle's old 82 C
    CK.coolS = null;
    try { if (typeof resolveSpec === 'function' && typeof genCoolOilC === 'function') CK.coolS = resolveSpec(spec || {}).spec; }
    catch (e) { CK.coolS = null; }
    // G2801: each load on its breaker, the radios on the avionics bus; a light's on its circuit's breaker
    const breakers = fit && fit.breakers ? fit.breakers : [];
    const hasCb = k => breakers.some(b => b.key === k);
    const loads = fit ? fit.loads.map(l => ({ key: l.key, amps: l.amps, av: !!l.av, cb: l.cb != null ? l.cb : null })) : [];
    for (const k of LIGHT_KEYS) loads.push({ key: 'sw_' + k, amps: 0, cb: hasCb(LIGHT_BREAKER[k]) ? LIGHT_BREAKER[k] : null });
    CK.bus = (typeof makeBus === 'function')
      ? makeBus({ battAh: fit ? fit.battAh : 0, altA: fit ? fit.altA : 0, loads, breakers,
                  altCutIn: fit && fit.altCutIn > 0 ? fit.altCutIn : 1100,     // ELEC-SYSTEMS: the catalogue's (the old
                  starterA: fit && fit.starterA > 0 ? fit.starterA : 150,     // rows' own values are these constants)
                  altSelf: fit ? fit.altSelf !== false : true })
      : null;
    if (CK.bus) { CK.bus.master = !!CK.sw.sw_master; CK.bus.alt = !!CK.sw.sw_alt; }
    // THE BREAKERS (G2801): `cb_<key>` 0 = in, 1 = pulled (out) - the dash's push-pull law; all in at bind
    CK.cbKeys = breakers.map(b => b.key); CK.cbSw = CK.cbKeys.map(k => 'cb_' + k);
    for (const k of CK.cbSw) CK.sw[k] = 0;
    CK.gpsFit = !!(fit && fit.avionics && fit.avionics.gps && fit.avionics.gps !== 'none');
    // G2815: a pair of displays (their load shared out by their power buttons), the row's draw
    CK.gpsPair = !!(fit && fit.avionics && fit.avionics.gps === 'flatPair' && !(fit.dropped || []).some(d => d.key === 'gps2'));
    { const lg = fit && fit.loads ? fit.loads.find(l => l.key === 'gps') : null; CK.gpsAmps = lg ? lg.amps : 0; }
    // the solver asks the bus before it cranks
    if (sim) sim.starterOk = () => !CK.bus || (fit && !fit.starter ? false : CK.bus.starterOk);
    // ELEC-SYSTEMS: the alarms start quiet; a refused start is said (CK.startWhy, held CK.startWhyT seconds)
    CK.alarms = []; CK.startWhy = ''; CK.startWhyT = 0;
    for (const k of Object.keys(REST)) { raw[k] = REST[k]; CK.readings[k] = REST[k]; }
    raw.hdg = 0; CK.readings.hdg = 0;
    CK.rawKeys = Object.keys(raw);
    CK.lamps = model && model.lamps ? model.lamps : [];
    CK.lampSw = CK.lamps.map(l => 'sw_' + l.key);      // per lamp, once (CK.glow runs every frame)
    CK.setupLights(model);
    CK.padSwitches(model);
    return CK;
  };
  // A SWITCH IS A SMALL THING TO CLICK — a toggle's bat is two millimetres
  // across — so every switch, knob and the key gets an unseen pick pad at
  // its pivot: a sphere that draws nothing and answers the ray (the crew's
  // PICK_MAT precedent). The join never carries it; it is the flight's own.
  CK.padSwitches = model => {
    if (!model || !model.gauges || !THREE.SphereGeometry) return;
    const padMat = (typeof MATLIB !== 'undefined' ? MATLIB : require('./matlib.js')).make(THREE, 'basic', { transparent: true, opacity: 0, depthWrite: false, colorWrite: false }, 'aircraft / cockpit / pick pad');  // pre-ok: colorWrite false
    for (const g of model.gauges) {
      if (!/^(switch|knob|key|engSel|flap|ski|gpskey|gear)$/.test(g.c.law) || !g.obj.add) continue;
      const pad = new THREE.Mesh(new THREE.SphereGeometry(g.c.padR || (g.c.law === 'key' ? 0.022 : g.c.law === 'flap' || g.c.law === 'ski' ? 0.024 : 0.016), 8, 6), padMat);
      if (g.c.law === 'flap' || g.c.law === 'ski') pad.position.set(0, -0.012, -0.030);   // G335: on the knob, not the buried pivot (SKIS: the selector's too)
      // GEAR-LEVER: on the wheel-shaped knob as drawn (the selector down: 70 mm out from a pivot 30 mm in the dash, turned
      // 0.5 rad down); the pad rides the lever's group, so it follows the knob up and down
      if (g.c.law === 'gear') pad.position.set(0, -0.034, -0.061);
      if (g.c.slide) pad.position.set(0, 0, g.c.padR ? -0.004 : -0.012);   // G371: a push-pull's knob (G2802: a breaker's button)
      pad.userData.pickPad = 1;
      // C4b (G875): answered, never drawn - three's Raycaster tests every layer-0 object, shown or not; drawn, the
      // pads were ~12 empty draws (colorWrite off) in the transparent pass every frame
      pad.visible = false;
      g.obj.add(pad);
    }
  };
  // THE REAL LIGHTS THE FLOWN AEROPLANE CARRIES — a budget of three inside
  // (G296, the audit: every light is in every material's shader): the
  // landing / taxi spot at its lens, aimed ahead; the CABIN FLOOD and the
  // PEDALIER as point lights at their own lenses (the editor's numbers:
  // 0.9 and 0.35 of the dimmer, 2.4 m and 1.2 m). Until now the flood was
  // a light in the shed and a glowing dome in the aeroplane, and the
  // pedalier had never been a light anywhere. The lens is where the bake
  // put it (the lamp bucket's own bounds), so the light sits in the fitting
  // the ladder mounted — roof, frame, header, arch or coaming. Passenger
  // domes stay emissive: a light over a seat nobody looks from.
  const lensCentre = l => {
    if (!l || !l.mesh.geometry) return null;
    l.mesh.geometry.computeBoundingBox();
    const bb = l.mesh.geometry.boundingBox;
    if (!bb || !isFinite(bb.min.x)) return null;
    return new THREE.Vector3().addVectors(bb.min, bb.max).multiplyScalar(0.5);
  };
  // NIGHT-LOOK step 2 (first piece): THE LENS GLOWS. A lens is a few pixels from outside, so at night the lamps did not read at
  // all (the user 4 Nov: "no light on the plane"). A soft additive sprite on every outside lens, one per lamp site (a bucket
  // merges a key's sites: its vertices are clustered), drawn with the aircraft, so the aircraft's mirror carries it into the
  // water. Sprites, not lights: three keys every lit program on the count of lights. m = its size in metres, e = its exposed
  // peak (authored to the exposure like the town's lamps).
  const GLOW = { nav: { m: 0.55, e: 1.1 }, beacon: { m: 0.6, e: 1.2 }, land: { m: 1.1, e: 2 }, taxi: { m: 0.8, e: 1.5 } };
  let glowTex = null;
  const glowMap = () => {
    if (glowTex || typeof document === 'undefined') return glowTex;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.1, 'rgba(255,255,255,0.45)'); r.addColorStop(0.3, 'rgba(255,255,255,0.08)'); r.addColorStop(0.6, 'rgba(255,255,255,0.012)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    glowTex = new THREE.CanvasTexture(c); return glowTex;
  };
  // a bucket's lamp sites: its vertices gathered 0.6 m apart
  const lensSites = (l, grp) => {
    const lp = new THREE.Vector3(); grp.updateWorldMatrix(true, true);
    const a = l.mesh.geometry && l.mesh.geometry.attributes && l.mesh.geometry.attributes.position, out = [];
    if (!a) return out;
    for (let i = 0; i < a.count; i++) {
      lp.set(a.getX(i), a.getY(i), a.getZ(i)).applyMatrix4(l.mesh.matrixWorld); grp.worldToLocal(lp);   // a lens's mesh can carry its own place
      const x = lp.x, y = lp.y, z = lp.z;
      let c = out.find(q => Math.hypot(q.x / q.n - x, q.y / q.n - y, q.z / q.n - z) < 0.6);
      if (!c) { c = { x: 0, y: 0, z: 0, n: 0 }; out.push(c); }
      c.x += x; c.y += y; c.z += z; c.n++;
    }
    return out.map(c => new THREE.Vector3(c.x / c.n, c.y / c.n, c.z / c.n));
  };
  CK.setupLights = model => {
    if (!model || !model.grp || !THREE.SpotLight) return;
    if (model.glows) for (const g of model.glows) { model.grp.remove(g.sprite); g.sprite.material.dispose(); }
    model.glows = [];
    if (THREE.Sprite && glowMap()) for (const l of model.lamps || []) {
      // NIGHT-BRIGHT, the user 4 Nov: "warmer lights": the cabin's and the landing lamps' lenses amber (the nav lights keep their law); the white tail lens has no glow (the twin's site sits between the booms, a floating orb: FLAGSHIP's card)
      if (l.mesh.material && l.mesh.material.emissive && (l.key === 'flood' || l.key === 'pax' || l.key === 'land' || l.key === 'taxi')) l.mesh.material.emissive.setRGB(1, 0.68, 0.34);
      const G = l.kind === 'lens' && GLOW[l.key]; if (!G || !l.mesh.material || !l.mesh.material.emissive || (l.key === 'nav' && l.mesh.material.emissive.b > 0.5)) continue;
      for (const p of lensSites(l, model.grp)) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ userData: { progOwner: 'aircraft / lamps / lens glow sprite' }, map: glowTex, color: 0x000000, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, fog: false }));  // pre-ok: colour 0 here; CK.glow drives it x P
        sp.position.copy(p); sp.scale.set(G.m, G.m, 1); sp.visible = false; sp.name = 'lensGlow:' + l.key; sp.raycast = () => {};
        model.grp.add(sp); model.glows.push({ sprite: sp, key: l.key, e: G.e, col: l.mesh.material.emissive.clone() });
      }
    }
    if (model.spot) { model.grp.remove(model.spot); model.grp.remove(model.spot.target); model.spot = null; }
    for (const k of ['floodLight', 'pedalLight'])
      if (model[k]) { model.grp.remove(model[k]); model[k] = null; }
    const lens = (model.lamps || []).find(l => l.kind === 'lens' && (l.key === 'land' || l.key === 'taxi'));
    const c = lensCentre(lens);
    if (c) {
      const s = new THREE.SpotLight(0xfff2dc, 0, 120, 0.42, 0.5, 1.2);  // pre-ok: intensity 0 here; CK.glow drives it x P
      s.position.copy(c);
      s.target.position.set(c.x - 40, c.y - 6, c.z);       // ahead is −x, and down a little
      model.grp.add(s); model.grp.add(s.target);
      model.spot = s;
    }
    if (THREE.PointLight) {
      const fl = lensCentre((model.lamps || []).find(l => l.kind === 'lens' && l.key === 'flood'));
      if (fl) { const L = new THREE.PointLight(0xff9f50, 0, 3.6, 1.6); L.position.copy(fl); model.grp.add(L); model.floodLight = L; }  // pre-ok: intensity 0 here; CK.glow drives it x P
      const pd = lensCentre((model.lamps || []).find(l => l.kind === 'lens' && l.key === 'pedal'));
      if (pd) { const L = new THREE.PointLight(0xffc27a, 0, 1.2, 1.6); L.position.copy(pd); model.grp.add(L); model.pedalLight = L; }  // pre-ok: intensity 0 here; CK.glow drives it x P
    }
  };

  // ---- the lights a pilot flies with ------------------------------------------
  CK.handSw = {};                 // the switches a hand set since the last sunset / sunrise
  CK.gkUntil = {};                // G2812: a GPS softkey pressed - held in until this performance.now()
  CK.lightsNight = null;          // the rule's last night state (the edge clears handSw)
  CK.lightsFor = (day, ias, hAboveField) => {
    const night = !day.sunUp, low = hAboveField < 150, slow = ias < 15;
    // (G442.3: the cabin's flood and the feet come up with the panel - the user's "when starting
    // at night, all lights should be on by default"; a hand's dimmer is the hand's, as any switch)
    // (the user 4 Nov: "nav lights only by day": the nav lights burn day and night, on any aeroplane with a bus to feed them)
    return { nav: 1, beacon: night ? 1 : 0, instr: night ? 1 : 0, flood: night ? 0.5 : 0, pedal: night ? 0.5 : 0,
             land: night && low && !slow ? 1 : 0, taxi: night && low && slow ? 1 : 0 };
  };
  CK.lightsRule = (day, sim, cg) => {
    if (!day || !sim) return null;
    const o = sim.out || {};
    const r = CK.lightsFor(day, o.Veas != null ? o.Veas : (o.V || 0), (cg ? cg[1] : 0) - CK.qnh);
    const night = !day.sunUp;
    if (CK.lightsNight !== null && CK.lightsNight !== night) CK.handSw = {};   // the edge: the pilot's hand on every switch
    CK.lightsNight = night;
    for (const k in r) if (('sw_' + k) in CK.sw && !CK.handSw['sw_' + k]) CK.sw['sw_' + k] = r[k];
    return r;
  };
  // ---- the readings, once per frame ----------------------------------------
  // ctx: { ap (its clock), out (sim.out), fuel (sim.fuel), eng (sim.eng) }
  // PARK-TAG: THE PARKING BRAKE'S ONE DOOR - the dash's knob, the bound key or button, a reset. Let go, the wheels are free
  // at once (the bound step did that; the knob's click left the last brake=1 on the linkage till the hand wrote again), and
  // every change is on the flight recorder as a 'park' event: { on, how } (how: knob | key | reset), so a log says who set it
  CK.setPark = (on, how) => {
    on = !!on; if (on === !!CK.park) return;
    CK.park = on;
    if (!on && CK.sim && CK.sim.ctl) CK.sim.ctl.brake = 0;
    try { const R = typeof window !== 'undefined' ? window.FLIGHT_REC : null; if (R && R.event && !R.off) R.event('park', null, null, { on, how: how || null }); } catch (e) {}
  };
  CK.frame = (dt, sim, ap, ctx) => {
    if (!sim) return;
    ctx = ctx || {};
    CK.t += dt;
    const o = sim.out || {}, F = sim.fuel || {}, E = (sim.eng && sim.eng[0]) || { running: true, key: 'both', crank: 0 };
    const cg = sim.cgPos();
    CK.cg = cg;                                    // G2803: the GPS reads where the aeroplane is off this frame's own
    const bus = CK.bus;
    // THE PILOT'S LIGHTS (SKY chantier; G436.12 the rule moved here from 43_pilot.js so it runs
    // under a hand too - the pilot's update does not, and a night swapped in from the rail lit
    // nothing by hand): nav always (the user, 4 Nov), the beacon from sunset to sunrise, the panel with it, the landing
    // light low and moving, the taxi light low and slow. A switch a hand set (the panel's click,
    // the rail's pill) is the hand's until the next sunset or sunrise, when the rule takes all.
    if (ctx.day) CK.lightsRule(ctx.day, sim, cg);    // the switches reach the bus and the key reaches the engine
    if (bus) {
      bus.master = !!CK.sw.sw_master; bus.alt = !!CK.sw.sw_alt;
      // G318: the avionics master gates the radios' loads; G2801: the whole avionics bus (COM, XPDR, NAV, GPS)
      bus.avionics = !!CK.sw.sw_avionics;
      // G2801: the breakers the hand pushed in or pulled
      const cbK = CK.cbKeys, cbS = CK.cbSw;
      for (let i = 0; i < cbK.length; i++) {
        const inn = !(+CK.sw[cbS[i]] > 0.5);
        if (inn && bus.cb[cbK[i]] === false) bus.tripped[cbK[i]] = false;
        bus.cb[cbK[i]] = inn;
      }
      for (let i = 0; i < LIGHT_KEYS.length; i++) {
        const k = LIGHT_KEYS[i], sk = LIGHT_SW[i];
        const v = (CK.lightOn && !(CK.unfit && CK.unfit.has(k))) ? +CK.sw[sk] || 0 : 0;
        bus.setLoad(sk, LIGHT_AMPS[k] * (k === 'beacon' ? 0.5 : 1) * (v > 0 ? (v > 1 ? 1 : v) : 0));
      }
      // G2808 (W4): the alternator is belted to the ENGINE - a windmilling prop with the engine stopped charges nothing
      const rpmProp = E.running ? (o.rpm && o.rpm[0]) || 0 : 0;
      bus.step(dt, rpmProp, E.crank > 0);
      // a breaker that opened itself pops out under the hand
      for (let i = 0; i < cbK.length; i++) if (bus.cb[cbK[i]] === false) CK.sw[cbS[i]] = 1;
    }
    const busOk = bus ? bus.ok : true;
    CK.elecAlarms(dt, E, o);
    // G2801: the GPS is alive on the avionics bus, behind its breaker (G2814: and its own power buttons - the load
    // off the bus with every display switched off; each display's own button is gps_face.js's to read)
    if (bus && CK.gpsFit) {
      const on1 = +CK.sw.sw_gps > 0.5, on2 = CK.gpsPair && +CK.sw.sw_gps2 > 0.5;
      bus.on.gps = on1 || on2;
      if (CK.gpsPair) bus.setLoad('gps', CK.gpsAmps * ((on1 ? 1 : 0) + (on2 ? 1 : 0)) / 2);   // (a pair: each display half)
    }
    CK.gpsOn = CK.gpsFit && CK.pw('gps');
    // G318: THE NEW CONTROLS' NUMBERS ON THE LINKAGE. The parking brake holds
    // the wheels through ctl.brake after the hand's write; the trim wheel
    // shows the input's bias; the fuel selector its position. OFF stops the
    // engine (the fuel valve), and it stays stopped until the key starts it.
    // PARK-TAG (b10, the user's Cherokee 26 Dec: the hand drove 2.3 min against a parking brake nobody saw): A RESET
    // RELEASES IT, every reset alike - the aeroplane starts with the brake off (G318). Only a rebuild cleared it: the R
    // key, a re-placement or a flight restart kept a brake set before them. The flight clock running back is the reset
    { const tN = +sim.t; if (CK.park && CK.parkT != null && Number.isFinite(tN) && tN < CK.parkT - 0.5) CK.setPark(false, 'reset');
      CK.parkT = Number.isFinite(tN) ? tN : null; }
    if (sim.ctl) {
      if (CK.park) sim.ctl.brake = 1;
      const W2 = typeof window !== 'undefined' ? window : {};
      const INP2 = W2.FLYDIY_INPUT;
      sim.ctl.trim = INP2 && typeof INP2.trim === 'function' ? INP2.trim() : 0;
      sim.ctl.fuel = +CK.sw.fuel || 0;
    }
    // WS-494: a battery build has no fuel valve (no selector drawn, the U key inert): its motor never stops on it
    if (CK.energy && CK.energy.kind === 'battery') CK.sw.fuel = 3;
    if ((+CK.sw.fuel || 0) === 0 && E.running && sim.setEngine) {
      const n = sim.eng ? sim.eng.length : 1;
      for (let e = 0; e < n; e++) sim.setEngine(e, { running: false });
    }
    // the key springs back from START once the engine has caught (or the
    // crank has been let go)
    if (CK.key === 'start' && E.crank <= 0) { CK.key = 'both'; CK.sw.key = 3; }
    // sources: suction for the gyros, the bus for the electric ones
    const fit = CK.fit;
    const ias = o.Veas != null ? o.Veas : (o.V || 0);
    const vacOk = fit ? (fit.vac === 'pump' ? E.running : fit.vac === 'venturi' ? ias > 20 : false) : true;
    const aiElec = !!(fit && fit.items && fit.items.includes('aiE'));
    const gyroOk = aiElec ? CK.pw('aiE') : vacOk;
    CK.gyroOk = gyroOk; CK.busOk = busOk;
    // the raw numbers
    raw.ias = ias < 35 / 3.6 ? 0 : ias;   // G700: the ASI's floor - the needle sits on its stop below ~35 km/h (app.js hud)
    raw.alt = cg[1] - CK.qnh;
    raw.vs = o.vs || 0;
    raw.roll = o.roll || 0;                // G1107: erect or hanging plumb, the ball shows the attitude
    raw.pitch = o.pitch || 0;              // (a dead gyro only answers slower - LAG_HANG, below)
    raw.r = CK.pw('turn') ? (o.r || 0) : 0;          // G2801: the turn coordinator on its own breaker
    // B17: the ball's drive keeps its key ('beta', baked in every panel's join) but reads the BALL (the solver's slipBall,
    // the apparent gravity across the body), in the tube's old units: the slip scale's +-0.25 spans +-20 deg of tube, so
    // the ball's angle in degrees / 80 sits it where it truly rests (a solver from before B17: the sideslip, as it was)
    raw.beta = o.slipBall != null ? o.slipBall * (180 / Math.PI) / 80 : (o.beta || 0);
    // the compass's heading, north -z (AVIONICS-PFD-LAND 7 Nov: the nav angle, 0 = +x, plus 90 - the strips' numbers, the
    // PFD's heading arc, the HUD and the flight recorder; the DG and compass cards read the nav angle raw, 90 deg off them)
    raw.hdg = (navDeg(o.hdg || 0) + 90) % 360;
    // ENGUNITS E3: the engine dials read the selector's engine (the switch row's engSel, above four engines only; else engine 1, the one the list and the levers call so)
    const kE = sim.eng && sim.eng.length > 4 ? clamp(Math.round(+CK.sw.engSel || 0), 0, sim.eng.length - 1) : 0, iE = sim.eng && sim.eng.length > 1 && CK.engOrder && CK.engOrder[kE] != null ? CK.engOrder[kE] : kE, EG = iE ? sim.eng[iE] : E;
    raw.rpmEng = (o.rpmEng && o.rpmEng[iE]) || 0;
    raw.nz = o.nz != null ? o.nz : 1; raw.nzMax = o.nzMax != null ? o.nzMax : 1; raw.nzMin = o.nzMin != null ? o.nzMin : 1;
    raw.oilP = EG.running ? 62 * PSI * Math.min(1, 0.5 + 0.5 * raw.rpmEng / 2000) : 0;
    // ENGINE-COOLING: the oil temperature from the cooling air (display only: nothing flies differently for it yet - the
    // power pull-back over the red line waits for the user's ruling on the proposed cooling rows). The needle's own lag
    // (LAG.oilT) is the oil's warming; an unmeasured cowl reads the 82 C it always did
    let oilNow = 82;
    if (EG.running && CK.coolS && sim.probeAir) {
      try {
        const A = sim.probeAir();
        const G = genCoolOilC(CK.coolS, { air: A.air, h: A.h, pFrac: Math.max(0.1, +(sim.ctl && sim.ctl.thr) || 0), Veas: ias, ground: ias < 15 });
        if (G && isFinite(G.oilC)) oilNow = G.oilC;
      } catch (e) {}
    }
    raw.oilT = EG.running ? oilNow : Math.max(15, (CK.readings.oilT || 15));
    // THE FUEL / CHARGE GAUGE (A3): the fraction of the DESIGN capacity
    // aboard - a pack's state of charge (`soc`; `frac` stays 1 on a battery
    // build, which is why a charge gauge reading it sat on F for ever), a
    // tank's litres over its capacity (the fill, not F, is what was loaded).
    // The charge gauge is fed by the pack and reads while the pack has
    // anything; the fuel gauge is on the bus and dies with it (to E).
    const EK = CK.energy || { kind: F.kind || 'fuel', capacity: 0 };
    const onPack = EK.kind === 'battery';
    const qty = onPack ? (F.soc != null ? clamp(F.soc, 0, 1) : (F.frac != null ? F.frac : 1))
              : (EK.capacity > 0 && F.litres != null) ? clamp(F.litres / EK.capacity, 0, 1)
              : (F.frac != null ? F.frac : 1);
    raw.fuelFrac = (onPack || CK.pw('fuel')) ? qty : 0;
    raw.volts = bus && CK.pw('volts') ? bus.V : 0;
    raw.ampsOut = bus && CK.pw('volts') ? -bus.amps : 0;   // G2808 (W5): the ammeter, out of the battery (+ discharge)
    // THE CLOCK IS THE DAY'S (SKY chantier): the world's local time when a day is on the
    // context, else 12:00 plus the flight's own clock as it always was
    const tClock = (ctx.day && ctx.day.localSeconds != null) ? ctx.day.localSeconds : 12 * 3600 + (ap && ap.t != null ? ap.t : CK.t);
    CK.readings.clockH = (tClock / 3600) % 12;
    CK.readings.clockM = (tClock / 60) % 60;
    CK.readings.clockS = tClock % 60;
    // the lags
    const R = CK.readings;
    const RK = CK.rawKeys || Object.keys(raw);      // (G2801: the key list made once, at bind - not every frame)
    for (let ri = 0; ri < RK.length; ri++) {
      const k = RK[ri];
      // POSE-HOLD (16 Dec, map reds): a broken solver's number never enters a lag - a filter that took one NaN kept it, and
      // the airspeed, the altitude and the g stayed dead after the card's Fly, until a reload. The needle holds where it was
      if (!Number.isFinite(raw[k])) continue;
      const tau = !gyroOk && (k === 'roll' || k === 'pitch') ? LAG_HANG : LAG[k];
      if (k === 'hdg') {
        // the shortest way round for a heading
        let d = raw.hdg - R.hdg; while (d > 180) d -= 360; while (d < -180) d += 360;
        R.hdg = (R.hdg + d * Math.min(1, dt / (tau || 0.5)) + 360) % 360;
        continue;
      }
      if (!tau) { R[k] = raw[k]; continue; }
      R[k] += (raw[k] - R[k]) * Math.min(1, dt / tau);
    }
    // a dead DG freezes - the DG is a SUCTION gyro whatever attitude indicator sits beside it (G2808, W3: with an
    // electric AI fitted it used to run on that AI's power)
    if (!vacOk) R.hdgDg = R.hdgDg == null ? R.hdg : R.hdgDg;
    else R.hdgDg = R.hdg;
    // the lamps and the faces
    CK.glow(dt);
  };
  // each lamp's lens and cup, the faces' backlight
  // THE NIGHT DIMMER (A6, 2026-09-20 - the playtest: "lights on at night -> the interior overexposed"):
  // every lamp here was judged at the day's exposure (~0.92), and the night's schedule opens 15.5
  // stops for the moonlit world (light_rig EV_KNOTS: a game night, readable) - x42 000 on a 0.9 cd
  // flood is a white cabin. The tone mapper has no eye of its own, so the lamps take the dimmer a
  // pilot turns at night: intensities x (0.92 / exposure)^p - p 0.92 for what is read up close (the
  // faces, the flood, the pedal light: on screen ~2x the day's), 0.8 for what is seen from outside
  // (the landing light, the lenses: ~5x, a presence in the dark). The shed caps its exposure instead
  // (hangar.js LAMP_EX_CAP) - a room lit by its lamps; a cockpit flies over a world that must stay seen.
  CK.nightK = (p) => {
    const W = typeof window !== 'undefined' ? window : {};
    const ex = (W.GFX && W.GFX.exposureBase && W.GFX.exposureBase() != null) ? W.GFX.exposureBase() : 0.92;
    return Math.pow(0.92 / Math.max(0.92, ex), p);
  };
  // THE ELECTRICS' ALARMS (ELEC-SYSTEMS, 9 Nov; the user: "Do we even compute the discharge?"). The bus always did; this
  // says it. Each frame: LOW VOLTS (the bus up, under 11.9 V and nothing charging - the battery is going down), NOT
  // CHARGING (the engine turning above the generator's cut-in, the switch on, the generator not carrying the bus: its
  // breaker is out), BATTERY FLAT (a battery fitted, the master on, the bus dead), and a refused start for 5 s. A build
  // with no electrics says nothing (no bus to fail). Pure reads of the bus: it changes no number the bus computes.
  CK.elecAlarms = (dt, E, o) => {
    const out = [], bus = CK.bus, fit = CK.fit;
    if (CK.startWhyT > 0) { CK.startWhyT = Math.max(0, CK.startWhyT - (dt || 0)); if (CK.startWhy) out.push({ key: 'start', text: CK.startWhy }); }
    if (bus && fit && bus.master && (fit.battAh > 0 || fit.altA > 0)) {
      const rpm = E && E.running ? ((o && o.rpm && o.rpm[0]) || 0) : 0;
      if (fit.battAh > 0 && !bus.ok) out.push({ key: 'flat', text: 'BATTERY FLAT - the bus is dead' });
      else if (fit.battAh > 0 && !bus.altOn && bus.V < 11.9 && !(E && E.crank > 0))   // (a crank's dip is not a low battery)
        out.push({ key: 'lowV', text: 'LOW VOLTS ' + bus.V.toFixed(1) + ' V - the battery is discharging' });
      if (fit.altA > 0 && bus.alt && rpm >= (bus.cutIn || 1100) && !bus.altOn) out.push({ key: 'alt', text: 'NOT CHARGING - the generator is off line' });
    }
    CK.alarms = out;
    return out;
  };
  // why a start did nothing: called by setKey on START (the solver refuses silently; the pilot hears why)
  CK.startRefused = () => {
    const fit = CK.fit, bus = CK.bus, sim = CK.sim;
    const E = sim && sim.eng && sim.eng[0];
    if (!E || E.running || E.crank > 0) return '';
    if (fit && !fit.starter) return 'NO STARTER - swing the prop by hand';
    if (bus && !bus.master) return 'MASTER OFF - the starter has no power';
    if (bus && !bus.starterOk) return 'BATTERY FLAT - the starter will not turn';
    return '';
  };
  // G2801: is a load alive - the bus up, the master, its breaker and its bus (true with no bus: the shed's bench)
  CK.pw = key => (CK.bus ? CK.bus.powered(key) : true);
  CK.glow = dt => {
    const busOk = CK.busOk !== false;
    const beacon = 0.12 + 0.88 * Math.pow(Math.max(0, Math.cos(2 * Math.PI * (CK.beaconHz != null ? CK.beaconHz : 0.75) * CK.t)), 10);
    // G2620 THE PRE-EXPOSURE: the frame holds radiance x P at night (light_rig) - every lamp, lens, face and light here x P
    const Wp = typeof window !== 'undefined' ? window : {}, Pp = Wp.LIGHT_RIG && Wp.LIGHT_RIG.P ? Wp.LIGHT_RIG.P() : 1;
    const kIn = CK.nightK(0.92) * Pp, kOut = CK.nightK(0.8) * Pp;
    const LS = CK.lampSw || [];
    for (let i = 0; i < (CK.lamps || []).length; i++) {
      const l = CK.lamps[i];
      // the master / alternator buttons light with their own switch (4d),
      // the lamps with theirs when the lights are fitted; G2801 (W1): the
      // avionics master's cap is its own switch's too, lights fitted or not;
      // a lamp whose breaker is out is dark
      const fitted = CK.lightOn || l.key === 'master' || l.key === 'alt' || l.key === 'avionics';
      const gl = l.key === 'gearG' || l.key === 'gearR' || l.key === 'gearB';   // GEAR-LEVER: the gear's own law
      const v = gl ? (busOk ? CK.gearLamp(l.key) : 0) : fitted && busOk && CK.pw(LS[i]) ? clamp(+CK.sw[LS[i]] || 0, 0, 1) : 0;
      const gain = l.key === 'beacon' ? beacon : 1;
      const inside = l.key === 'flood' || l.key === 'pedal' || l.key === 'instr' || l.key === 'master' || l.key === 'alt' || gl;
      if (l.mesh.material && l.mesh.material.emissive)
        l.mesh.material.emissiveIntensity = v * gain * (l.kind === 'lens' ? 2.4 : 0.55) * (l.k || 1) * (inside ? kIn : kOut);   // G468: the socket's third  pre-ok: kIn / kOut carry P
    }
    if (CK.model && CK.model.spot) {
      const land = CK.lightOn && busOk && CK.pw('sw_land') ? clamp(+CK.sw.sw_land || 0, 0, 1) : 0;
      const taxi = CK.lightOn && busOk && CK.pw('sw_taxi') ? clamp(+CK.sw.sw_taxi || 0, 0, 1) : 0;
      CK.model.spot.intensity = (4.0 * land + 1.6 * taxi) * kOut;
      CK.model.spot.angle = land ? 0.30 : 0.62;
    }
    // the lens glows: an exposed level (x P / the true exposure), in from the first dusk; by day nothing
    if (CK.model && CK.model.glows && CK.model.glows.length) {
      const ex = Wp.GFX && Wp.GFX.exposureBase && Wp.GFX.exposureBase() != null ? Wp.GFX.exposureBase() : 0.92;
      const kG = clamp((Math.log2(Math.max(1, ex)) - 1.5) / 3, 0, 1) * Pp / Math.max(0.92, ex);
      for (const g of CK.model.glows) {
        const v = CK.lightOn && busOk && CK.pw('sw_' + g.key) ? clamp(+CK.sw['sw_' + g.key] || 0, 0, 1) : 0, on = v * (g.key === 'beacon' ? beacon : 1) * g.e * kG;
        g.sprite.visible = on > 0;
        if (on > 0) g.sprite.material.color.copy(g.col).multiplyScalar(on);   // pre-ok: kG carries P
      }
    }
    // the cabin's own two lights follow their dimmers (G296)
    if (CK.model && CK.model.floodLight)
      // NIGHT-BRIGHT, the user 4 Nov: "ensure the cabin is lit": from outside at night the flood reads through the glass at 40 (from the seat its 3.2, the instruments' night as it was); in from the first dusk, like the glows
      CK.model.floodLight.intensity = (3.2 + (CK.eyeOut ? 36.8 * clamp((Math.log2(Math.max(1, Wp.GFX && Wp.GFX.exposureBase && Wp.GFX.exposureBase() || 1)) - 1.5) / 3, 0, 1) : 0)) * kIn * (CK.lightOn && busOk && CK.pw('sw_flood') ? clamp(+CK.sw.sw_flood || 0, 0, 1) : 0);
    if (CK.model && CK.model.pedalLight)
      CK.model.pedalLight.intensity = 0.35 * kIn * (CK.lightOn && busOk && CK.pw('sw_pedal') ? clamp(+CK.sw.sw_pedal || 0, 0, 1) : 0);
    const W = typeof window !== 'undefined' ? window : {};
    const PLm = W.CAGE_PANEL && W.CAGE_PANEL.material ? W.CAGE_PANEL.material('faces') : null;
    CK.dimNow = CK.lightOn && busOk && CK.pw('sw_instr') ? clamp(+CK.sw.sw_instr || 0, 0, 1) : 0;   // the hands read it in pose (G305)
    if (PLm) PLm.emissiveIntensity = CK.dimNow * 1.6 * kIn;  // pre-ok: kIn carries P
  };

  // ---- the hands ---------------------------------------------------------------
  // gauges: [{obj, c}] from app.js's build; c = the join's ctl record
  CK.pose = model => {
    const G = model && model.gauges; if (!G) return;
    const tNow = typeof performance !== 'undefined' ? performance.now() : 0;   // (G2812: a softkey's press)
    const R = CK.readings;
    for (const g of G) {
      const c = g.c, o = g.obj;
      if (!o || !o.quaternion || !c.ax) continue;
      let a1 = 0, a2 = 0;
      const drv = c.drive;
      switch (c.law) {
        case 'lin': {
          let v = R[drv]; if (v == null) v = 0;
          // G2801: an electric dial dies with its own breaker as with the bus
          if (c.gauge && CK.fit && isElectric(c.gauge) && !(CK.busOk && CK.pw(c.gauge))) v = REST[drv] != null ? REST[drv] : 0;
          a1 = interp(c.stops, v) * D2R; break;
        }
        case 'turn': {
          const v = R[drv] || 0, per = c.perSI || 1;
          a1 = (((v / per) % 1) + 1) % 1 * 2 * Math.PI; break;
        }
        case 'ball': a1 = -(R.roll || 0); a2 = -(R.pitch || 0); break;
        case 'card': a1 = (drv === 'hdg' && c.gauge === 'dg' ? (R.hdgDg != null ? R.hdgDg : R.hdg) : R.hdg) * D2R; break;
        case 'switch': { const v = +CK.sw[drv] || 0; a1 = (c.k != null ? c.k : 0.42) * (v > 0.5 ? 1 : -1); break; }   // G371: k 0 = a push-pull
        case 'knob': { const v = clamp(+CK.sw[drv] || 0, 0, 1); a1 = (-135 + 270 * v) * D2R; break; }
        case 'key': { a1 = (c.k || Math.PI / 6) * clamp(+CK.sw.key || 0, 0, 4); break; }
        case 'engSel': { a1 = -135 * D2R + (c.k || 0) * Math.max(0, Math.round(+CK.sw.engSel || 0)); break; }   // E3: engine 1 at the left end
        // G335: the dash flap switch follows the flap COMMAND (the linkage's
        // own number on ctl — the AP's or the hand's)
        case 'flap': { const sm = CK.sim; a1 = (c.k || 0.75) * clamp(sm && sm.ctl ? +sm.ctl.flap || 0 : 0, 0, 1); break; }
        // SKIS: the wheel-skis' selector follows its command (the hand's or the AP's on ctl.ski; unset, where the skis are)
        case 'ski': { const sm = CK.sim, cmd = sm && sm.ctl && (sm.ctl.ski === 0 || sm.ctl.ski === 1) ? sm.ctl.ski
                        : (sm && sm.out && sm.out.ski > 0.5 ? 1 : 0); a1 = (c.k || 0.45) * (2 * cmd - 1); break; }   // (UP up, DN down)
        // SKIS: the add-on box's lamps - amber while the pump runs (the skis in transit), green down and locked
        case 'skiLamp': { const sm = CK.sim, ps = sm && sm.out && typeof sm.out.ski === 'number' ? sm.out.ski : null;
                          o.visible = ps !== null && (drv === 'skiDn' ? ps > 0.98 : ps > 0.02 && ps < 0.98); a1 = 0; break; }
        // GEAR-LEVER: the gear selector follows the HANDLE (ctl.gear: 1 down, 0 up - the hand's, the key's or the AP's),
        // not the gear: the lever is where the pilot put it, the lamps say where the gear is
        case 'gear': { const sm = CK.sim, h = sm && sm.ctl && sm.ctl.gear === 0 ? 0 : 1; a1 = (c.k || 0.5) * (1 - 2 * h); break; }
        default: a1 = 0;
      }
      // A3: THE LAW IS ABSOLUTE, THE GEOMETRY IS NOT - the snapshot holds the
      // part turned to the pose the garage drew it in (c.rest, radians about
      // ax, from the join), so that turn comes off before the law's angle
      // goes on. Without it the tacho's 0 sat at 3 o'clock, the fuel's E at
      // 8, every dial whose scale starts off 12 o'clock read its rest twice.
      if (c.rest) a1 -= (c.sgn || 1) * c.rest;
      vA.set(c.ax[0], c.ax[1], c.ax[2]);
      qA.setFromAxisAngle(vA, (c.sgn || 1) * a1);
      if (c.ax2) {
        vB.set(c.ax2[0], c.ax2[1], c.ax2[2]);
        qB.setFromAxisAngle(vB, (c.sgn2 || 1) * a2);
        qA.multiply(qB);
      }
      o.quaternion.copy(qA);
      // G371: a push-pull stands out when on — the slide the join carried,
      // from the group's home (its pivot)
      if (c.slide && g.home && o.position && o.position.set) {
        const s = c.law === 'switch' ? (+CK.sw[drv] > 0.5 ? 1 : 0) : c.law === 'gpskey' ? ((CK.gkUntil[drv] || 0) > tNow ? 1 : 0) : 0;
        o.position.set(g.home[0] + c.slide[0] * s, g.home[1] + c.slide[1] * s, g.home[2] + c.slide[2] * s);
      }
      // THE HAND IS LIT BY THE POSTS WHERE IT POINTS (G305): the same law
      // the face was painted with, at the hand's angle, on its own material
      if (c.law === 'lin' || c.law === 'turn') {
        const PGn = W0.PANEL_GEN;
        const irr = PGn && PGn.postIrrAt ? PGn.postIrrAt((c.sgn || 1) * a1 / D2R, 0.75) : 1;
        for (const ch of o.children || [])
          if (ch.userData && ch.userData.needle && ch.material)
            ch.material.emissiveIntensity = (CK.dimNow || 0) * 0.9 * irr * (W0.LIGHT_RIG && W0.LIGHT_RIG.P ? W0.LIGHT_RIG.P() : 1);   // G2620: x P
      }
    }
  };
  const W0 = typeof window !== 'undefined' ? window : {};
  const isElectric = gauge => {
    // A3: the charge gauge is the pack's, not the bus's
    if (gauge === 'fuel' && CK.energy && CK.energy.kind === 'battery') return false;
    const I = typeof GEN_INSTR !== 'undefined' ? GEN_INSTR[gauge] : null;
    return !!(I && I.power === 'elec');
  };

  // ---- the cockpit view: the pilot goes away -----------------------------------
  // The pilot is the crew layer's pilot occupant (the one whose head the eye
  // is published off), flown as a live character (G246:
  // model.people[0].inst, its `meshes`) or as the character's buckets of the
  // bake (`char`, CK.pilotKey). Both are hidden while
  // you look out of that head — the eye sits INSIDE it, and a skull around
  // the camera is a black screen. The character's meshes land async, so
  // this is asked every frame and hides what has arrived since.
  CK.cockpitView = (on, model) => {
    if (!model || !model.meshes) return;
    if (!on) { for (const m of CK.hidden) m.visible = true; CK.hidden = []; return; }
    const mats = model.mats || {};
    if (!CK.hidden.length) for (const k in model.meshes) {
      const m = mats[k] || {};
      const isPilot = CK.pilotKey && m.char === CK.pilotKey;
      if (isPilot && model.meshes[k].visible) { model.meshes[k].visible = false; CK.hidden.push(model.meshes[k]); }
    }
    const P = model.people && model.people[0];
    const ms = P && P.inst && P.inst.meshes;
    if (ms) for (const m of ms) if (m && m.visible) { m.visible = false; CK.hidden.push(m); }
  };

  // ---- the click: a switch, a knob, the key --------------------------------------
  // The reticle needs a control before it needs an occluder. Only postpone
  // stock Mesh casts, which report their own object and never prune children.
  // Custom folds may return a different part. Preserve their order and the
  // original traversal order for equal distances. Rebuild membership each
  // time so a changed model, parent, GPS material or gauge cannot go stale.
  // PICK-HOVER ON (A0 28 Dec, pickmeasure-2: the same answer at all 257 C172 / 247 Cub points aimed at the controls, the worst hover
  // pick 21.4 -> 2.1 ms and 29.7 -> 8.5 ms - a frame's single spike): ON by default; ?pickhover=0 the stock recursive cast, the A/B
  const quickHover = !(typeof location !== 'undefined' && /[?&]pickhover=0(?:&|$)/.test(location.search));
  const measureHover = typeof location !== 'undefined' && /[?&]pickhover=[01](?:&|$)/.test(location.search);
  const hoverStats = measureHover ? { fast: quickHover, calls: 0, missesSkipped: 0, castsSaved: 0, ms: 0, maxMs: 0 } : null;
  if (measureHover && typeof window !== 'undefined') window.COCKPIT_HOVER_STATS = hoverStats;
  const controls = new Set(), pending = [], offsets = [], early = [], ordered = [];
  function hoverHits(model) {
    for (const g of model.gauges) controls.add(g.obj);
    if (model.picks) for (const p of model.picks) controls.add(p.obj);
    function visit(o, parentControl) {
      const control = parentControl || (o !== model.grp && controls.has(o));
      if (o.layers.test(ray.layers)) {
        const panel = o.material && o.material.userData && o.material.userData.panelSet;
        if (!control && panel !== 'gps' && panel !== 'gps2' && o.raycast === THREE.Mesh.prototype.raycast) {
          pending.push(o); offsets.push(early.length);
        } else if (o.raycast(ray, early) === false) return;
      }
      for (let i = 0, n = o.children.length; i < n; i++) visit(o.children[i], control);
    }
    try {
      visit(model.grp, false);
      if (!early.length) {
        if (hoverStats) { hoverStats.missesSkipped++; hoverStats.castsSaved += pending.length; }   // (the stats only under ?pickhover=0/1)
        return [];
      }
      let j = 0;
      for (let i = 0; i < pending.length; i++) {
        while (j < offsets[i]) ordered.push(early[j++]);
        pending[i].raycast(ray, ordered);
      }
      while (j < early.length) ordered.push(early[j++]);
      return ordered.slice().sort((a, b) => a.distance - b.distance);
    } finally {
      controls.clear();
      pending.length = offsets.length = early.length = ordered.length = 0;
    }
  }
  CK.pick = (camera, x, y, model, hover) => {
    if (!hoverStats || hover !== true) return pick(camera, x, y, model, hover === true);   // (PICK-HOVER ON: the hover's own path with no stats too)
    const start = performance.now();
    try { return pick(camera, x, y, model, true); }
    finally {
      const ms = performance.now() - start;
      hoverStats.calls++; hoverStats.ms += ms;
      hoverStats.maxMs = Math.max(hoverStats.maxMs, ms);
    }
  };
  const pick = (camera, x, y, model, hover) => {
    if (!model || !model.gauges || !model.grp) return null;
    ndc.set(x, y);
    ray.setFromCamera(ndc, camera);
    let hits;
    try { hits = quickHover && hover === true ? hoverHits(model) : ray.intersectObject(model.grp, true); } catch (e) { return null; }
    for (const h of hits) {
      // G2813: the GPS's glass is a touch screen - a hit on it (its material: gps_face.js's, the join's 'gps' bucket)
      // carries where it landed, its uv, to the click
      const mg = h.object.material;
      if (mg && mg.userData && (mg.userData.panelSet === 'gps' || mg.userData.panelSet === 'gps2') && h.uv && h.object.visible)
        return { pick: 'gps', obj: h.object, u: h.uv.x, v: h.uv.y, unit: mg.userData.panelSet === 'gps2' ? 1 : 0, c: { law: 'pick:gps', drive: 'gps' } };
      // C4b (G875): a hit on the baked model's fold names the part its triangle rides (flown_bake.js mergeModel)
      let a = h.part || h.object;
      while (a && a !== model.grp) {
        const g = model.gauges.find(q => q.obj === a);
        if (g) return g.c.law === 'flap' ? Object.assign({ pick: 'flap' }, g) : g.c.law === 'ski' ? Object.assign({ pick: 'ski' }, g) : g.c.law === 'gear' ? Object.assign({ pick: 'gear' }, g) : g;   // G335: the dash switch is the lever's click (SKIS: the selector's)
        // G318: the flap lever, the brake, the fuel selector, the trim wheel
        const pk = model.picks && model.picks.find(q => q.obj === a);
        if (pk) return { pick: pk.key, obj: pk.obj, c: { law: 'pick:' + pk.key, drive: pk.key } };
        a = a.parent;
      }
      // glass and its companion pass are see-through: the ray goes on; the
      // first opaque thing that is not a gauge ends it
      const mt = h.object.material;
      const clear = !mt || mt.transparent || (mt.opacity != null && mt.opacity < 1) || mt.colorWrite === false;
      if (h.object.visible && !clear) break;
    }
    return null;
  };
  const engSelN = c => Math.max(1, Math.round(270 * D2R / (c.k || 1)) + 1);   // E3: the selector's positions, off its step
  // WS-496: the pull knobs' steps (input.js ids)
  const PULL_STEP = { wrud: 'waterRudder', twlock: 'twLock', dump: 'dump', gearEmg: 'gearEmg', tow: 'towRelease' };
  // returns true when it took the click
  CK.click = (g, button) => {
    if (!g || !g.c) return false;
    const c = g.c, drv = c.drive;
    let did = false;
    // G318: the four controls. The right button is the head's (4c), so a
    // click has ONE direction and the drag has both (below): the flap lever
    // steps a notch further (and back to up from the last, the knobs'
    // cycle); the brake knob toggles the parking brake; the fuel selector
    // steps OFF / R / L / BOTH round; the trim wheel a nose-up step.
    if (g.pick) {
      const W3 = typeof window !== 'undefined' ? window : {};
      const INP3 = W3.FLYDIY_INPUT;
      if (g.pick === 'flap' && INP3 && INP3.fire) {
        const st = INP3.state ? INP3.state() : null, n = st && st.notches ? st.notches.length : 2, i = st ? st.flapI : 0;
        if (i >= n - 1) for (let k = 0; k < i; k++) INP3.fire('flapUp'); else INP3.fire('flapDown');
        did = true;
      }
      else if (g.pick === 'ski' && INP3 && INP3.fire) { INP3.fire('ski'); did = true; }   // SKIS: the selector's click
      else if (g.pick === 'brake') { CK.setPark(!CK.park, 'knob'); did = true; }
      else if (g.pick === 'fuel' && !(CK.energy && CK.energy.kind === 'battery')) { const i = clamp(Math.round(+CK.sw.fuel || 0), 0, 3); CK.sw.fuel = (i + 1) % 4; did = true; }
      else if (g.pick === 'trim' && INP3 && INP3.setTrim) { INP3.setTrim((INP3.trim() || 0) + 0.05); did = true; }
      else if (g.pick === 'thr') did = true;               // G364: a click holds it; the drag moves it
      // WS-493: ENGINES 2..4 (a twin's, a trimotor's, a four's own levers, edCtl_throttle2..4): a click holds it, the drag
      // writes its engine's lever (input.js eng2..eng4, ctl.eng[i].thr - the solver's per-engine record)
      else if (/^thr[2-4]$/.test(g.pick)) did = true;
      // WS-493: THE BLUE HANDLE (airbrakes): a click a fifth further out, from full back in (the flap lever's cycle)
      else if (g.pick === 'airbrake' && INP3 && INP3.setAirbrake && INP3.airbrake) {
        const a = +INP3.airbrake() || 0;
        INP3.setAirbrake(a >= 0.999 ? 0 : Math.min(1, a + 0.2)); did = true;
      }
      // WS-493: THE HAND BRAKE LEVER (brkCtl 2): a click pulls it onto its pawl, the parking brake (both mains), again
      // releases it - the knob's own state (CK.park, written to ctl.brake every frame)
      else if (g.pick === 'hbrake') { CK.park = !CK.park; did = true; }
      // WS-496: THE OPTIONS' PULL KNOBS - each the key's own step (input.js), so the knob, the key and a binding are one
      else if (PULL_STEP[g.pick] && INP3 && INP3.fire) { INP3.fire(PULL_STEP[g.pick]); did = true; }
      else if (g.pick === 'gear') did = CK.gearSet(null);  // GEAR-LEVER: a click throws the selector to its other end
      else if (g.pick === 'gps') {                         // G2813: a tap on the GPS's glass (gps_face.js touch)
        const GP = typeof window !== 'undefined' ? window.FLYDIY_GPS : null;
        did = !!(GP && GP.touch && CK.gpsOn && GP.touch(g.u, g.v, g.unit || 0));
      }
      return did;
    }
    if (c.law === 'switch') { CK.sw[drv] = +CK.sw[drv] > 0.5 ? 0 : 1; CK.handSw[drv] = true; did = true; }   // the hand's now (lightsRule)
    else if (c.law === 'gpskey') {
      // G2812: a GPS softkey - it presses in for 140 ms whatever the unit does; a unit on and past its boot switches
      // (gps_face.js key: the range, north-up / track-up, the page)
      CK.gkUntil[drv] = (typeof performance !== 'undefined' ? performance.now() : 0) + 140;
      const GP = typeof window !== 'undefined' ? window.FLYDIY_GPS : null;
      // (G2815: gk_<key> the first display's, gk1_<key> a pair's second)
      const km = /^gk(\d?)_(.+)$/.exec(String(drv));
      if (GP && GP.key && CK.gpsOn && km) GP.key(km[2], +km[1] || 0);
      did = true;
    }
    else if (c.law === 'knob') { const v = +CK.sw[drv] || 0; CK.sw[drv] = button === 2 ? (v <= 0 ? 1 : Math.max(0, v - 0.25)) : (v >= 1 ? 0 : Math.min(1, v + 0.25)); CK.handSw[drv] = true; did = true; }
    else if (c.law === 'engSel') { const n = engSelN(c); CK.sw.engSel = (Math.round(+CK.sw.engSel || 0) + (button === 2 ? n - 1 : 1)) % n; did = true; }   // E3
    else if (c.law === 'key') {
      let i = clamp(Math.round(+CK.sw.key || 0), 0, 4);
      // G442.1: a pack's POWER key has two positions - OFF, and ON over the
      // BOTH mark (there is no magneto and nothing to crank)
      if (CK.energy && CK.energy.kind === 'battery') i = i > 0 ? 0 : 3;
      else i = button === 2 ? Math.max(0, i - 1) : Math.min(4, i + 1);
      CK.setKey(KEY_STEPS[i]);
      did = true;
    }
    // the lamps answer the switch at once — a paused sim steps no frame,
    // and a switch that waits for the sim to move is a switch that looks dead
    if (did) CK.glow(0);
    return did;
  };
  // A ROTARY IS TURNED, NOT CLICKED (session 4e, the user: "click first,
  // then the movement up/down of the mouse should have them rotate cw/ccw"):
  // the press on a knob or the key takes hold of it, the mouse moving UP
  // turns it clockwise (a knob's value up, the key a step further), DOWN
  // the other way; a press let go without moving is the old click.
  CK.grab = null;
  CK.dragStart = (g, y) => {
    if (!g || !g.c) return false;
    // G318: the trim wheel, the fuel selector and the flap lever move under
    // the mouse too (the 4e idiom: up is clockwise / a notch up / lever up)
    if (g.pick === 'gear') { CK.grab = { g, y0: y, v0: 0, moved: false }; return true; }   // GEAR-LEVER: up or down by the hand
    if (g.pick === 'trim' || g.pick === 'fuel' || g.pick === 'flap' || g.pick === 'thr' || /^thr[2-4]$/.test(g.pick) || g.pick === 'airbrake') {
      const W4 = typeof window !== 'undefined' ? window : {};
      const INP4 = W4.FLYDIY_INPUT;
      // (WS-493: an engine's lever starts where the aeroplane has it - ctl.eng[i].thr, 1 while it still follows the main
      //  throttle: the input's latch axis reads 0 until it is first touched, and a drag from there jumped the lever to idle)
      const eI = /^thr[2-4]$/.test(g.pick) ? +g.pick[3] - 1 : -1, eC = eI >= 0 && CK.sim && CK.sim.ctl && CK.sim.ctl.eng ? CK.sim.ctl.eng[eI] : null;
      const v0 = eI >= 0 ? (eC && isFinite(+eC.thr) ? +eC.thr : (INP4 && INP4.axis ? +INP4.axis('eng' + g.pick[3]) || 0 : 0))   // WS-493
               : g.pick === 'airbrake' ? (INP4 && INP4.airbrake ? +INP4.airbrake() || 0 : 0)                    // WS-493
               : g.pick === 'trim' ? (INP4 && INP4.trim ? INP4.trim() : 0)
               : g.pick === 'fuel' ? clamp(Math.round(+CK.sw.fuel || 0), 0, 3)
               : g.pick === 'thr' ? (INP4 && INP4.axis ? +INP4.axis('throttle') || 0 : 0)   // G364
               : (INP4 && INP4.state ? INP4.state().flapI : 0);
      CK.grab = { g, y0: y, v0, moved: false };
      return true;
    }
    if (g.c.law === 'engSel') { CK.grab = { g, y0: y, v0: Math.round(+CK.sw.engSel || 0), moved: false }; return true; }   // E3
    if (!/^(knob|key)$/.test(g.c.law)) return false;
    CK.grab = { g, y0: y, v0: g.c.law === 'key' ? clamp(Math.round(+CK.sw.key || 0), 0, 4) : (+CK.sw[g.c.drive] || 0), moved: false };
    return true;
  };
  CK.dragTo = y => {
    const G = CK.grab; if (!G) return false;
    const dy = G.y0 - y;                               // up is positive
    if (Math.abs(dy) > 3) G.moved = true;
    if (!G.moved) return true;
    if (G.g.pick === 'trim') {                          // G318: the wheel rolls under the mouse
      const W5 = typeof window !== 'undefined' ? window : {};
      if (W5.FLYDIY_INPUT && W5.FLYDIY_INPUT.setTrim) W5.FLYDIY_INPUT.setTrim(G.v0 + dy * 0.004);
    }
    else if (G.g.pick === 'fuel') CK.sw.fuel = clamp(Math.round(G.v0 + dy / 28), 0, 3);
    else if (G.g.pick === 'thr') {                      // G364: the lever follows the hand, 150 px the travel
      const W7 = typeof window !== 'undefined' ? window : {};
      if (W7.FLYDIY_INPUT && W7.FLYDIY_INPUT.setAxis) W7.FLYDIY_INPUT.setAxis('throttle', clamp(G.v0 + dy / 150, 0, 1));
    }
    else if (/^thr[2-4]$/.test(G.g.pick)) {             // WS-493: an engine's own lever, 150 px its travel (the main one's)
      const W8 = typeof window !== 'undefined' ? window : {};
      if (W8.FLYDIY_INPUT && W8.FLYDIY_INPUT.setAxis) W8.FLYDIY_INPUT.setAxis('eng' + G.g.pick[3], clamp(G.v0 + dy / 150, 0, 1));
    }
    else if (G.g.pick === 'airbrake') {                 // WS-493: the blue handle pulled up / aft is out, 150 px its travel
      const W9 = typeof window !== 'undefined' ? window : {};
      if (W9.FLYDIY_INPUT && W9.FLYDIY_INPUT.setAirbrake) W9.FLYDIY_INPUT.setAirbrake(clamp(G.v0 + dy / 150, 0, 1));
    }
    else if (G.g.pick === 'gear') {                     // GEAR-LEVER: the lever moved up is gear UP, down is DOWN (20 px)
      if (Math.abs(dy) > 20) CK.gearSet(dy > 0 ? 0 : 1);
    }
    else if (G.g.pick === 'flap') {                     // the lever pulled up is a notch of flap
      const W6 = typeof window !== 'undefined' ? window : {};
      const I6 = W6.FLYDIY_INPUT, st = I6 && I6.state ? I6.state() : null;
      if (st && I6.fire) {
        const want = clamp(Math.round(G.v0 + dy / 36), 0, (st.notches || [0]).length - 1);
        for (let k = st.flapI; k < want; k++) I6.fire('flapDown');
        for (let k = st.flapI; k > want; k--) I6.fire('flapUp');
      }
    }
    else if (G.g.c.law === 'engSel') CK.sw.engSel = clamp(Math.round(G.v0 + dy / 28), 0, engSelN(G.g.c) - 1);   // E3
    else if (G.g.c.law === 'knob') { CK.sw[G.g.c.drive] = clamp(G.v0 + dy * 0.005, 0, 1); CK.glow(0); }
    else {
      let st = clamp(Math.round(G.v0 + dy / 28), 0, 4);
      if (CK.energy && CK.energy.kind === 'battery') st = st >= 2 ? 3 : 0;   // G442.1: OFF or ON
      if (st !== clamp(Math.round(+CK.sw.key || 0), 0, 4)) CK.setKey(KEY_STEPS[st]);
    }
    return true;
  };
  CK.dragEnd = button => {
    const G = CK.grab; CK.grab = null;
    if (!G) return false;
    if (!G.moved) return CK.click(G.g, button);        // a press let go in place: a click
    return true;
  };
  // THE DASH'S BINDABLE ACTIONS (G442.3, the user: "all possible dashboard
  // controls should be able to be mapped to joysticks, with default keyboard
  // mappings"): input.js's steps land here, and each does what the click on
  // that control does - the same writes, the same lamps answering at once.
  const DASH_LIGHT = { lightTaxi: 'taxi', lightLand: 'land', lightNav: 'nav', lightBeacon: 'beacon' };
  const DASH_DIM = { dimInstr: 'instr', dimFlood: 'flood', dimPedal: 'pedal' };   // (G2480: the pedal light)
  // HOTAS-2: THE SET STEPS - <light | master | alt | avionics>On / Off set the switch (a push button for each end, a
  // maintained toggle's two ends: input.js `sw`); the toggles above stay the keys'
  const DASH_SET = { master: 'master', alt: 'alt', avionics: 'avionics' };
  CK.dashAction = id => {
    let did = false;
    const mS = /^(\w+?)(On|Off)$/.exec(id);
    if (mS && (DASH_LIGHT[mS[1]] || DASH_SET[mS[1]])) {
      const k = 'sw_' + (DASH_LIGHT[mS[1]] || DASH_SET[mS[1]]);
      CK.sw[k] = mS[2] === 'On' ? 1 : 0;
      if (DASH_LIGHT[mS[1]]) CK.handSw[k] = true;                                  // the hand's now (lightsRule)
      CK.glow(0);
      return true;
    }
    if (DASH_LIGHT[id]) { const k = DASH_LIGHT[id]; CK.sw['sw_' + k] = +CK.sw['sw_' + k] > 0.5 ? 0 : 1; CK.handSw['sw_' + k] = true; did = true; }   // the hand's now (lightsRule)
    else if (DASH_DIM[id]) { const k = 'sw_' + DASH_DIM[id], v = +CK.sw[k] || 0; CK.sw[k] = v >= 1 ? 0 : Math.min(1, v + 0.25); CK.handSw[k] = true; did = true; }
    else if (id === 'master') { CK.sw.sw_master = +CK.sw.sw_master > 0.5 ? 0 : 1; did = true; }
    // G2480 (HAND-CONTROLS): the alternator and the avionics master - the bus reads both every frame (CK.frame)
    else if (id === 'alt') { CK.sw.sw_alt = +CK.sw.sw_alt > 0.5 ? 0 : 1; did = true; }
    else if (id === 'avionics') { CK.sw.sw_avionics = +CK.sw.sw_avionics > 0.5 ? 0 : 1; did = true; }
    else if (id === 'keyNext' || id === 'keyPrev') {
      let i = clamp(Math.round(+CK.sw.key || 0), 0, 4);
      if (CK.energy && CK.energy.kind === 'battery') i = i > 0 ? 0 : 3;
      else i = id === 'keyPrev' ? Math.max(0, i - 1) : Math.min(4, i + 1);
      CK.setKey(KEY_STEPS[i]); did = true;
    }
    else if (id === 'park') { CK.setPark(!CK.park, 'key'); did = true; }
    else if (id === 'fuelSel' && !(CK.energy && CK.energy.kind === 'battery')) { const i = clamp(Math.round(+CK.sw.fuel || 0), 0, 3); CK.sw.fuel = (i + 1) % 4; did = true; }   // (WS-494: no valve on a pack)
    if (did) CK.glow(0);
    return did;
  };
  // HOTAS-2: A DIMMER ON AN AXIS - the input's dimInstrAx / dimFloodAx / dimPedalAx, 0 off .. 1 full, continuous while the
  // axis owns it (app.js reads input.liveAx every frame); the hand's (lightsRule), like a key's step
  const DASH_DIM_AX = { dimInstrAx: 'instr', dimFloodAx: 'flood', dimPedalAx: 'pedal' };
  CK.dimAxis = (id, v) => {
    const d = DASH_DIM_AX[id]; if (!d || !(v >= 0)) return false;
    const k = 'sw_' + d, nv = Math.max(0, Math.min(1, v));
    if (Math.abs((+CK.sw[k] || 0) - nv) < 0.004) return false;
    CK.sw[k] = nv; CK.handSw[k] = true;
    return true;
  };
  // GEAR-LEVER: THE SELECTOR BY HAND - the same door the gear key (Digit9) uses: the input's handle (INP.fire('gear')
  // toggles it; under the AP app.js gearKeyUnderAP turns the press into sim.ctl.gear). want: 0 up, 1 down, null the
  // other end. Nothing on a fixed build (no ctl.gear). True when the hand moved it
  CK.gearSet = want => {
    const sm = CK.sim; if (!sm || !sm.ctl || !('gear' in sm.ctl)) return false;
    const now = sm.ctl.gear === 0 ? 0 : 1, to = want == null ? 1 - now : want;
    if (to === now) return false;
    const W8 = typeof window !== 'undefined' ? window : {}, I8 = W8.FLYDIY_INPUT;
    if (I8 && I8.fire) I8.fire('gear'); else sm.ctl.gear = to;
    return true;
  };
  // GEAR-LEVER: THE GEAR'S LAMPS (the user's ruling: greens together, red with the horn, dark up; an amphibian's blue up),
  // read off the solver's out.gear on the bus (the master on, the bus alive - a dead bus, dark lamps): GREEN down and
  // locked, BLUE (an amphibian) up and stowed, RED in transit or with the warning (30_solver gearWarnOf: the horn's law)
  CK.gearLamp = key => {
    const sm = CK.sim, o = sm && sm.out;
    if (!o || typeof o.gear !== 'number') return 0;
    if (CK.bus && !(CK.busOk !== false && CK.pw('sw_' + key))) return 0;
    const pos = o.gear;
    if (key === 'gearG') return pos > 0.98 ? 1 : 0;
    if (key === 'gearB') return o.gearAmph > 0 && pos < 0.02 ? 1 : 0;   // (an amphibian's only)
    if (key === 'gearR') return (pos >= 0.02 && pos <= 0.98) || (typeof gearWarnOf === 'function' && gearWarnOf(o, sm.ctl)) ? 1 : 0;
    return 0;
  };
  CK.setKey = pos => {
    const i = KEY_STEPS.indexOf(pos); if (i < 0) return;
    CK.key = pos; CK.sw.key = i;
    const sim = CK.sim; if (!sim || !sim.setEngine) return;
    const n = sim.eng ? sim.eng.length : 1;
    // G442.1: a motor runs the moment its power key is ON - the inverter
    // enables, nothing cranks (the solver's `swing` is the same fact)
    const pack = CK.energy && CK.energy.kind === 'battery';
    for (let e = 0; e < n; e++) {
      if (pos === 'off') sim.setEngine(e, { key: 'off' });
      else if (pack) sim.setEngine(e, { key: 'both', swing: true });
      else if (pos === 'start') {
        sim.setEngine(e, { key: 'both', start: true });
        if (e === 0) { const why = CK.startRefused(); if (why) { CK.startWhy = why; CK.startWhyT = 5; } }
      }
      else sim.setEngine(e, { key: pos });
    }
  };
  CK.swing = () => {                            // a hand on the prop
    const sim = CK.sim; if (!sim || !sim.setEngine) return;
    const n = sim.eng ? sim.eng.length : 1;
    for (let e = 0; e < n; e++) sim.setEngine(e, { swing: true });
  };
  return CK;
}
const API = { make, interp, LAG, REST, KEY_STEPS };
if (typeof window !== 'undefined') window.FLYDIY_COCKPIT = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})();
