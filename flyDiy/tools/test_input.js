#!/usr/bin/env node
// GATE INPUT (G200) — manual controls: the model, and the handoff.
//
// WHAT A NODE GATE CAN SAY ABOUT A STICK. Not whether it feels right — that
// is the user's hand on the real thing. What it CAN hold is everything that
// is a pure function of key state and gamepad readings, which is the whole
// of src/viewer/input.js: the action table's shape, the keyboard's rate
// shaping and centring, the lever that latches, trim as a bias, the flap
// notches, the gamepad mapping (deadzone, expo, the throttle that idles at
// +1), the listen inference, the profile round trip, and the seed that
// keeps the surfaces from jumping at the handoff.
//
// AND THE ONE THING THAT ACTUALLY FLEW WRONG. HANDOVER's W14 note: the first
// AP re-engage after manual flight nosed over, because the integrators held
// pre-handoff state. reEngage() re-latches them now; this gate FLIES it — a
// held bank under hand control, then the AP takes it back, on both pilots,
// and through the keyboard path so the sign convention (ArrowRight rolls
// RIGHT, ArrowDown is nose UP) is proven end to end rather than read.
const fs = require('fs');
const path = require('path');
const R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

const src = R('src/viewer/input.js');
const build = R('tools/build.js');
const app = R('src/viewer/app.js');
const join = R('tools/_cage_join.js');
const editor = R('src/viewer/editor.js');

// ---- load with NO window, NO navigator, NO storage -------------------------
const mod = { exports: {} };
new Function('module', 'window', src)(mod, undefined);
const API = mod.exports;
const A = API.ACTIONS || [];
const byId = {};
for (const a of A) byId[a.id] = a;

const checks = {};
const ck = (label, cond) => { checks[label] = !!cond; };
const near = (a, b, e) => Math.abs(a - b) <= (e == null ? 1e-6 : e);

// ---- the table --------------------------------------------------------------
ck('module loads with no window', !!API && typeof API.make === 'function');
ck('action ids are unique', new Set(A.map(a => a.id)).size === A.length && A.length > 10);
ck('every action is axis, button or step',
   A.every(a => a.kind === 'axis' || a.kind === 'button' || a.kind === 'step'));
ck('every axis declares its range and shape',
   A.filter(a => a.kind === 'axis').every(a => isFinite(a.lo) && isFinite(a.hi) && a.hi > a.lo &&
     ['centre', 'latch', 'pass'].indexOf(a.shape) >= 0));
ck('every action names the sim.ctl field it drives, or null (an event)',
   A.every(a => a.ctl === null || typeof a.ctl === 'string'));
ck('the solver\'s sign convention is carried by the yaw scale (dr>0 is nose LEFT)',
   byId.yaw && byId.yaw.scale === -1 && byId.pitch.scale === 1 && byId.roll.scale === 1);
{
  // (CARS, the user 23 Dec: the car's actions are a LAYER of their own - read only while driving, the plane's only while flying -
  //  so the codes are unique within each layer; the car's defaults are the drive's own arrows / A / C)
  const codes = [], carCodes = [];
  for (const a of A) if (a.keys) for (const k in a.keys) (a.car ? carCodes : codes).push(a.keys[k]);
  ck('default key codes are unique (within the plane\'s layer, and within the car\'s)', new Set(codes).size === codes.length && new Set(carCodes).size === carCodes.length && carCodes.length >= 5);
  codes.push(...carCodes);   // (the rest of the checks: both layers)
  ck('no default key is Space, Enter or Escape (they belong to the buttons and flyouts)',
     !codes.some(c => c === 'Space' || c === 'Enter' || c === 'Escape'));
  ck('defaults bind by KeyboardEvent.code (layout-independent), not by .key',
     codes.every(c => /^(Key[A-Z]|Digit\d|Numpad\w+|Arrow\w+|Page\w+|Home|End|Period|Comma|Semicolon|Quote|Slash|F\d+)$/.test(c)));   // (G2480: ; ' the toe brakes - the brackets are the radio's station keys; G3800: / the tailwheel lock)
}
ck('the pref key', API.PREF === 'flydiy.input');
ck('head axes exist for the tracker that is not wired yet (six, pass-through)',
   ['headYaw', 'headPitch', 'headRoll', 'headX', 'headY', 'headZ'].every(k => byId[k] && byId[k].shape === 'pass'));

// Controls precision regressions: slow travel, arbitration, repeat timing and preset.
{
  const box = { id: 'Precision HOTAS', axes: [0, 0, 0], buttons: [] };
  const dv = API.deviceKeys([box])[0];
  const make = () => { const I = API.make({});
    I.setBinding('pitch', { dev: dv, type: 'axis', index: 0, dead: 0, expo: 0.6 });
    I.setBinding('trimPitch', { dev: dv, type: 'axis', index: 1, dead: 0 });
    I.seed({}); return I; };
  for (const hz of [30, 60, 120]) {
    box.axes = [0, 0, 0]; const I = make(); I.update(1/hz, [box]);
    for (let i = 1; i <= hz; i++) { box.axes[0] = 0.2*i/hz; box.axes[1] = 0.1*i/hz; I.update(1/hz, [box]); }
    ck('slow stick takes over despite expo at '+hz+' Hz', I.flown() && near(I.axis('pitch'), 0.0848));
    ck('slow trim tracks continuously at '+hz+' Hz', near(I.trim(), 0.05));
    I.seed({ de: 0.1 }, { air: true, takeover: true }); I.update(1/hz, [box]);
    ck('takeover seed keeps held stick at '+hz+' Hz', near(I.axis('pitch'), 0.0848));
  }
  {
    const J=API.make({}); box.axes=[0,0,0];
    J.setBinding('pitch',{dev:dv,type:'axis',index:0,dead:0});
    J.setBinding('throttle',{dev:dv,type:'axis',index:2,dead:0});
    J.update(1/60,[box]); box.axes[0]=0.2; J.update(1/60,[box]);
    J.seed({de:0.1,thr:0.8},{air:true,takeover:true});
    ck('pitch takeover keeps initiating stick and seeds stale throttle from AP',near(J.rawVal ? J.rawVal('pitch') : J.axis('pitch'),0.2) && near(J.axis('throttle'),0.8));   // (HOTAS-3: the hand's travel, before the pitch curve)
  }
  box.axes = [0, 0, 0]; const I = make(); I.update(1/60, [box]);
  for (let i=0;i<120;i++) { box.axes[0] = i%2 ? 0.005 : -0.005; I.update(1/60,[box]); }
  ck('bounded noise does not accumulate takeover', !I.flown() && I.axis('pitch') === 0);
  box.axes[1] = 0.4; I.update(1/60,[box]); I.fire('trimDown'); I.update(1/60,[box]);
  for(let i=0;i<30;i++) I.update(1/60,[box]);
  ck('trim key keeps ownership over stationary wheel', near(I.trim(),0.198));
  box.axes[1] = 0.43; I.update(1/60,[box]); box.axes[1] = 0.431; I.update(1/60,[box]);
  ck('wheel resumes and tracks sub-threshold motion',near(I.trim(),0.2155));
  I.update(1/60,[]); box.axes[1] = -0.6; I.update(1/60,[box]);
  ck('reconnected wheel does not jump trim',near(I.trim(),0.2155));
  I.setTrim(0.12); I.update(1/60,[box]);
  ck('cockpit trim keeps ownership',near(I.trim(),0.12));
  const held = [];
  for(const hz of [30,60,120]) { const J=API.make({}); J.press('Numpad1',true); J.update(1/hz,[]);
    ck('fine trim tap at '+hz+' Hz',near(J.trim(),0.002));
    for(let i=0;i<2*hz;i++) J.update(1/hz,[]); held.push(J.trim());
    J.press('Numpad1',false); J.update(1/hz,[]); const stopped=J.trim();
    for(let i=0;i<hz;i++) J.update(1/hz,[]);
    ck('trim repeat stops on release at '+hz+' Hz',near(J.trim(),stopped));
  }
  ck('accelerated trim repeat is frame-rate independent',held.every(v=>near(v,held[0])) && held[0]>0.10);
  I.setBinding('roll',{dev:dv,type:'axis',index:2,dead:0.07,invert:true,gain:0.5});
  const before=I.bound('roll').find(b=>b.type==='axis'); ck('preset applies both bound axes',I.hotasPreset()===2);
  const pb=I.bound('pitch').find(b=>b.type==='axis'), rb=I.bound('roll').find(b=>b.type==='axis');
  // HOTAS-3: the preset is the pitch and roll CURVES (0.6 / 0.4), the bindings at full authority with no expo of their own
  ck('preset preserves calibration and restores full authority (HOTAS-3: the curves 0.6 / 0.4, no binding expo)',I.curve('pitch').expo===0.6 && I.curve('roll').expo===0.4 && !pb.expo && !rb.expo && rb.gain===1 && rb.dead===before.dead && rb.invert===before.invert && rb.index===before.index && near(Math.abs(API.mapBinding(rb,1,byId.roll)),1));
  const J=API.make({}); J.importJSON(I.exportJSON());
  ck('preset survives profile roundtrip',J.curve('pitch').expo===0.6 && J.curve('roll').expo===0.4);
}

// Execute the viewer's actual linkage selection with the real visual filter.
{
  const codec = R('src/core/50_model_codec.js');
  const start = codec.indexOf('function makeLinkage('), brace = codec.indexOf('{', start), sideAt = codec.indexOf('function engSideLevers(');
  let end = brace + 1, depth = 1;
  for (; depth && end < codec.length; end++) { if (codec[end] === '{') depth++; if (codec[end] === '}') depth--; }
  const makeLink = new Function(codec.slice(sideAt,start)+codec.slice(start,end)+'; return makeLinkage;')();
  const line = app.match(/const link = (catchUp[^;]+);/)[1];
  const draw = new Function('manual','catchUp','model','sim','frameDt','return '+line);
  const model = {link:makeLink(0.15)}, sim = {ctl:{de:0.4,da:-0.3,dr:0.2,thr:0.7}};
  const shown = draw(true,false,model,sim,()=>1/60);
  ck('manual visual controls match actual command in one frame',shown.de===0.4 && shown.da===-0.3 && shown.dr===0.2 && shown.thr===0.7);
  sim.ctl.de=0.1; const auto=draw(false,false,model,sim,()=>1/60);
  ck('automatic presentation retains smoothing',auto.de>0.1 && auto.de<0.4);
  model._lastLink=auto;
  ck('catch-up drawing reuses existing linkage',draw(true,true,model,sim,()=>1/60)===auto);
}

