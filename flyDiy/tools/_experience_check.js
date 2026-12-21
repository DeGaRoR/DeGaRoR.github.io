'use strict';
// GATE EXPERIENCE (WS-455, Perf Lead, 22 Dec 2026): THE LIGHT EXPERIENCE AND THE FULL GAME, A CHOICE - not a graphics rung.
// The user, 22 Dec: "offer the phone version on weak PCs, I agree" - "the phone experience is not a graphic setting, but the
// whole experience. It needs update of the welcome screen, and an option in the menu for now, so it can be switched back".
// This gate holds, without a browser:
//   1. welcome.js's decision (pure, in a vm): a machine below the full game's minimum (an integrated or phone graphics part,
//      or 2 threads or fewer) with no choice yet is OFFERED the light experience, once; a choice made (either) is never asked
//      again; a GTX 1060 with 4+ threads is not offered; a phone stays the phone profile unless the player chose the full
//      game; rigs, localhost, ?gfx=, ?profile= are never offered;
//   2. profile.js (in a vm): a stored 'phone' makes the page the phone profile before anything boots, ?profile= wins for the
//      page, expSwitch remembers and loads again with ?profile= dropped; the names live in profile.js only;
//   3. the full game's lists: the phone rung out of the welcome's pills and the graphics rungs (shown only while it is the
//      choice), the runtime step-down never lands on it from the full game (gfx_settings.js HW decide, extracted);
//   4. the switch in GRAPHICS, either way, and the welcome's offer card.
// usage: node tools/_experience_check.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const wsrc = rd('src/viewer/welcome.js'), psrc = rd('src/viewer/profile.js'), gsrc = rd('src/viewer/gfx_settings.js');
let bad = 0;
const ok = (c, what, more) => { console.log((c ? '  ok   ' : '  FAIL ') + what + (more ? '  (' + more + ')' : '')); if (!c) bad++; };