// Open the actual controls panel and click its preset with a small DOM fixture.
{
  const nodes = [];
  const element = () => { const e = { children:[], dataset:{}, style:{}, classList:{add(){},toggle(){}},
    appendChild(c){this.children.push(c);return c;}, removeChild(c){this.children.splice(this.children.indexOf(c),1);},
    get firstChild(){return this.children[0];} }; nodes.push(e); return e; };
  const host=element(); host.id='ctlPanel';
  const document={createElement:element,getElementById:id=>nodes.find(e=>e.id===id)};
  const window={addEventListener(){}};
  new Function('window','document','requestAnimationFrame','cancelAnimationFrame',R('src/viewer/input_panel.js'))(window,document,()=>1,()=>{});
  const I=API.make({}); I.setTrim(0.002);
  I.setBinding('pitch',{dev:'test#0',type:'axis',index:0});
  window.INPUT_PANEL.open(I);
  ck('fine trim is visible in the controls panel',nodes.some(e=>e.textContent && e.textContent.includes('elevator +0.002')));
  const preset=nodes.find(e=>e.textContent==='HOTAS precise'); preset.onclick();
  ck('HOTAS panel button updates the bound profile (HOTAS-3: the pitch curve)',I.curve('pitch').expo===0.6);
  window.INPUT_PANEL.close();
}

// HOTAS-1 (the user 2 Dec, a Warthog: "clicking a control to bind it jumps the sheet back to the top"; "grouping:
// collapsible groups ... keep the open/closed state"): the real panel on a small DOM that parents, matches the panel's
// own selectors, focuses, and - as a browser does - loses its scroll when its body is emptied
{
  const all = [];
  let active = null;
  const parse = sel => { const m = sel.trim().match(/^([a-z0-9]*)((?:\.[\w-]+)*)((?:\[[\w-]+="[^"]*"\])*)$/i);
    return m ? { tag: m[1], cls: (m[2].match(/\.[\w-]+/g) || []).map(x => x.slice(1)),
                 at: (m[3].match(/\[[\w-]+="[^"]*"\]/g) || []).map(x => { const q = x.match(/\[([\w-]+)="([^"]*)"\]/); return [q[1], q[2]]; }) } : null; };
  const one = (e, p) => !!p && (!p.tag || (e.tagName || '').toLowerCase() === p.tag.toLowerCase()) &&
    p.cls.every(c => (' ' + (e.className || '') + ' ').indexOf(' ' + c + ' ') >= 0) &&
    p.at.every(([k, v]) => k.indexOf('data-') === 0 ? e.dataset[k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] === v : e[k] === v);
  const desc = e => { const out = []; const walk = x => { for (const c of x.children) { out.push(c); walk(c); } }; walk(e); return out; };
  const matches = (e, sel, root) => sel.split(',').some(alt => {
    const parts = alt.trim().split(/\s+/).map(parse); if (!one(e, parts[parts.length - 1])) return false;
    let x = e.parentNode, k = parts.length - 2;
    while (k >= 0 && x && x !== root) { if (one(x, parts[k])) k--; x = x.parentNode; }
    return k < 0; });
  const element = tag => { const e = { tagName: (tag || 'div').toUpperCase(), children: [], dataset: {}, style: { setProperty() {} }, className: '', scrollTop: 0, parentNode: null,
    classList: { add(c) { e.className += ' ' + c; }, toggle() {}, remove() {} }, setAttribute(k, v) { e['_' + k] = v; },
    appendChild(c) { c.parentNode = this; this.children.push(c); return c; },
    removeChild(c) { this.children.splice(this.children.indexOf(c), 1); c.parentNode = null; if (!this.children.length) this.scrollTop = 0; },
    get firstChild() { return this.children[0]; },
    contains(c) { for (let x = c; x; x = x.parentNode) if (x === this) return true; return false; },
    querySelectorAll(sel) { return desc(this).filter(d => matches(d, sel, this)); },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
    closest(sel) { for (let x = this; x; x = x.parentNode) if (matches(x, sel, null)) return x; return null; },
    focus() { active = this; } }; all.push(e); return e; };
  const host = element(); host.id = 'ctlPanel';
  const store = {};
  const document = { createElement: element, getElementById: id => all.find(e => e.id === id), get activeElement() { return active; } };
  const window = { addEventListener() {}, localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } } };
  new Function('window','document','requestAnimationFrame','cancelAnimationFrame',R('src/viewer/input_panel.js'))(window,document,()=>1,()=>{});
  const I = API.make({});
  window.INPUT_PANEL.open(I);
  const body = all.find(e => e.id === 'ctlBody');
  const rowsOf = () => body.querySelectorAll('.ctlRow').map(r => r.dataset.a);
  ck('HOTAS-1: the flying controls are open by default, the other groups folded (their headers shown)',
     rowsOf().includes('pitch') && !rowsOf().includes('throttle') && body.querySelectorAll('h3.grp').length >= 6);
  const hdr = g => body.querySelector('h3[data-g="' + g + '"] button');
  const click = x => { if (x && typeof x.onclick === 'function') x.onclick(); };
  click(hdr('engine'));
  ck('HOTAS-1: a folded group opens on its header (the throttle listed)', rowsOf().includes('throttle'));
  ck('HOTAS-1: ...and its open / closed state is kept (flydiy.ctlGroups)', JSON.parse(store['flydiy.ctlGroups'] || '{}').engine === true);
  window.INPUT_PANEL.close();
  const J = API.make({}); window.INPUT_PANEL.open(J);
  ck('HOTAS-1: ...across a close and a re-open', rowsOf().includes('throttle'));
  // the scroll and the focus across a bind: scrolled down, the throttle row's key chip pressed (a listen: the rows redrawn)
  body.scrollTop = 420;
  const tr = body.querySelector('.ctlRow[data-a="throttle"]'), btn = tr && tr.querySelectorAll('button')[0];
  if (btn) { btn.focus(); click(btn); }
  ck('HOTAS-1: pressing a chip to bind keeps the sheet where it was (scroll 420)', body.scrollTop === 420);
  const nowRow = active && active.closest && active.closest('.ctlRow');
  ck('HOTAS-1: ...and the focus on the same row', !!nowRow && nowRow.dataset.a === 'throttle' && nowRow !== tr);
  J.cancelListen();
  // every action the model has is in one of the panel's groups (open them all: none is lost to the regrouping)
  for (const h of body.querySelectorAll('h3.grp')) if (!(h.className.indexOf('open') >= 0)) click(h.children[0]);
  const listed = new Set(rowsOf());
  // (CARS: the car's actions on the Cars tab - the plane's tab lists none of them, the Cars tab none of the plane's)
  const nav = document.getElementById('ctlTabs'), carTab = nav && nav.children.find(c => c.dataset && c.dataset.tab === 'car'), planeTab = nav && nav.children.find(c => c.dataset && c.dataset.tab === 'plane');
  const planeOnly = J.ACTIONS.every(a => !a.car || !listed.has(a.id));
  click(carTab);
  for (const h of body.querySelectorAll('h3.grp')) if (!(h.className.indexOf('open') >= 0)) click(h.children[0]);
  const carRows = rowsOf(), carOnly = carRows.length > 0 && carRows.every(id => J.ACTIONS.find(a => a.id === id).car);
  for (const id of carRows) listed.add(id);
  click(planeTab);
  const lost = J.ACTIONS.filter(a => !a.lab && !listed.has(a.id)).map(a => a.id);
  ck('HOTAS-1: every action is listed in a group' + (lost.length ? ' (lost: ' + lost.join(' ') + ')' : ''), lost.length === 0);
  ck('CARS: the controls panel\'s tabs - Planes lists the plane\'s actions only, Cars the car\'s only (' + carRows.length + ' rows)', !!carTab && !!planeTab && planeOnly && carOnly && carRows.length >= 6);
  // HOTAS-3: the curve chip on an axis row, its editor (the graph, the controls), reset to default
  const pr = body.querySelector('.ctlRow[data-a="pitch"]'), cc = pr && pr.querySelector('button.curveChip');
  ck('HOTAS-3: an axis row carries its curve chip (pitch: smooth 0.50)', !!cc && /smooth 0\.50/.test(cc.textContent));
  click(cc);
  const ed = body.querySelector('.ctlRow[data-a="pitch"] .tune.curve');
  ck('HOTAS-3: ...the chip opens the curve editor (a graph, deadzone / expo / saturation, invert, reset)',
     !!ed && !!ed.querySelector('canvas.curveG') && ed.querySelectorAll('input').length === 4 && ed.querySelectorAll('button').length === 1);
  J.setCurve('pitch', { expo: 0.9 }); click(ed && ed.querySelector('button'));
  ck('HOTAS-3: ...its reset puts the default back (0.5)', J.curve('pitch').expo === 0.5);
  ck('HOTAS-3: the stick-feel slider is gone from the panel', !body.querySelectorAll('input').some(i => i.type === 'range' && i.parentNode && /stick feel/.test(JSON.stringify(i.parentNode.children.map(c => c.textContent || '')))));
  window.INPUT_PANEL.close();
}

// HOTAS-2 (the user 2 Dec, a Thrustmaster Warthog): maintained switches, the 3-position flap switch, the dimmers on an
// axis, the head's look and the cabin's lean on buttons
{
  const mk = () => { const X = API.make({}); X.aircraft({ flaps: { to: 0.5, ldg: 1, rate: 0.5 }, nEngines: 1 }); return X; };
  const runN = (X, n, sn) => { for (let i = 0; i < n; i++) X.update(1 / 60, sn); };
  const I = mk();
  const LV = id => (typeof I.liveAx === 'function' ? I.liveAx(id) : undefined), VL = id => (typeof I.val === 'function' ? I.val(id) : undefined);
  I.aircraft({ flaps: { to: 0.25, ldg: 1, rate: 0.5 }, nEngines: 1 });
  const pad = { id: 'Warthog Throttle (Vendor: 044f Product: 0404)', axes: [0, 0, 0, 0], buttons: Array.from({ length: 32 }, () => ({ pressed: false })) };
  const snap = () => [pad];
  runN(I, 2, snap());
  const dk = API.deviceKeys(snap())[0];
  const fired = [];
  const step = n => { for (let i = 0; i < n; i++) { const e = I.update(1 / 60, snap()); fired.push(...e.fired); } };
  // a maintained switch on the landing light
  I.setBinding('lightLand', { dev: dk, type: 'button', index: 5, sw: 1 });
  ck('HOTAS-2: a button binding on a step keeps its switch flag', I.bound('lightLand').some(b => b.dev === dk && b.sw === 1));
  ck('HOTAS-2: ...never on an axis action (a switch is a step\'s)', (() => { I.setBinding('pitch', { dev: dk, type: 'button', index: 9, sw: 1 }); const b = I.bound('pitch').find(x => x.dev === dk); I.unbind('pitch', dk); return !b || !b.sw; })());
  step(2); fired.length = 0;
  pad.buttons[5].pressed = true; step(120);
  ck('HOTAS-2: a switch turned ON fires the light\'s ON once, and nothing while it is held 2 s (no repeat)',
     fired.filter(x => x === 'lightLandOn').length === 1 && !fired.includes('lightLand') && !fired.includes('lightLandOff'));
  fired.length = 0; pad.buttons[5].pressed = false; step(5);
  ck('HOTAS-2: ...turned OFF fires the light\'s OFF once', fired.length === 1 && fired[0] === 'lightLandOff');
  // a toggle already ON when the stick is first seen fires nothing
  const J = mk(); const pad2 = { id: pad.id, axes: [0, 0, 0, 0], buttons: Array.from({ length: 32 }, (_, i) => ({ pressed: i === 5 })) };
  runN(J, 1, [pad2]); J.setBinding('lightLand', { dev: API.deviceKeys([pad2])[0], type: 'button', index: 5, sw: 1 });
  const f2 = []; for (let i = 0; i < 30; i++) f2.push(...J.update(1 / 60, [pad2]).fired);
  ck('HOTAS-2: a switch already ON at first sight fires nothing (it is only recorded)', f2.length === 0);
  // a push button for ON and another for OFF (no switch flag): one step per press
  I.setBinding('lightNavOn', { dev: dk, type: 'button', index: 6 });
  fired.length = 0; pad.buttons[6].pressed = true; step(3); pad.buttons[6].pressed = false; step(3);
  ck('HOTAS-2: a push button on a set step (nav lights ON) fires once per press', fired.filter(x => x === 'lightNavOn').length === 1);
  // the 3-position flap switch: UP and DN held, MID neither
  I.setBinding('flapSetUp', { dev: dk, type: 'button', index: 7, sw: 1 });
  I.setBinding('flapSetDown', { dev: dk, type: 'button', index: 8, sw: 1 });
  step(2);
  pad.buttons[8].pressed = true; step(3);
  ck('HOTAS-2: the flap switch DN held -> the last notch (full)', I.state().flapI === 2);
  pad.buttons[8].pressed = false; step(3);
  ck('HOTAS-2: ...neither held -> MID, the take-off notch (0.25)', I.state().flapI === 1 && near(I.state().notches[1], 0.25, 1e-9));
  pad.buttons[7].pressed = true; step(3);
  ck('HOTAS-2: ...UP held -> up (notch 0)', I.state().flapI === 0);
  pad.buttons[7].pressed = false; step(3);
  ck('HOTAS-2: ...and released -> MID again', I.state().flapI === 1);
  const K = mk(); K.aircraft({ flaps: { to: 0, ldg: 0.6, rate: 0.5 }, nEngines: 1 }); K.fire('flapSetMid'); runN(K, 2);
  ck('HOTAS-2: MID on an aeroplane with no take-off notch is its first stage', K.state().flapI === 1 && near(K.state().notches[1], 0.6, 1e-9));
  // a dimmer on an axis: none until the axis owns it, then its value, continuous
  ck('HOTAS-2: an unbound dimmer axis says nothing (the cockpit keeps its own)', LV('dimInstrAx') === null);
  I.setBinding('dimInstrAx', { dev: dk, type: 'axis', index: 3, lo: -1, hi: 1, dead: 0 });
  step(3);
  ck('HOTAS-2: a bound dimmer axis follows the knob where it stands (an absolute knob: centred -> half)', near(LV('dimInstrAx'), 0.5, 1e-6));
  pad.axes[3] = 0.5; step(3);
  ck('HOTAS-2: ...and continuously as it turns (axis +0.5 -> 0.75 of the span)', near(LV('dimInstrAx'), 0.75, 1e-6));
  // the head's look and the cabin's lean on buttons: held, the value ramps to 1; released, back to 0
  I.setBinding('headLookL', { dev: dk, type: 'button', index: 10 });
  I.setBinding('cabFwd', { dev: dk, type: 'button', index: 11 });
  pad.buttons[10].pressed = true; pad.buttons[11].pressed = true; step(30);
  ck('HOTAS-2: a held button looks left and leans forward (val 1)', near(VL('headLookL'), 1, 1e-9) && near(VL('cabFwd'), 1, 1e-9));
  pad.buttons[10].pressed = false; pad.buttons[11].pressed = false; step(30);
  ck('HOTAS-2: ...released, both back to 0', VL('headLookL') === 0 && VL('cabFwd') === 0);
  ck('HOTAS-2: the new actions carry no default keys (the keyboard keeps its own for the same jobs)',
     ['lightLandOn', 'lightLandOff', 'masterOn', 'flapSetUp', 'flapSetMid', 'flapSetDown', 'dimInstrAx', 'headLookL', 'cabFwd', 'cabDown']
       .every(id => { const a = I.ACTIONS.find(x => x.id === id); return a && !a.keys && (I.bound(id) || []).every(b => b.dev !== 'keyboard'); }));
  // HOTAS-3: THE SWITCHES' ONE SYNC (A0 2 Dec: "a real sim syncs to the physical position") - at a flight's start or a
  // takeover every switch binding fires its end as the switch stands: the nav light switch ON, the flap switch at DN
  {
    const Y = mk(), pd = { id: pad.id, axes: [0, 0, 0, 0], buttons: Array.from({ length: 32 }, () => ({ pressed: false })) }, sy = () => [pd], yk = API.deviceKeys([pd])[0];
    runN(Y, 2, sy());
    Y.setBinding('lightNav', { dev: yk, type: 'button', index: 4, sw: 1 });
    Y.setBinding('flapSetUp', { dev: yk, type: 'button', index: 7, sw: 1 });
    Y.setBinding('flapSetDown', { dev: yk, type: 'button', index: 8, sw: 1 });
    pd.buttons[4].pressed = true; pd.buttons[8].pressed = true;
    const g0 = []; for (let i = 0; i < 5; i++) g0.push(...Y.update(1 / 60, sy()).fired);
    ck('HOTAS-3: a switch already ON when first seen fires nothing by itself (the sync does it)', g0.length === 0 && Y.state().flapI === 0);
    Y.syncSwitchesLater();
    ck('HOTAS-3: the sync waits for the flight (nothing until its due call)', Y.update(1 / 60, sy()).fired.length === 0);
    ck('HOTAS-3: ...at its due call it fires each switch where it stands', Y.syncSwitchesDue({ ground: true }) === 3);
    const g1 = Y.update(1 / 60, sy()).fired;
    ck('HOTAS-3: ...the nav switch ON -> nav lights ON; the flap switch at DN -> DOWN (OFF ends first: MID, then DOWN)',
       g1.includes('lightNavOn') && g1.indexOf('flapSetMid') < g1.indexOf('flapSetDown') && Y.state().flapI === Y.state().notches.length - 1);
    ck('HOTAS-3: ...once (a second due call does nothing)', Y.syncSwitchesDue({ ground: true }) === 0);
    const Z = mk(); runN(Z, 2, sy());
    Z.setBinding('lightNav', { dev: yk, type: 'button', index: 4, sw: 1 });
    Z.setBinding('flapSetDown', { dev: yk, type: 'button', index: 8, sw: 1 });
    runN(Z, 2, sy()); Z.syncSwitchesLater(); Z.syncSwitchesDue({ ground: false });
    const g2 = Z.update(1 / 60, sy()).fired;
    ck('HOTAS-3: ...in the air or rolling out the flaps are not moved by the sync; the lights are', g2.includes('lightNavOn') && !g2.some(x => /^flapSet/.test(x)) && Z.state().flapI === 0);
  }
  const R = API.make({}); R.importJSON(I.exportJSON());
  ck('HOTAS-2: the switch flag survives the profile round trip', R.bound('lightLand').some(b => b.sw === 1) && R.bound('flapSetDown').some(b => b.sw === 1));
  // A0-SKIS (22 Dec, WS-247's third report - the user: "the keyboard/HOTAS bindings nor the inside control to work"). In the
  // page (the 1060) the key, the cockpit's box and a bound button all moved the Carbon Cub's skis; what failed was (a) a press
  // under the autopilot after the pilot had moved the skis itself (it taxis on its wheels, lowers them at the hold): the
  // stale hand flipped to what the skis were already doing - nothing happened; (b) a Warthog's two-position toggle bound to
  // the selector fired only on its ON flip, out of step every other time
  {
    const S = mk(); let sel = 0; S.skiFrom(() => sel);
    S.fire('ski'); runN(S, 2);
    ck('A0-SKIS: the wheel-skis key, the skis up -> DOWN (1)', S.ski() === 1);
    sel = 1; S.fire('ski'); runN(S, 2);
    ck('A0-SKIS: ...pressed again, the skis down -> UP (0)', S.ski() === 0);
    sel = 0; S.fire('ski'); runN(S, 2); sel = 0;   // the hand now says DOWN (1); the autopilot takes them UP itself
    S.fire('ski'); runN(S, 2);
    ck('A0-SKIS: a press flips from where the aeroplane has them, not the stale hand (the AP took them UP: one press = DOWN)', S.ski() === 1);
    const T = mk(); T.skiFrom(() => 0); runN(T, 2); T.press('Digit0', true); T.press('Digit0', false); runN(T, 2);
    ck('A0-SKIS: a tap of 0 shorter than a frame (down and up between two updates: 15-20 fps, a hitch) still moves the skis, once', T.ski() === 1);
    const fT = []; T.press('Digit0', true); for (let i = 0; i < 3; i++) fT.push(...T.update(1 / 60).fired); T.press('Digit0', false); for (let i = 0; i < 3; i++) fT.push(...T.update(1 / 60).fired);
    ck('A0-SKIS: ...and a key held over frames is still one press (no second fire from the latch)', fT.filter(x => x === 'ski').length === 1);
    const dn = I.ACTIONS.find(a => a.id === 'skiDown'), upA = I.ACTIONS.find(a => a.id === 'skiUp'), sk = I.ACTIONS.find(a => a.id === 'ski');
    ck('A0-SKIS: the HOTAS set steps wheel-skis DOWN / UP exist, no default key, in Gear & brakes; the selector\'s switch ends are them',
       !!dn && !!upA && !dn.keys && !upA.keys && dn.pg === 'gearBrakes' && upA.pg === 'gearBrakes' && !!sk && !!sk.sw && sk.sw.on === 'skiDown' && sk.sw.off === 'skiUp');
    const Y = mk(), pd = { id: pad.id, axes: [0, 0, 0, 0], buttons: Array.from({ length: 32 }, () => ({ pressed: false })) }, sy = () => [pd], yk = API.deviceKeys([pd])[0];
    runN(Y, 2, sy()); Y.skiFrom(() => Y.ski());
    Y.setBinding('ski', { dev: yk, type: 'button', index: 12, sw: 1 });
    Y.setBinding('skiUp', { dev: yk, type: 'button', index: 13 });
    runN(Y, 2, sy());   // (the switch seen OFF first: a switch ON at first sight only records)
    pd.buttons[12].pressed = true; runN(Y, 3, sy());
    ck('A0-SKIS: a maintained switch on the selector turned ON -> DOWN', Y.ski() === 1);
    pd.buttons[12].pressed = false; runN(Y, 3, sy());
    ck('A0-SKIS: ...turned OFF -> UP (in step with the switch, every time)', Y.ski() === 0);
    pd.buttons[12].pressed = true; runN(Y, 3, sy()); pd.buttons[13].pressed = true; runN(Y, 3, sy());
    ck('A0-SKIS: a push button on wheel-skis UP sets them up whatever they were', Y.ski() === 0);
  }
}

// HOTAS-FIX-1 (A0 3 Dec: "differential power on a twin (the DC-3's hand-taxi) can't be reached from a keyboard"): the
// engines' own levers on keys, inert until touched, the first key from the main throttle, given back by a seed
{
  const T = API.make({}); T.aircraft({ flaps: { to: 0.5, ldg: 1, rate: 0.5 }, nEngines: 2 });
  const cw = () => { const c = { eng: [{ thr: -1 }, { thr: -1 }] }; T.write(c); return c; };
  T.press('Home', true); T.update(1 / 60); T.press('Home', false); for (let i = 0; i < 5; i++) T.update(1 / 60);   // the main throttle FULL
  const c0 = cw();
  const ek = ['eng1', 'eng2', 'eng3', 'eng4'].map(id => T.bound(id).find(b => b.dev === 'keyboard'));
  ck('HOTAS-FIX-1: the engine levers have default keys (1 / 2, 3 / 4, numpad 2 / 3, 8 / 9)', ek.every(Boolean) &&
     ek[0].pos === 'Digit2' && ek[0].neg === 'Digit1' && ek[1].pos === 'Digit4' && ek[1].neg === 'Digit3' && ek[2].pos === 'Numpad3' && ek[3].neg === 'Numpad8');
  ck('HOTAS-FIX-1: ...untouched, a twin engines stay on the main throttle (their levers write nothing)', c0.thr === 1 && c0.eng[0].thr === -1 && c0.eng[1].thr === -1);
  T.press('Digit1', true); for (let i = 0; i < 30; i++) T.update(1 / 60); T.press('Digit1', false); T.update(1 / 60);
  const c1 = cw();
  ck('HOTAS-FIX-1: ...key 1 takes engine 1 down FROM the main throttle (full, not idle), engine 2 untouched', c1.eng[0].thr > 0.6 && c1.eng[0].thr < 1 && c1.eng[1].thr === -1, c1.eng[0].thr);
  T.seed({ thr: 1 }, { air: false });
  ck('HOTAS-FIX-1: ...a seed (a reset, a takeover) gives the engines back to the main throttle', cw().eng[0].thr === -1);
  // ENGUNITS E2: the lever is a SHARE of the main throttle - its first step leaves from its own share, whatever the throttle
  T.seed({ thr: 0.6 }, { air: true }); ck('E2: no hand on a lever: engTouched() is false', T.engTouched() === false);
  T.press('Digit3', true); for (let i = 0; i < 12; i++) T.update(1 / 60); T.press('Digit3', false); T.update(1 / 60);
  const c2 = cw(); ck('E2: at 60 % throttle key 3 takes engine 2 down from ALL of it, not from 0.6 of it', c2.eng[1].thr > 0.6 && c2.eng[1].thr < 1 && c2.eng[0].thr === -1, c2.eng[1].thr);
  ck('E2: ...and engTouched() says a hand is on a lever', T.engTouched() === true);
  T.seed({ thr: 0.6, eng: [{ on: 1, thr: 0.5 }, { on: 1, thr: 1 }] }, { air: true });
  T.press('Digit2', true); for (let i = 0; i < 6; i++) T.update(1 / 60); T.press('Digit2', false); T.update(1 / 60);
  const c3 = cw(); ck('E2: a lever the menu left at half steps up from half', c3.eng[0].thr > 0.5 && c3.eng[0].thr < 0.9, c3.eng[0].thr);
  ck('E2: the default keys are no controller (the menu\'s sliders stay live)', ['eng1', 'eng2', 'eng3', 'eng4'].every(id => T.isBound(id) && !T.onDevice(id)));
  T.setAxis('eng1', 0.3); T.update(1 / 60); ck('E2: the menu\'s slider and the key are one lever', near(cw().eng[0].thr, 0.3, 1e-9));
}

// ---- a hostile instance ----------------------------------------------------
let made = null, threw = null;
try { made = API.make({ win: { addEventListener() {} }, nav: {} }); made.update(1 / 60); } catch (e) { threw = e.message; }
ck('make() survives a navigator with no getGamepads and a window with nothing else', threw === null && !!made);

// ---- keyboard shaping ------------------------------------------------------
const fresh = () => { const I = API.make({}); I.aircraft({ flaps: { to: 0.5, ldg: 1, rate: 0.5 }, nEngines: 1 }); return I; };
const run = (I, n, snap) => { for (let i = 0; i < n; i++) I.update(1 / 60, snap); };
const out = I => { const c = { eng: null }; I.write(c); return c; };
{
  const I = fresh();
  I.press('ArrowDown', true); run(I, 60);
  const c1 = out(I);
  ck('ArrowDown held 1 s → full nose-up elevator (de ≥ 0.95)', c1.de >= 0.95);
  I.press('ArrowDown', false); run(I, 30);
  ck('released 0.5 s → centred (|de| < 0.02)', Math.abs(out(I).de) < 0.02);
  I.press('ArrowDown', true); I.press('ArrowUp', true); run(I, 60);
  ck('both pitch keys → 0', Math.abs(out(I).de) < 0.02);
  I.press('ArrowDown', false); I.press('ArrowUp', false);
  I.press('ArrowRight', true); run(I, 12);
  // WS-163: the key's ramp 2.5 -> 1.5 /s (0.2 s in = 0.3 of the travel), read on the action itself - the surface wears the
  // stick feel on top of it (the rows below)
  const mid = I.rawVal('roll');   // (HOTAS-3: the hand's travel - the action's value wears the roll curve)
  ck('a centring axis RAMPS (0.2 s in ≈ 0.3 at 1.5 /s, not a step - WS-163)', mid > 0.2 && mid < 0.4);
  I.press('ArrowRight', false); run(I, 60);
  ck('ArrowRight is roll RIGHT (da>0)', mid > 0);
}
{
  const I = fresh();
  I.press('PageUp', true); run(I, 60); I.press('PageUp', false); run(I, 60);
  const c = out(I);
  ck('PageUp held 1 s → throttle 0.5, and it LATCHES on release', near(c.thr, 0.5, 0.03));
  I.press('Home', true); run(I, 2); I.press('Home', false); run(I, 2);
  ck('Home → full throttle', near(out(I).thr, 1, 1e-9));
  I.press('End', true); run(I, 2); I.press('End', false);
  ck('End → idle', near(out(I).thr, 0, 1e-9));
}
{
  const I = fresh();
  for (let i = 0; i < 5; i++) { I.press('Numpad1', true); run(I, 1); I.press('Numpad1', false); run(I, 1); }
  ck('five trim-up presses → resting de = 0.01', near(out(I).de, 0.01, 1e-9));
  I.press('ArrowDown', true); run(I, 60);
  ck('full pitch plus trim clamps at 1', near(out(I).de, 1, 1e-9));
  I.press('ArrowDown', false); run(I, 60);
  I.press('Numpad7', true); run(I, 120); I.press('Numpad7', false);
  ck('a held trim key REPEATS (2 s held walks past a single step)', out(I).de < 0.01 - 0.05);
  const I2 = fresh();
  for (let i = 0; i < 300; i++) { I2.press('Numpad1', true); run(I2, 1); I2.press('Numpad1', false); run(I2, 1); }
  ck('trim is bounded (±0.5)', near(out(I2).de, 0.5, 1e-9));
}
{
  const I = fresh();
  I.press('KeyB', true); run(I, 30);
  ck('brake ramps to 1 while held (0.5 s at 4/s)', near(out(I).brake, 1, 1e-9));
  I.press('KeyB', false); run(I, 30);
  ck('brake releases to 0', near(out(I).brake, 0, 1e-9));
}
{
  const I = fresh();
  I.press('KeyF', true); run(I, 1);
  ck('flapDown: a held step fires ONCE', I.state().flapI === 1);
  ck('flap SLEWS at the aeroplane\'s own rate, never jumps', out(I).flap < 0.05);
  run(I, 120);
  ck('...and holding it 2 s does not fire again (no repeat on flaps)', I.state().flapI === 1);
  ck('...while the flap travelled to its notch', near(out(I).flap, 0.5, 1e-6));
  I.press('KeyF', false); run(I, 1); I.press('KeyF', true); run(I, 1); I.press('KeyF', false);
  ck('flapDown twice → the second notch (to → ldg)', I.state().flapI === 2 && near(I.state().notches[2], 1, 1e-9));
  run(I, 240);
  ck('...and gets there', near(out(I).flap, 1, 1e-6));
  I.press('KeyG', true); run(I, 1); I.press('KeyG', false);
  ck('flapUp → back one notch', I.state().flapI === 1);
  const I3 = API.make({}); I3.aircraft({ flaps: null, nEngines: 1 });
  I3.press('KeyF', true); run(I3, 60);
  ck('no flaps on the aeroplane → the action is inert', near(out(I3).flap, 0, 1e-9));
}
{
  const I = fresh();
  I.press('KeyA', true); const e1 = I.update(1 / 60); const e2 = I.update(1 / 60);
  ck('apToggle fires on the edge, once', e1.fired.indexOf('apToggle') >= 0 && e2.fired.indexOf('apToggle') < 0);
  I.press('KeyA', false); I.update(1 / 60);
  I.press('KeyC', true); const e3 = I.update(1 / 60);
  ck('viewNext fires', e3.fired.indexOf('viewNext') >= 0);
}
{
  // the listener's guard is the listener's; press() itself is the door the
  // gate uses, and a code that is not bound reports so (no preventDefault)
  const I = fresh();
  ck('press() reports bound vs unbound codes', I.press('ArrowDown', true) === true && I.press('KeyZ', true) === false);
}

// ---- gamepad mapping -----------------------------------------------------------
{
  const act = byId.pitch, lever = byId.throttle;
  const b0 = { lo: -1, hi: 1, dead: 0, expo: 0, invert: false };
  ck('mapBinding: identity on a centred axis', near(API.mapBinding(b0, 0.5, act), 0.5) && near(API.mapBinding(b0, -1, act), -1));
  ck('mapBinding: invert', near(API.mapBinding(Object.assign({}, b0, { invert: true }), 0.5, act), -0.5));
  const bd = Object.assign({}, b0, { dead: 0.1 });
  ck('mapBinding: deadzone is 0 inside and rescaled outside (endpoints kept)',
     API.mapBinding(bd, 0.05, act) === 0 && near(API.mapBinding(bd, 1, act), 1) && near(API.mapBinding(bd, -1, act), -1));
  const be = Object.assign({}, b0, { expo: 0.5 });
  let mono = true, prev = -2;
  for (let x = -1; x <= 1.0001; x += 0.05) { const y = API.mapBinding(be, x, act); if (y < prev - 1e-9) mono = false; prev = y; }
  ck('mapBinding: expo is monotonic and keeps the endpoints',
     mono && near(API.mapBinding(be, 1, act), 1) && near(API.mapBinding(be, -1, act), -1) && Math.abs(API.mapBinding(be, 0.5, act)) < 0.5);
  // G209: SENSITIVITY — full stick = gain of the travel, after the expo,
  // clamped at the travel; a lever ignores it; the profile keeps it
  const bg = Object.assign({}, b0, { gain: 0.5 });
  ck('mapBinding: gain 0.5 halves a centred axis (full stick -> half travel) and keeps the centre',
     near(API.mapBinding(bg, 1, act), 0.5) && near(API.mapBinding(bg, -1, act), -0.5) && near(API.mapBinding(bg, 0, act), 0));
  ck('mapBinding: gain above 1 saturates at full travel, and applies after the expo',
     near(API.mapBinding(Object.assign({}, b0, { gain: 2 }), 1, act), 1) &&
     near(API.mapBinding(Object.assign({}, b0, { gain: 2, expo: 1 }), 0.5, act), 0.25));
  ck('mapBinding: a lever ignores gain',
     near(API.mapBinding({ lo: 1, hi: -1, dead: 0, expo: 0, gain: 0.5 }, -1, lever), 1));
  {
    const n = API.normalise({ bindings: { roll: [{ dev: 'stick#0', type: 'axis', index: 0, gain: 0.4 }],
                                          pitch: [{ dev: 'stick#0', type: 'axis', index: 1 }] } });
    ck('normalise: keeps a gain, fills 1 when absent, clamps garbage',
       n.bindings.roll[0].gain === 0.4 && n.bindings.pitch[0].gain === 1 &&
       API.normalise({ bindings: { roll: [{ dev: 'stick#0', type: 'axis', index: 0, gain: 99 }] } }).bindings.roll[0].gain === 2);
  }
  ck('mapBinding: a throttle that idles at +1 (lo:1, hi:-1) maps +1→0 and -1→1',
     near(API.mapBinding({ lo: 1, hi: -1, dead: 0, expo: 0 }, 1, lever), 0) &&
     near(API.mapBinding({ lo: 1, hi: -1, dead: 0, expo: 0 }, -1, lever), 1) &&
     near(API.mapBinding({ lo: 1, hi: -1, dead: 0, expo: 0 }, 0, lever), 0.5));
  ck('mapBinding: garbage raw is the rest value, never NaN',
     isFinite(API.mapBinding(b0, NaN, act)) && isFinite(API.mapBinding({}, undefined, lever)));
}
{
  // a HOTAS fixture: stick #0 (x,y, twist, throttle slider), throttle #1
  // with a lever that idles at +1 and a hat on axis 9
  const stick = { id: 'T.16000M (Vendor: 044f Product: b10a)', axes: [0, 0, 0, 0], buttons: [{ pressed: false }, { pressed: false }] };
  const thr = { id: 'TWCS Throttle (Vendor: 044f Product: b687)', axes: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0], buttons: [{ pressed: false }] };
  const snap = () => [stick, null, thr];
  const I = API.make({});
  I.aircraft({ flaps: { to: 0.4, ldg: 1, rate: 0.5 }, nEngines: 2 });
  const keys = API.deviceKeys(snap());
  ck('deviceKeys: id + ordinal, nulls kept in place', keys[0].endsWith('#0') && keys[1] === null && keys[2].endsWith('#0'));
  ck('deviceKeys: two identical devices are #0 and #1', (() => { const k = API.deviceKeys([stick, stick]); return k[0].endsWith('#0') && k[1].endsWith('#1'); })());
  // listen for roll on the stick, moved the POSITIVE way
  let got = null;
  I.listen('roll', { want: 'gamepad' }, b => { got = b; });
  run(I, 2, snap()); stick.axes[0] = 0.8; run(I, 1, snap());
  ck('listen: an axis excursion binds it', !!got && got.type === 'axis' && got.index === 0 && got.dev === keys[0] && !got.invert);
  stick.axes[0] = 0;
  // pitch: the user pushes the stick FORWARD (raw -y) when asked for +
  got = null; I.listen('pitch', { want: 'gamepad' }, b => { got = b; });
  run(I, 2, snap()); stick.axes[1] = -0.9; run(I, 1, snap());
  ck('listen: a negative excursion → invert:true', !!got && got.invert === true && got.index === 1);
  stick.axes[1] = 0;
  // the throttle lever idles at +1 and runs to -1
  got = null; I.listen('throttle', { want: 'gamepad' }, b => { got = b; });
  run(I, 2, snap()); thr.axes[2] = -1; run(I, 1, snap());
  ck('listen: a lever at rest +1 pushed to -1 binds lo:1, hi:-1', !!got && got.lo === 1 && got.hi === -1 && got.dev === keys[2]);
  run(I, 5, snap());
  ck('...and reads FULL there', near(out(I).thr, 1, 1e-6));
  thr.axes[2] = 1; run(I, 5, snap());
  ck('...and IDLE at rest', near(out(I).thr, 0, 1e-6));
  // a button for the brakes, a hat for the flaps
  got = null; I.listen('brake', { want: 'gamepad' }, b => { got = b; });
  run(I, 2, snap()); stick.buttons[0].pressed = true; run(I, 1, snap());
  ck('listen: a button press binds a button', !!got && got.type === 'button' && got.index === 0);
  run(I, 30, snap());
  ck('...and the brake ramps while it is held', near(out(I).brake, 1, 1e-9));
  stick.buttons[0].pressed = false; run(I, 40, snap());
  got = null; I.listen('flapDown', { want: 'gamepad' }, b => { got = b; });
  run(I, 2, snap()); thr.axes[9] = 1; run(I, 1, snap());
  ck('listen: a hat parking at +1 on axis 9 binds a hat position', !!got && got.type === 'hat' && got.index === 9 && got.at === 1);
  run(I, 1, snap());
  ck('...and it fired once', I.state().flapI === 1);
  thr.axes[9] = -1 / 7 * 0; thr.axes[9] = 0; run(I, 2, snap());
  // ownership: the stick owns roll; the keyboard takes it while a key is held
  // (the roll binding's deadzone is zeroed first, so the numbers read straight; WS-163: and the stick feel off - this
  // block is ownership, the curve has its own rows below)
  I.setCurve('roll', { expo: 0 });   // (HOTAS-3: the roll curve linear - ownership's numbers read straight)
  I.setBinding('roll', Object.assign({}, I.bound('roll').find(b => b.dev === keys[0]), { dead: 0 }));
  stick.axes[0] = 0.6; run(I, 3, snap());
  ck('a stick axis is read absolutely', near(out(I).da, 0.6, 1e-6));
  I.press('ArrowLeft', true); run(I, 60, snap());
  ck('a held key takes the axis from a still stick', out(I).da < -0.9);
  I.press('ArrowLeft', false); run(I, 60, snap());
  stick.axes[0] = 0.3; run(I, 2, snap());
  ck('...and a stick that moves takes it back', near(out(I).da, 0.3, 1e-6));
  // HOTAS-3 (the user 2 Dec: "stick feel is useless, all controls go through a curve" - "every control comes with a default
  // curve: smooth for controls, linear for lights"): EVERY ACTION'S OWN CURVE, every source through it once
  {
    const F = (e, x) => (1 - e) * x + e * x * x * x;
    const f0 = fresh();
    ck('HOTAS-3: the default curves - pitch / roll smooth 0.5, yaw 0.3 (WS-163\'s shipped), the head look 0.5; the throttle, brakes, trims and dimmers linear',
       f0.curve('pitch').expo === 0.5 && f0.curve('roll').expo === 0.5 && near(f0.curve('yaw').expo, 0.3, 1e-12) && f0.curve('headYaw').expo === 0.5 &&
       ['throttle', 'brake', 'trimPitch', 'dimInstrAx', 'flapLever', 'eng1'].every(id => { const c = f0.curve(id); return !c.dead && !c.expo && c.sat === 1 && !c.inv; }));
    ck('HOTAS-3: the stick feel option is gone', f0.opt('feel') === undefined);
    I.resetCurve('roll');
    stick.axes[0] = 0.3; run(I, 2, snap());
    ck('HOTAS-3: a pad axis goes through its action\'s curve (roll 0.3 -> 0.1635)', near(out(I).da, F(0.5, 0.3), 1e-6) && out(I).da < 0.2);
    stick.axes[0] = 1; run(I, 2, snap());
    ck('HOTAS-3: ...full travel kept (1 -> 1)', near(out(I).da, 1, 1e-6));
    stick.axes[0] = 0;
    I.press('ArrowRight', true); run(I, 12);
    const kv = I.rawVal('roll');
    ck('HOTAS-3: a key goes through the same curve (the hand ' + kv.toFixed(3) + ' -> the surface)', near(out(I).da, F(0.5, kv), 1e-6) && out(I).da < kv);
    I.press('ArrowRight', false); run(I, 60);
    const rb = I.bound('roll').find(b => b.dev === keys[0]);
    I.setBinding('roll', Object.assign({}, rb, { expo: 0.4 }));
    stick.axes[0] = 0.31; run(I, 2, snap()); stick.axes[0] = 0.3; run(I, 2, snap());
    ck('HOTAS-3: a binding handed in with its own expo gives it to the action\'s curve, ONCE (0.4, the binding 0)',
       near(I.curve('roll').expo, 0.4, 1e-12) && !I.bound('roll').find(b => b.dev === keys[0]).expo && near(out(I).da, F(0.4, 0.3), 1e-6));
    I.setCurve('roll', { expo: 0 }); stick.axes[0] = 0.3; run(I, 2, snap());
    ck('HOTAS-3: a linear curve reads straight (expo 0: 0.3 -> 0.3)', near(out(I).da, 0.3, 1e-6));
    I.setCurve('roll', { inv: true }); run(I, 2, snap());
    ck('HOTAS-3: ...the invert flips it (0.3 -> -0.3)', near(out(I).da, -0.3, 1e-6));
    I.setCurve('roll', { inv: false, dead: 0.4 }); run(I, 2, snap());
    ck('HOTAS-3: ...a deadzone swallows the centre (0.3 inside 0.4 -> 0)', out(I).da === 0);
    I.setCurve('roll', { dead: 0, sat: 0.5 }); stick.axes[0] = 1; run(I, 2, snap());
    ck('HOTAS-3: ...a saturation caps the travel (full stick -> 0.5)', near(out(I).da, 0.5, 1e-6));
    ck('HOTAS-3: a curve is clamped (expo 7 -> 1, dead 0.9 -> 0.5, sat 0 -> 0.1)',
       I.setCurve('roll', { expo: 7, dead: 0.9, sat: 0 }) && I.curve('roll').expo === 1 && I.curve('roll').dead === 0.5 && near(I.curve('roll').sat, 0.1, 1e-12));
    I.resetCurve('roll');
    ck('HOTAS-3: reset to default (roll smooth 0.5), and the profile stores nothing for it', I.curve('roll').expo === 0.5 && !(JSON.parse(I.exportJSON()).curves || {}).roll);
    stick.axes[0] = 0; run(I, 2, snap());
    // a lever and a button's ramp: linear by default (to the bit), and through their curve when shaped
    const L = fresh(); L.press('PageUp', true); for (let i = 0; i < 30; i++) L.update(1 / 60); L.press('PageUp', false);
    const thr0 = L.axis('throttle'), raw0 = L.rawVal('throttle');
    ck('HOTAS-3: a lever is linear by default - the value is the hand\'s, to the bit', thr0 === raw0 && thr0 > 0);
    L.setCurve('throttle', { expo: 1 }); L.update(1 / 60);
    ck('HOTAS-3: ...shaped, a lever goes through its curve from its idle end (u -> u^3)', near(L.axis('throttle'), raw0 * raw0 * raw0, 1e-9));
    const B = fresh(); B.setCurve('brake', { sat: 0.5 }); B.press('KeyB', true); for (let i = 0; i < 60; i++) B.update(1 / 60);
    const bk = { eng: null }; B.write(bk);
    ck('HOTAS-3: a button\'s ramp goes through its curve too (the brakes at saturation 0.5: full -> 0.5)', near(bk.brake, 0.5, 1e-9));
    // the migrations: the old stick feel onto pitch / roll / yaw once, the old key ramp
    const P1 = API.make({}); P1.importJSON(JSON.stringify({ v: 1, bindings: {}, rates: { centre: 2.5, release: 6, latch: 0.5 }, opts: { brakeSteer: false } }));
    const P2 = API.make({}); P2.importJSON(JSON.stringify({ v: 1, bindings: {}, rates: { centre: 3, release: 6, latch: 0.5 }, opts: { brakeSteer: false, feel: 0.2 } }));
    const r1 = JSON.parse(P1.exportJSON()), r2 = JSON.parse(P2.exportJSON());
    ck('HOTAS-3: a stored profile at the OLD key ramp (2.5) takes the new 1.5; no curves stored, no feel', r1.rates.centre === 1.5 && !('feel' in r1.opts) && !Object.keys(r1.curves || {}).length);
    ck('HOTAS-3: ...a player\'s own ramp kept (3), the old feel 0.2 now the pitch / roll / yaw curves (0.2 / 0.2 / 0.12), dropped from the options',
       r2.rates.centre === 3 && !('feel' in r2.opts) && r2.curves.pitch.expo === 0.2 && r2.curves.roll.expo === 0.2 && near(r2.curves.yaw.expo, 0.12, 1e-9));
    ck('HOTAS-3: ...once: saved again and reloaded it stays where the player left it', (() => { const P3 = API.make({}); P3.importJSON(P2.exportJSON()); const r3 = JSON.parse(P3.exportJSON()); return r3.curves.pitch.expo === 0.2 && near(r3.curves.yaw.expo, 0.12, 1e-9); })());
  }
  // levers: eng2 bound to a stick slider → writes ctl.eng[1] only
  I.setBinding('eng2', { dev: keys[0], type: 'axis', index: 3, lo: 1, hi: -1 });
  stick.axes[3] = -1; run(I, 3, snap());
  const c = { eng: [{ on: 1, thr: 1 }, { on: 1, thr: 1 }] };
  I.write(c);
  ck('a bound lever writes its own engine only; an unbound one is inert', near(c.eng[1].thr, 1) && c.eng[0].thr === 1);
  stick.axes[3] = 1; run(I, 3, snap()); I.write(c);
  ck('...and reads the lever', near(c.eng[1].thr, 0, 1e-6));
  // devices()
  const dv = I.devices();
  ck('devices() lists the keyboard and every connected pad', dv.length === 3 && dv[0].key === 'keyboard' && dv.some(d => d.key === keys[2]));
  // the profile round-trips
  const p = I.profile();
  const J = I.exportJSON();
  const I2 = API.make({});
  ck('export → import round-trips', I2.importJSON(J) && JSON.stringify(I2.profile()) === JSON.stringify(p));
  ck('export is a document a human can read (one binding per line)', /"dev"/.test(J) && J.split('\n').length > 10);
}
{
  const n = API.normalise({ v: 99, bindings: { pitch: [{ dev: 'keyboard', type: 'keys', pos: 'KeyW', neg: 'KeyS' }],
                                                 bogus: [{ dev: 'x', type: 'axis', index: 0 }],
                                                 roll: [{ dev: 'x', type: 'axis', index: 'no' }, 42, null],
                                                 throttle: [{ dev: 'p#0', type: 'axis', index: 2, dead: 9, expo: -1, lo: 3 }] } });
  ck('normalise: keeps a valid keyboard binding', n.bindings.pitch[0].pos === 'KeyW');
  ck('normalise: drops unknown actions', !n.bindings.bogus);
  ck('normalise: drops malformed bindings', n.bindings.roll.length === 0);
  ck('normalise: clamps fields', n.bindings.throttle[0].dead === 0.5 && n.bindings.throttle[0].expo === 0 && n.bindings.throttle[0].lo === 1);
  ck('normalise(garbage) → defaults', JSON.stringify(API.normalise('nope')) === JSON.stringify(API.DEFAULTS) &&
     JSON.stringify(API.normalise(null)) === JSON.stringify(API.DEFAULTS));
  ck('the defaults carry a keyboard binding for every flying action',
     ['pitch', 'roll', 'yaw', 'throttle', 'brake', 'flapDown', 'flapUp', 'trimUp', 'trimDown', 'apToggle', 'viewNext']
       .every(k => API.DEFAULTS.bindings[k] && API.DEFAULTS.bindings[k][0].dev === 'keyboard'));
  // an unusable stored profile does not take the instance down
  const bad = API.make({ store: { getItem: () => '{not json', setItem() {} } });
  ck('a corrupt stored profile falls back to the defaults', bad.isBound('pitch'));
  const thrower = API.make({ store: { getItem() { throw new Error('quota'); }, setItem() { throw new Error('quota'); } } });
  thrower.resetDefaults();
  ck('a storage that throws is survived', thrower.isBound('roll'));
}
{
  // THE SEED: taking the aeroplane as the AP left it
  const I = fresh();
  I.seed({ de: 0.3, da: 0, dr: 0, thr: 0.6, flap: 1, brake: 0.6 });
  run(I, 5);
  const c = out(I);
  ck('seed: nothing held → the AP\'s elevator is carried as trim (no jump)', near(c.de, 0.3, 1e-6));
  ck('seed: the throttle latches where the lever was', near(c.thr, 0.6, 1e-6));
  ck('seed: the flaps stay where they are, at the nearest notch', near(c.flap, 1, 1e-6) && I.state().flapI === 2);
  ck('seed: the brakes are off (the parking brake was the AP\'s)', c.brake === 0);
  ck('active() says whether a hand is on it', I.active() === false && (I.press('ArrowUp', true), I.update(1 / 60), I.active()) === true);
}