// ---- 1. the welcome's decision ----
{
  const ww = { navigator: {} }; ww.window = ww;
  vm.runInNewContext(wsrc, Object.assign({ window: ww }, ww));
  const WL = ww.WELCOME;
  const store = o => ({ getItem: k => (o && k in o ? o[k] : null) });
  const desk = (gpu, x) => Object.assign({ gpu, webgl2: true, mem: 8, threads: 4, mobile: false, uaMobile: false, ua: 'Mozilla/5.0 (Windows NT 10.0) Chrome/148', coarse: false, fine: true, minSide: 1080 }, x || {});
  const D = (env, st, q, host) => WL.decide(env, store(st), q || '', { userAgent: 'Mozilla/5.0 Chrome/148' }, host || 'degaror.github.io');
  const HD = 'ANGLE (Intel, Intel(R) HD Graphics 620 (0x00005916) Direct3D11 vs_5_0 ps_5_0, D3D11)', G1060 = 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1060 3GB (0x00001C02) Direct3D11 vs_5_0 ps_5_0, D3D11)';
  const seen = JSON.stringify({ gpu: WL.cleanGpu(HD), preset: 'laptop' });
  const a = D(desk(HD)), b = D(desk(HD), { 'flydiy.welcome': seen }), c = D(desk(HD), { 'flydiy.experience': 'desktop' }), d = D(desk(HD), { 'flydiy.experience': 'phone' });
  ok(a.offer === true && !!a.below && b.offer === true && !c.offer && !d.offer,
    '1a an HD 620 (the user\'s EliteBook) with no choice is offered the light experience - on a first visit and on a card already seen; a choice made (either way) is never asked again',
    [a.offer, a.below, b.offer, c.offer, d.offer].join(', '));
  const e = D(desk(G1060)), f = D(desk(G1060, { threads: 2 })), g = D(desk('NVIDIA GeForce RTX 3080', { threads: 16 }));
  ok(!e.offer && f.offer === true && /2 processor threads/.test(f.below || '') && !g.offer, '1b a GTX 1060 on 4 threads is not offered; on 2 threads it is (the processor); a 3080 is not', [e.offer, f.offer, f.below, g.offer].join(', '));
  const ph = { gpu: 'Adreno (TM) 650', webgl2: true, mem: 8, threads: 8, uaMobile: true, ua: 'Mozilla/5.0 (Linux; Android 13) Mobile Chrome/148', coarse: true, fine: false, minSide: 400 };
  ph.mobile = !!WL.mobileWhy(ph);
  const p1 = D(ph), p2 = D(ph, { 'flydiy.experience': 'desktop' });
  ok(p1.profile === 'phone' && !p1.offer && p2.profile !== 'phone' && !p2.offer, '1c a phone is the phone profile with no card; a phone whose player chose the full game keeps it', [p1.profile, p2.profile].join(', '));
  const r1 = WL.decide(desk(HD), store({}), '', { userAgent: 'Mozilla/5.0 Chrome/148', webdriver: true }, 'degaror.github.io'), r2 = D(desk(HD), {}, '', 'localhost'),
        r3 = D(desk(HD), {}, '?gfx=laptop'), r4 = D(desk(HD), {}, '?profile=desktop'), r5 = D(desk(HD), {}, '?profile=phone');
  ok(![r1, r2, r3, r4, r5].some(x => x.offer), '1d never offered to a rig, on localhost, beside ?gfx= or ?profile=', [r1, r2, r3, r4, r5].map(x => !!x.offer).join(', '));
  const lite = JSON.stringify({ gpu: WL.cleanGpu(HD), preset: 'laptop', exp: 'phone' });
  const h1 = D(desk(HD), { 'flydiy.welcome': lite, 'flydiy.experience': 'desktop' }), h2 = D(desk(HD), { 'flydiy.welcome': lite, 'flydiy.experience': 'phone' });
  ok(h1.screen === 'welcome' && !h1.offer && h2.screen === 'none' && !h2.offer, '1f a player who took the light experience and then switched to the full game is asked its graphics once (the welcome); still in the light one, nothing', [h1.screen, h2.screen].join(', '));
  ok(a.suggest === 'laptop' && e.suggest === 'retro', '1e the class suggestion is unchanged (GATE GFX holds it): the full game\'s welcome lifts its pick to 1 Laptop itself');
}

// ---- 2. profile.js ----
{
  const run = (search, stored) => {
    const ls = Object.assign({}, stored || {}), loc = { search, pathname: '/flyDiy/index.html', hash: '', reloads: 0, replaced: null };
    loc.reload = () => { loc.reloads++; }; loc.replace = u => { loc.replaced = u; };
    const de = { classList: { toggle: () => {} } };
    const W = { location: loc, localStorage: { getItem: k => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); } },
                document: { documentElement: de, createElement: () => ({ style: {} }), addEventListener: () => {} }, addEventListener: () => {}, matchMedia: () => ({ matches: false }), sessionStorage: null };
    W.window = W;
    try { vm.runInNewContext(psrc, { window: W }); } catch (e) { return { err: e.message }; }
    return { P: W.PROFILE, ls, loc };
  };
  const s0 = run('', {}), s1 = run('', { 'flydiy.experience': 'phone' }), s2 = run('?profile=desktop', { 'flydiy.experience': 'phone' }), s3 = run('', { 'flydiy.experience': 'desktop' });
  ok(!s0.err && s0.P.name === 'desktop' && s1.P.name === 'phone' && /chose/.test(s1.P.why) && s2.P.name === 'desktop' && s3.P.name === 'desktop',
    '2a a stored \'phone\' makes the page the phone profile before the boot; ?profile= wins for the page; \'desktop\' or nothing is the trunk', [s0.err, s0.P && s0.P.name, s1.P && s1.P.name, s2.P && s2.P.name, s3.P && s3.P.name].join(', '));
  const s4 = run('?profile=phone&fleet=0', {});
  s4.P.expSwitch('desktop');
  const s5 = run('', {}); s5.P.expSwitch('phone');
  ok(s4.ls['flydiy.experience'] === 'desktop' && s4.loc.replaced === '/flyDiy/index.html?fleet=0' && s5.ls['flydiy.experience'] === 'phone' && s5.loc.reloads === 1 && s5.P.expSwitch('nonsense') === false,
    '2b the switch remembers the choice and loads the page again, a ?profile= dropped (it would win); an unknown name is refused', [s4.ls['flydiy.experience'], s4.loc.replaced, s5.ls['flydiy.experience'], s5.loc.reloads].join(', '));
  const names = s0.P.EXP, uses = ['src/viewer/welcome.js', 'src/viewer/gfx_settings.js', 'src/viewer/app.js'].filter(f => rd(f).includes("'" + names.phone + "'"));
  ok(!!names && names.phone && names.desktop && !uses.length, '2c the two names live in profile.js only (EXP: ' + names.phone + ' / ' + names.desktop + '): a rename is one word', uses.join(', '));
}