// ---- G2480 HAND-CONTROLS: the toe brakes, the trims, the levers, the handle ----------
// per main as the solver reads the pair (30_solver G1938: clamp(brake + side x brakeD, 0, 1), side +1 = the +z main)
const mainsOf = c => ({ L: Math.max(0, Math.min(1, c.brake + (c.brakeD || 0))), R: Math.max(0, Math.min(1, c.brake - (c.brakeD || 0))) });
{
  const I = fresh();
  I.press('Semicolon', true); run(I, 30);
  let c = out(I), m = mainsOf(c);
  ck('G2480: ; held → the LEFT main alone (L 1, R 0: brake 0.5, brakeD +0.5)', near(m.L, 1, 1e-9) && near(m.R, 0, 1e-9) && near(c.brakeD, 0.5, 1e-9));
  I.press('Semicolon', false); run(I, 30);
  I.press('Quote', true); run(I, 30);
  c = out(I); m = mainsOf(c);
  ck('G2480: Quote held → the RIGHT main alone (brakeD −0.5)', near(m.R, 1, 1e-9) && near(m.L, 0, 1e-9) && near(c.brakeD, -0.5, 1e-9));
  I.press('Quote', false); run(I, 30);
  ck('G2480: released → no brake, no split', out(I).brake === 0 && out(I).brakeD === 0);
  I.press('KeyB', true); run(I, 12);
  c = out(I);
  ck('G2480: B alone is the symmetric brake to the bit (brakeD exactly 0, brake the ramp)', c.brakeD === 0 && near(c.brake, 0.8, 1e-9) && c.brake === I.state().actions.brake.value);
  I.press('KeyB', true); I.press('Period', true); run(I, 60);
  c = out(I);
  ck('G2480: B + full right pedal, brake-steer OFF (the default) → still symmetric', c.brakeD === 0 && near(c.brake, 1, 1e-9) && I.opt('brakeSteer') === false);
  I.setOpt('brakeSteer', true);
  c = out(I); m = mainsOf(c);
  ck('G2480: brake-steer ON: B + full right pedal → the right (inside) main alone', near(m.R, 1, 1e-9) && near(m.L, 0, 1e-9));
  I.press('Period', false); run(I, 6);   // the pedal half back (release 6/s for 1/10 s: 0.4 left)
  const y = I.state().actions.yaw.value; c = out(I); m = mainsOf(c);
  ck('G2480: ...and at part pedal the outside main is let off in proportion (L = 1 − pedal)', y > 0.2 && y < 0.8 && near(m.L, 1 - y, 1e-9) && near(m.R, 1, 1e-9));
  I.press('KeyB', false); run(I, 60);
  let pk = true; I.parkFrom(() => pk);
  c = out(I);
  ck('G2480: the parking brake is a floor on both mains under the hand', c.brake === 1 && c.brakeD === 0);
  pk = false; c = out(I);
  ck('...and off with the knob', c.brake === 0);
  const I2 = API.make({}); I2.importJSON(I.exportJSON());
  ck('G2480: the option round-trips through export / import', I2.opt('brakeSteer') === true);
  // G3800 (TAILWHEELS): the lockable tailwheel's lock is on the hand - IN at the start, '/' toggles it OUT and back
  {
    const I3 = API.make({});
    const lk = () => { const c3 = { de: 0, da: 0, dr: 0, thr: 0, brake: 0, brakeD: 0, flap: 0, wr: null, twLock: null }; I3.write(c3); return c3.twLock; };
    const a = API.ACTIONS ? API.ACTIONS.find(x => x.id === 'twLock') : null;
    ck('G3800: the tailwheel lock is an action on ctl.twLock with a default key', !!a && a.ctl === 'twLock' && API.DEFAULTS.bindings.twLock && API.DEFAULTS.bindings.twLock[0].dev === 'keyboard');
    const l0 = lk(); I3.press('Slash', true); run(I3, 2); I3.press('Slash', false); run(I3, 2); const l1 = lk();
    I3.press('Slash', true); run(I3, 2); I3.press('Slash', false); run(I3, 2); const l2 = lk();
    ck('G3800: the lock starts IN (1), "/" takes it OUT (0) and back IN', l0 === 1 && l1 === 0 && l2 === 1);
    I3.seed({ de: 0, dr: 0, da: 0, thr: 0, twLock: 0 });
    ck('G3800: the hand takes the lock as the aeroplane has it (seed)', lk() === 0);
  }
}
{
  // rudder pedals with TOE AXES (a TFRP: rudder on axis 2, toes on 0 / 1 resting at -1)
  const ped = { id: 'T-Rudder (Vendor: 044f Product: b679)', axes: [-1, -1, 0], buttons: [] };
  const snap = () => [ped];
  const I = fresh();
  let got = null;
  I.listen('brakeL', { want: 'gamepad' }, b => { got = b; });
  run(I, 2, snap()); ped.axes[0] = 1; run(I, 1, snap());
  ck('G2480: listen: a toe axis pressed binds an AXIS (lever from its rest -1), not a hat', !!got && got.type === 'axis' && got.index === 0 && got.lo === -1 && got.hi === 1);
  I.listen('brakeR', { want: 'gamepad' }, b => { got = b; });
  ped.axes[0] = -1; run(I, 2, snap()); ped.axes[1] = 1; run(I, 1, snap());
  ck('...the right one on its own axis', !!got && got.index === 1);
  I.setBinding('brakeL', Object.assign({}, I.bound('brakeL').find(b => b.dev !== 'keyboard'), { dead: 0 }));
  ped.axes[0] = 0; ped.axes[1] = -1; run(I, 3, snap());
  let m = mainsOf(out(I));
  ck('G2480: the left toe half down → the left main 0.5, the right free (analog, no ramp)', near(m.L, 0.5, 1e-6) && near(m.R, 0, 1e-9));
  ped.axes[0] = 1; ped.axes[1] = 1; run(I, 3, snap());
  const c = out(I);
  ck('G2480: both toes full → brake 1 and NO split (the old line)', near(c.brake, 1, 1e-6) && c.brakeD === 0);
}
{
  const I = fresh();
  for (let i = 0; i < 5; i++) { I.press('NumpadEnter', true); run(I, 1); I.press('NumpadEnter', false); run(I, 1); }
  ck('G2480: five rudder-trim-right presses → dr −0.05 (right pedal, the solver\'s nose-right)', near(out(I).dr, -0.05, 1e-9) && near(I.trims().r, 0.05, 1e-9));
  I.press('Comma', true); run(I, 60);
  ck('...a bias after the merge: full left pedal against it reads 0.95 of left (dr +0.95)', near(out(I).dr, 0.95, 1e-9));
  I.press('Comma', false); I.press('Period', true); run(I, 90);   // (WS-163: left to right at 1.5 /s is 1.33 s)
  ck('...and full right pedal with it clamps at full right (dr −1)', near(out(I).dr, -1, 1e-9));
  I.press('Period', false); run(I, 60);
  for (let i = 0; i < 100; i++) { I.press('Numpad0', true); run(I, 1); I.press('Numpad0', false); run(I, 1); }
  ck('G2480: rudder trim is bounded (±0.30)', near(out(I).dr, 0.30, 1e-9));
  for (let i = 0; i < 3; i++) { I.press('Numpad6', true); run(I, 1); I.press('Numpad6', false); run(I, 1); }
  ck('G2480: aileron trim right → da +0.03', near(out(I).da, 0.03, 1e-9));
  I.press('Numpad5', true); run(I, 1); I.press('Numpad5', false); run(I, 1);
  ck('G2480: trim centred → rudder and aileron 0, the elevator\'s kept', out(I).dr === 0 && out(I).da === 0);
}
{
  const box = { id: 'Saitek Pro Flight Trim Wheel', axes: [0, 0, 0, 0], buttons: [] };
  const snap = () => [box];
  const I = fresh(); const dv = API.deviceKeys(snap())[0];
  I.setBinding('trimPitch', { dev: dv, type: 'axis', index: 0, dead: 0 });
  I.setBinding('trimYaw', { dev: dv, type: 'axis', index: 1, dead: 0 });
  I.setBinding('flapLever', { dev: dv, type: 'axis', index: 2, lo: -1, hi: 1, dead: 0 });
  run(I, 2, snap());
  box.axes[0] = 1; box.axes[1] = -0.5; run(I, 2, snap());
  ck('G2480: a trim WHEEL that moves sets the trim (full = +0.5 nose up)', near(out(I).de, 0.5, 1e-6));
  ck('G2480: a rudder trim KNOB half left → rudder trim −0.15 (dr +0.15)', near(out(I).dr, 0.15, 1e-6));
  I.press('Numpad7', true); run(I, 1, snap()); I.press('Numpad7', false); run(I, 1, snap());
  ck('...a key steps from where the wheel left it', near(out(I).de, 0.498, 1e-6));
  box.axes[2] = -0.1; run(I, 2, snap());      // the lever at 0.45 of its travel
  ck('G2480: a flap LEVER picks the nearest notch (0.45 → 0.5)', I.state().flapI === 1);
  run(I, 120, snap());
  ck('...and the flap travels to it at the aeroplane\'s rate', near(out(I).flap, 0.5, 1e-6));
}
{
  const I = fresh();
  const wrs = [];
  for (let i = 0; i < 4; i++) { I.press('KeyV', true); run(I, 1); I.press('KeyV', false); run(I, 1); wrs.push(out(I).wr); }
  ck('G2480: the water-rudder handle walks AUTO → UP → DOWN → AUTO (null, the rule)', out(fresh()).wr === null &&
     wrs[0] === 0 && wrs[1] === 1 && wrs[2] === null && wrs[3] === 0);
  I.seed({ de: 0.1, da: 0.01, dr: 0.14, thr: 0.9, flap: 0, brake: 0, brakeD: 0.7 }, { air: true });
  run(I, 5);
  let c = out(I);
  ck('G2480: seed in the AIR: the pilot\'s rudder and aileron become the hand\'s trims (bumpless)', near(c.dr, 0.14, 1e-9) && near(c.da, 0.01, 1e-9) && near(I.trims().r, -0.14, 1e-9));
  ck('G2480: seed: the pilot\'s differential brake and the handle are NOT carried (brakeD 0, wr the rule)', c.brakeD === 0 && c.wr === null);
  I.seed({ de: 0.3, da: 0.2, dr: 0.5, thr: 0.2, flap: 0, brake: 0.6 });
  c = out(I);
  ck('G2480: seed on the GROUND: the taxi\'s steering is not a trim (rudder and aileron trims 0)', c.dr === 0 && c.da === 0 && I.trims().r === 0);
}
{
  // a profile saved BEFORE G2480 (the old action table): loads, and the new actions take their defaults
  const old = JSON.parse(JSON.stringify(API.DEFAULTS));
  for (const k of ['brakeL', 'brakeR', 'waterRudder', 'trimRudL', 'trimRudR', 'trimRollL', 'trimRollR', 'trimCentre', 'alt', 'avionics', 'dimPedal']) delete old.bindings[k];
  delete old.opts;
  old.bindings.pitch = [{ dev: 'keyboard', type: 'keys', pos: 'KeyW', neg: 'KeyS' }];
  const store = { v: JSON.stringify(old), getItem() { return this.v; }, setItem(k, v) { this.v = v; } };
  const I = API.make({ store });
  ck('G2480: an old profile loads: its own bindings kept', I.bound('pitch')[0].pos === 'KeyW');
  ck('...and the actions it never heard of take their defaults', I.bound('brakeL')[0].code === 'Semicolon' && I.bound('trimRudR')[0].code === 'NumpadEnter' && I.opt('brakeSteer') === false);
  const old2 = JSON.parse(JSON.stringify(old)); old2.bindings.viewNext = [{ dev: 'keyboard', type: 'key', code: 'Semicolon' }];
  const n = API.normalise(old2);
  ck('...but a default key the old profile gives another action is left off (nothing fires twice)', n.bindings.brakeL.length === 0 && n.bindings.brakeR[0].code === 'Quote');
  const un = API.normalise(Object.assign({}, API.DEFAULTS, { bindings: Object.assign({}, API.DEFAULTS.bindings, { brakeL: [] }) }));
  ck('...and an action the player UNBOUND stays unbound', un.bindings.brakeL.length === 0);
}
// THE SIDE, MEASURED ON THE BUILT POSE: the +z main is the LEFT main, and a left toe brake turns the aeroplane left
let sideM = null;
try {
  const C = require('./flight_core.js');
  const world = C.makeWorld(), def = C.buildGen();
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  // three rolls from rest at 0.7 throttle, the pedals and the stick centred: no brake, the left toe, the right toe -
  // with the propeller's moments OFF (PAR.propFx, G2080's own A/B lever): its swirl swings the aeroplane left on its
  // own, as much as a toe brake turns it right at this power, and the side is the question here, not the swing
  const fx0 = C.PAR.propFx;
  C.PAR.propFx = { torque: 0, gyro: 0, pfactor: 0, swirl: 0 };
  const roll = code => {
    const sim = C.makeSim(def, world); sim.reset(0); C.placeAtAerodrome(sim, world.aerodromes.find(a => a.id === 'HOME') || world.aerodromes[0]);
    for (let f = 0; f < 120; f++) sim.step(1 / 60);
    const [xA, yA] = sim.axes(), fw = [-xA[0], -xA[1], -xA[2]];
    const left = [yA[1] * fw[2] - yA[2] * fw[1], yA[2] * fw[0] - yA[0] * fw[2], yA[0] * fw[1] - yA[1] * fw[0]];
    const cg = sim.cgPos(), pz = def.refs.mains.find(i => def.nodes[i].p[2] > 0);
    const zLeft = dot([sim.p[pz * 3] - cg[0], sim.p[pz * 3 + 1] - cg[1], sim.p[pz * 3 + 2] - cg[2]], left);
    const I = API.make({}); I.aircraft({ flaps: def.params.flaps, nEngines: 1 }); I.seed(sim.ctl);
    I.press('PageUp', true); run(I, 84); I.press('PageUp', false);
    if (code) I.press(code, true);
    let bD = 0;
    for (let f = 0; f < 300; f++) { I.update(1 / 60); I.write(sim.ctl); bD = sim.ctl.brakeD; sim.step(1 / 60); }
    const [x2] = sim.axes();
    return { zLeft, nose: -dot([x2[0], x2[1], x2[2]], left), brakeD: bD, thr: sim.ctl.thr };
  };
  let n0, nL, nR;
  try { n0 = roll(null); nL = roll('Semicolon'); nR = roll('Quote'); } finally { C.PAR.propFx = fx0; }
  sideM = { zLeft: n0.zLeft, none: n0.nose, L: nL.nose, R: nR.nose, bL: nL.brakeD, bR: nR.brakeD };
  console.log(`  G2480 side: the +z main sits ${n0.zLeft.toFixed(2)} m to the LEFT; 5 s at thr ${n0.thr.toFixed(2)} (propeller moments off), the nose toward the left: ` +
              `no brake ${n0.nose.toFixed(3)}, [ (brakeD ${nL.brakeD.toFixed(2)}) ${nL.nose.toFixed(3)}, ] (brakeD ${nR.brakeD.toFixed(2)}) ${nR.nose.toFixed(3)}`);
} catch (e) { console.log('  G2480 side probe threw: ' + (e && e.stack || e)); }
ck('G2480: the +z main of the built pose is the LEFT main (the toe brakes\' side convention)', !!sideM && sideM.zLeft > 0.3);
ck('G2480: the left toe brake turns the aeroplane LEFT and the right one RIGHT (against the same roll unbraked)',
   // (measured: 5 s from rest, +0.031 / -0.031 of the nose's direction toward the left, 0.000 unbraked - mirrored)
   !!sideM && sideM.bL > 0 && sideM.bR < 0 && sideM.L > sideM.none + 0.015 && sideM.R < sideM.none - 0.015 &&
   Math.abs((sideM.L - sideM.none) + (sideM.R - sideM.none)) < 0.2 * Math.abs(sideM.L - sideM.none));

// ---- wiring --------------------------------------------------------------------
ck('build.js lists input.js and input_panel.js before editor.js',
   build.indexOf("'input.js'") > 0 && build.indexOf("'input_panel.js'") > 0 &&
   // (the anchor is editor.js alone: cockpit.js sits between it and app.js
   // since the panel arc's session 4)
   build.indexOf("'input.js'") < build.indexOf("'editor.js'"));
ck('build.js lists controls.css', /'controls\.css'/.test(build));
ck('app.js writes the input into sim.ctl inside script()',
   (() => { const i = app.indexOf('function script('); return i > 0 && app.slice(i, i + 1600).indexOf('INP.write(sim.ctl)') > 0; })());
ck('app.js re-engages the AP (with a phase) from setManual',
   (() => { const i = app.indexOf('function setManual('); return i > 0 && /ap\.reEngage\(\{/.test(app.slice(i, i + 3000)); })());
ck('the HUD, the trace and the arrival card read flDbg(), not ap.dbg, when the pilot is you',
   (app.match(/flDbg\(\)/g) || []).length >= 3);
ck('the cage join names the flap drive as the linkage carries it (\'flap\', not \'fl\')',
   // G209: the drive comes out of cageSurfHinge now, so ask it rather than the source
   (() => { try { const h = require('./_cage_join.js').cageSurfHinge(
       [[0, 0, 1], [0.3, 0, 1], [0, 0, 1.5], [0.3, 0, 1.5]], 'flapL'); return !!h && h.drive === 'flap'; }
     catch (e) { return false; } })() && !/\? 'fl' : 'da'/.test(join));
ck('both rails carry a controls entry', /k: 'controls'/.test(app) && /k: 'controls'/.test(editor));
ck('the editor rail\'s controls entry is a literal (GATE VIEW reads it in an empty vm)',
   (() => { const i = editor.indexOf("k: 'controls'"); return i > 0 && !/rows:|\(\)\s*=>/.test(editor.slice(i, editor.indexOf('}', i))); })());

// ---- THE HANDOFF, FLOWN ------------------------------------------------------------
// a held bank under hand control, then the AP takes it back — both pilots,
// and once through the keyboard so the signs are proven, not read
let flown = [];
try {
  const C = require('./flight_core.js');
  // G1940 (PILOT-ONE): ONE pilot - the classic and the test pilot retired; the two slots fly THE PILOT as the
  // expert (today's) and as a CLUB PILOT (G1943's profile: a 0.25 s reaction, smoother hands), so the handoff is
  // proven through the personality layer too
  const pilots = [['pilot', (s, d, w) => C.makePilot(s, d, w)], ['club', (s, d, w) => C.makePilot(s, d, w, { profile: 'club' })]];
  const world = C.makeWorld();
  const def = C.buildGen();
  const att = sim => { const [xA, yU, zR] = sim.axes();
    return { th: Math.asin(Math.max(-1, Math.min(1, -xA[1]))) * 57.3, ph: Math.atan2(-zR[1], yU[1]) * 57.3 }; };
  for (const [name, mk] of pilots) {
    for (const path2 of ['ctl', 'keys']) {
      const sim = C.makeSim(def, world); sim.reset(0);
      const ap = mk(sim, def, world);
      let t = 0;
      // the cruise is 43's settled DOWNWIND (the classic's CRUISE retired with it)
      while (ap.phase !== 'DOWNWIND' && t < 150) { ap.update(1 / 60); sim.step(1 / 60); t += 1 / 60; }
      const r = { name: name + '/' + path2, cruise: ap.phase === 'DOWNWIND', ok: false };
      flown.push(r);
      if (!r.cruise) continue;
      const alt0 = sim.cgPos()[1], th0 = att(sim).th;
      const I = API.make({}); I.aircraft({ flaps: def.params.flaps, nEngines: def.params.nEngines || 1 });
      I.seed(sim.ctl);
      // a HELD 30° bank for six seconds (a bang-bang on the keys, a P-loop on
      // ctl) with half a second of nose-up first — a hand-flown turn, not a roll
      if (path2 === 'keys') { I.press('ArrowRight', true); I.press('ArrowDown', true); }
      let phMax = 0, thMax = -99;
      for (let s = 0; s < 6 * 60; s++) {
        const a0 = att(sim);
        if (path2 === 'ctl') {
          sim.ctl.da = Math.max(-0.3, Math.min(0.3, 0.02 * (30 - a0.ph)));
          if (s === 30) sim.ctl.de = Math.min(0.15, sim.ctl.de + 0.06);
        } else {
          if (s === 10) I.press('ArrowDown', false);   // a tap, not a zoom
          if (a0.ph > 35) { I.press('ArrowRight', false); I.press('ArrowLeft', true); }
          else if (a0.ph < 25) { I.press('ArrowLeft', false); I.press('ArrowRight', true); }
          else { I.press('ArrowLeft', false); I.press('ArrowRight', false); }
          I.update(1 / 60); I.write(sim.ctl);
        }
        sim.step(1 / 60); ap.t += 1 / 60;
        const a = att(sim); phMax = Math.max(phMax, a.ph); thMax = Math.max(thMax, a.th);
      }
      r.bankHeld = phMax; r.pitchHeld = thMax - th0;
      // hand it back
      ap.reEngage({ phase: 'DOWNWIND' });
      // the AP is off its course after the turn, so it is TURNING BACK for a
      // while — a bank after re-engage is the AP flying, not a failure. What
      // must hold: no divergence, no over-bank, the nose bounded, the height
      // kept, and the bank back under the AP's own limit by the end.
      let bad = false, thPeak = 0, phPeak = 0, phEnd = 99, altMin = alt0;
      for (let s = 0; s < 25 * 60; s++) {
        ap.update(1 / 60); sim.step(1 / 60);
        const a = att(sim);
        if (!isFinite(sim.p[1]) || sim.stats().bad) { bad = true; break; }
        thPeak = Math.max(thPeak, Math.abs(a.th));
        phPeak = Math.max(phPeak, Math.abs(a.ph));
        if (s >= 20 * 60) phEnd = Math.min(phEnd, Math.abs(a.ph));
        altMin = Math.min(altMin, sim.cgPos()[1]);
      }
      r.bad = bad; r.thPeak = thPeak; r.phPeak = phPeak; r.phEnd = phEnd; r.altLoss = alt0 - altMin; r.phase = ap.phase;
      r.ok = !bad && thPeak < 35 && phPeak < 45 && phEnd < 25 && r.altLoss < 150 && r.bankHeld > 20 && r.bankHeld < 60 &&
             (path2 !== 'keys' || r.pitchHeld > 1);
      console.log(`  ${r.name}: bank held ${phMax.toFixed(0)}°${path2 === 'keys' ? ' (ArrowRight → right)' : ''}, ` +
        `pitch +${r.pitchHeld.toFixed(1)}° → re-engaged: peak |pitch| ${thPeak.toFixed(0)}°, peak bank ${phPeak.toFixed(0)}°, bank at 20-25 s ${phEnd.toFixed(1)}°, ` +
        `alt loss ${r.altLoss.toFixed(0)} m, ${ap.phase}${bad ? ' DIVERGED' : ''} ${r.ok ? 'OK' : 'FAIL'}`);
    }
  }
} catch (e) { console.log('  handoff flight threw: ' + (e && e.stack || e)); flown = null; }
ck('the handoff flew on both pilots, by ctl and by keys', !!flown && flown.length === 4 && flown.every(r => r.cruise));
ck('ArrowRight rolled RIGHT and ArrowDown pitched UP, through the whole path',
   !!flown && flown.filter(r => /keys/.test(r.name)).every(r => r.bankHeld > 20 && r.pitchHeld > 1));
ck('re-engaging after a held bank does not nose over (the W14 note, flown)',
   !!flown && flown.every(r => r.ok));

// ---- verdict ------------------------------------------------------------------------
const failed = Object.keys(checks).filter(k => !checks[k]);
if (failed.length) console.log(`FAILED CHECKS:\n  ${failed.join('\n  ')}`);
// CARS (the user 23 Dec: "a new tab 'cars' and dedicated mappable actions"): the car's actions, read while driving (INP.car)
{
  const I = API.make({}), run = (n) => { for (let i = 0; i < n; i++) I.update(1 / 60); };
  ck('CARS: the car has its own actions (go, brake, steer, a pedal axis, the wheel, the view), defaults the drive\'s arrows / A / C',
     ['carGo', 'carBrake', 'carSteer', 'carPedal', 'carHand', 'carView'].every(k => byId[k] && byId[k].car && byId[k].group === 'car' && byId[k].ctl === null) &&
     I.bound('carGo')[0].code === 'ArrowUp' && I.bound('carBrake')[0].code === 'ArrowDown' && I.bound('carSteer')[0].pos === 'ArrowRight' && I.bound('carHand')[0].code === 'KeyA');
  I.press('ArrowUp', true); I.press('ArrowRight', true); run(60);
  let H = I.car();
  ck('CARS: the arrows drive the car (go ' + H.acc.toFixed(2) + ', steer ' + H.steer.toFixed(2) + ', a hand on it: ' + H.take + ')', H.acc > 0.9 && H.steer > 0.5 && H.brk === 0 && H.take === true);
  I.press('ArrowUp', false); I.press('ArrowRight', false); run(120);
  I.setBinding('carGo', { dev: 'keyboard', type: 'key', code: 'KeyW' }); run(5);
  I.press('ArrowUp', true); run(60); H = I.car();
  const planeKey = H.acc === 0 && H.take === false && I.val('pitch') !== 0;
  I.press('ArrowUp', false); I.press('KeyW', true); run(60); H = I.car();
  ck('CARS: remapped to W, W drives the car (' + H.acc.toFixed(2) + ') and the plane\'s Up does not (it moves the plane\'s pitch only): ' + planeKey, H.acc > 0.9 && H.take && planeKey);
  I.press('KeyW', false); run(60);
  const old = JSON.parse(JSON.stringify(API.DEFAULTS)); for (const k of ['carGo', 'carBrake', 'carSteer', 'carPedal', 'carHand', 'carView']) delete old.bindings[k];
  const n = API.normalise(old);
  ck('CARS: a profile saved before the Cars tab takes the car\'s defaults beside the plane\'s own arrows (a layer of its own: no clash)',
     n.bindings.carGo[0].code === 'ArrowUp' && n.bindings.carSteer[0].neg === 'ArrowLeft' && n.bindings.pitch[0].neg === 'ArrowUp' && n.bindings.carHand[0].code === 'KeyA' && n.bindings.apToggle[0].code === 'KeyA');
}
console.log(`${Object.keys(checks).length - failed.length}/${Object.keys(checks).length} checks`);
const pass = failed.length === 0;
console.log(pass ? 'GATE INPUT: PASS' : 'GATE INPUT: FAIL');
process.exitCode = pass ? 0 : 1;