// ---- 3. the full game's lists ----
ok(/if \(p === 'laptop' && pick !== 'laptop' && !\(W\.PROFILE && W\.PROFILE\.name === 'phone'\)\) continue;/.test(wsrc) &&
   /if \(pick === 'laptop' && !\(opt && opt\.start\) && !\(W\.PROFILE && W\.PROFILE\.name === 'phone'\)\) pick = 'potato';/.test(wsrc),
   '3a the welcome\'s pills leave the phone rung out of the full game (unless it is the pick), and its suggestion lifts to 1 Laptop');
ok(/if \(p === 'laptop' && pp !== 'laptop' && S\.preset !== 'laptop' && !\(W\.PROFILE && W\.PROFILE\.name === 'phone'\)\) continue;/.test(gsrc),
   '3b the graphics rungs leave it out too, shown only while it is the choice (a player already on it sees where they are)');
{
  const m = /\n    function decide\(r\) \{\n([\s\S]*?)\n    \}\n/.exec(gsrc);
  let res = null;
  if (m) {
    const dec = new Function('P', 'ORDER', 'r', m[1]);
    const P = { MIN_FRAMES: 10, FLOOR_FPS: 20 }, O = ['laptop', 'potato', 'retro', 'current', 'gamer', 'ultra'];
    res = [dec(P, O, { preset: 'potato', fps: 6, frames: 48, kind: 'shed', stepped: [], floor: 'potato' }).to,
           dec(P, O, { preset: 'retro', fps: 6, frames: 48, kind: 'shed', stepped: [], floor: 'potato' }).to,
           dec(P, O, { preset: 'potato', fps: 6, frames: 48, kind: 'shed', stepped: [] }).to];
  }
  ok(!!res && res[0] === null && res[1] === 'potato' && res[2] === 'laptop' &&
     /floor: \(W\.PROFILE && W\.PROFILE\.name === 'phone'\) \? null : 'potato'/.test(gsrc),
     '3c the runtime step-down stops at 1 Laptop in the full game (retro -> potato still), the light experience\'s own pages as before', JSON.stringify(res));
}

// ---- 4. the switch and the offer card ----
ok(/const to = W\.PROFILE\.name === 'phone' \? 'desktop' : 'phone';/.test(gsrc) && /b\.onclick = \(\) => W\.PROFILE\.expSwitch\(to\);/.test(gsrc) && /#gfxScreen \.gsHead \.gsBtn\.gsExp\{display:inline-block/.test(gsrc),
   '4a GRAPHICS switches the experience either way (remembered, loaded again), on every screen (the sideways phone\'s head keeps it)');
ok(/const offer = d\.offer \? showExperience\(API\.env, d\)/.test(wsrc) && /if \(x === 'phone' && W\.PROFILE && W\.PROFILE\.name === 'desktop'\) W\.PROFILE\.set\('phone'/.test(wsrc) &&
   /if \(d\.screen === 'none' && md\.mode && !d\.offer\) return;/.test(wsrc),
   '4b the welcome offers it first (the light experience at once: its own preset, no menu; the full game goes on to its welcome and menu)');

console.log('GATE EXPERIENCE: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
process.exit(bad ? 1 : 0);
