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
// LAB-MENU (A0, 22 Dec, the user the same night: "have the lab under the main menu ... All devices launch the menu, we can select
// lab, sandbox or story ... If minimal settings have been selected, buttons career and sandbox are greyed out. You can still click
// them, but there is a warning message before"; "we publish a lab only under a new URL too"): THE OFFER CARD IS GONE BY RULING -
// the menu's Lab row is the choice. Sections 1 and 4 were re-pinned on it, NOT weakened: the same detection (below the full game's
// minimum) is held, now as what greys the menu (out.below) instead of what raised the card (out.offer, which must no longer exist);
// 4b now holds that every device reaches the menu and the Lab row takes the phone profile; section 5 is new: the Lab's own address.
// The menu's rows, the greying and the warning card are pressed in a DOM by GATE GFX section 11.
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
  ok(!!a.below && !!b.below && !!c.below && !!d.below && ![a, b, c, d].some(x => 'offer' in x),
    '1a an HD 620 (the user\'s EliteBook) is below the full game\'s minimum - first visit, card seen, either choice made (it greys the menu\'s Story and Sandbox); no offer card any more (LAB-MENU)',
    [a.below, b.below, c.below, d.below, [a, b, c, d].map(x => 'offer' in x).join('/')].join(', '));
  const e = D(desk(G1060)), f = D(desk(G1060, { threads: 2 })), g = D(desk('NVIDIA GeForce RTX 3080', { threads: 16 }));
  ok(!e.below && /2 processor threads/.test(f.below || '') && !g.below, '1b a GTX 1060 on 4 threads is not below the minimum; on 2 threads it is (the processor); a 3080 is not', [e.below, f.below, g.below].join(', '));
  const ph = { gpu: 'Adreno (TM) 650', webgl2: true, mem: 8, threads: 8, uaMobile: true, ua: 'Mozilla/5.0 (Linux; Android 13) Mobile Chrome/148', coarse: true, fine: false, minSide: 400 };
  ph.mobile = !!WL.mobileWhy(ph);
  const p1 = D(ph), p2 = D(ph, { 'flydiy.experience': 'desktop' });
  ok(p1.profile === 'phone' && p1.screen === 'none' && p2.profile !== 'phone' && !!p1.mobile, '1c a phone is the phone profile with no card (the menu follows: LAB-MENU); a phone whose player chose the full game keeps it', [p1.profile, p1.screen, p2.profile].join(', '));
  const r1 = WL.decide(desk(HD), store({}), '', { userAgent: 'Mozilla/5.0 Chrome/148', webdriver: true }, 'degaror.github.io'), r2 = D(desk(HD), {}, '', 'localhost'),
        r3 = D(desk(HD), {}, '?gfx=laptop'), r4 = D(desk(HD), {}, '?profile=desktop'), r5 = D(desk(HD), {}, '?profile=phone');
  ok(![r1, r2, r3, r4, r5].some(x => 'offer' in x) && [r1, r2, r3].every(x => x.screen === 'none'), '1d a rig, localhost and ?gfx= see no screen; no decision carries an offer', [r1, r2, r3, r4, r5].map(x => x.screen).join(', '));
  const lite = JSON.stringify({ gpu: WL.cleanGpu(HD), preset: 'laptop', exp: 'phone' });
  const h1 = D(desk(HD), { 'flydiy.welcome': lite, 'flydiy.experience': 'desktop' }), h2 = D(desk(HD), { 'flydiy.welcome': lite, 'flydiy.experience': 'phone' });
  ok(h1.screen === 'welcome' && h2.screen === 'none', '1f a player who took the light experience and then switched to the full game is asked its graphics once (the welcome); still in the light one, nothing', [h1.screen, h2.screen].join(', '));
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
ok(!/showExperience|d\.offer/.test(wsrc) && /if \(d\.screen === 'none' && md\.mode\) return;/.test(wsrc) && /return md\.mode \? md\.mode : showMenu\(API\.env, d, W\.localStorage\);/.test(wsrc) &&
   !/W\.PROFILE\.name === 'phone'\) return 'garage'/.test(wsrc),
   '4b LAB-MENU: no offer card; every device - the phone too - reaches the menu unless the mode is known (the Lab\'s address, ?mode=, a rig)');
ok(/row\('lab', [^\n]*\n?[^\n]*takeExp\('phone'\); done\('garage'\);/.test(wsrc) && /if \(P\.name !== x && P\.set\) P\.set\(x, /.test(wsrc) && /full\('Sandbox', \(\) => \{ takeExp\('desktop'\); done\('sandbox'\); \}\)/.test(wsrc),
   '4c the menu\'s Lab row takes the phone profile (remembered) into the garage mode; Sandbox and Story take the trunk back');

// ---- 5. THE LAB'S OWN ADDRESS (LAB-MENU: lab/index.html sets FLYDIY_LAB_SITE before profile.js and welcome.js) ----
{
  const ww = { navigator: {}, FLYDIY_LAB_SITE: true }; ww.window = ww;
  vm.runInNewContext(wsrc, Object.assign({ window: ww }, ww));
  const WL = ww.WELCOME, st = { getItem: () => null };
  const env = { gpu: 'NVIDIA GeForce RTX 3080', webgl2: true, mem: 8, threads: 16, mobile: false, uaMobile: false, ua: 'Mozilla/5.0 Chrome/148', coarse: false, fine: true, minSide: 1080 };
  const l1 = WL.decide(env, st, '', { userAgent: 'Mozilla/5.0 Chrome/148' }, 'degaror.github.io'), l2 = WL.decide(Object.assign({}, env, { webgl2: false }), st, '', { userAgent: 'Mozilla/5.0 Chrome/148' }, 'degaror.github.io');
  const m1 = WL.decideMode('', { userAgent: 'Mozilla/5.0 Chrome/148' }, 'degaror.github.io'), m2 = WL.decideMode('?mode=sandbox', { userAgent: 'Mozilla/5.0 Chrome/148' }, 'degaror.github.io');
  ok(l1.screen === 'none' && l1.profile === 'phone' && l2.screen === 'gate' && m1.mode === 'garage' && m1.lab && m2.mode === 'garage',
    '5a the Lab\'s address: no graphics card, no menu, the phone profile, the garage mode (whatever ?mode= says); a browser without WebGL2 still gets the device gate',
    [l1.screen, l1.profile, l2.screen, m1.mode, m2.mode].join(', '));
  const loc = { search: '?profile=desktop', pathname: '/flyDiy/lab/', hash: '', assigned: null, reload() {}, replace() {}, assign(u) { loc.assigned = u; } };
  const ls = {}, W = { FLYDIY_LAB_SITE: true, location: loc, localStorage: { getItem: k => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); } },
    document: { baseURI: 'https://degaror.github.io/flyDiy/', documentElement: { classList: { toggle: () => {} } }, createElement: () => ({ style: {} }), addEventListener: () => {} },
    addEventListener: () => {}, matchMedia: () => ({ matches: false }), sessionStorage: null };
  W.window = W;
  let err = null; try { vm.runInNewContext(psrc, { window: W, URL }); } catch (e) { err = e.message; }
  const P = W.PROFILE; if (P) P.expSwitch('desktop');
  ok(!err && P && P.name === 'phone' && loc.assigned === 'https://degaror.github.io/flyDiy/' && ls['flydiy.experience'] === 'desktop',
    '5b profile.js on the Lab\'s address: the phone profile even under ?profile=desktop; the switch to the full game opens the folder above (the game\'s menu)', [err, P && P.name, loc.assigned].join(', '));
  const lab = (() => { try { return fs.readFileSync(path.join(ROOT, 'lab', 'index.html'), 'utf8'); } catch (e) { return ''; } })();
  ok(/<base href="\.\.\/">\n<script>window\.FLYDIY_LAB_SITE = true;<\/script>\n<link rel="manifest" href="lab\/manifest\.webmanifest">/.test(lab) && lab.indexOf('<title>' + W.PROFILE.EXP.phone + '</title>') >= 0 &&
     lab.indexOf('window.FLYDIY_LAB_SITE = true') < lab.indexOf('P.EXP = {'),
    '5c the built lab/index.html: <base href="../">, FLYDIY_LAB_SITE set before profile.js, its own manifest, the Lab\'s name (profile.js EXP) as its title');
  // the flag's name is its own: window.FLYDIY_LAB is the perf lab's object (app.js, set on every page) - the first cut of
  // this branch read that one, and the full game took itself for the Lab's address the moment app.js ran
  const srcAll = ['src/viewer/app.js', 'src/viewer/storage.js', 'src/viewer/update_now.js', 'src/viewer/garage.js'].map(p => { try { return fs.readFileSync(path.join(ROOT, p), 'utf8'); } catch (e) { return ''; } }).join('\n');
  ok(!/FLYDIY_LAB_SITE\s*=(?!=)/.test(srcAll) && !/FLYDIY_LAB_SITE\s*=(?!=)/.test(wsrc) && !/FLYDIY_LAB_SITE\s*=(?!=)/.test(psrc) && !/W\.FLYDIY_LAB\b(?!_)|window\.FLYDIY_LAB\b(?!_)\s*\)/.test(wsrc + psrc),
    '5d only lab/index.html sets FLYDIY_LAB_SITE; the welcome and the profile never read the perf lab\'s FLYDIY_LAB');
}

// ---- 6. LAB-TRIP (the user, 25 Dec: "now when I get to the lab garage, the test flight, it pops the main menu in between and I need to
// reselect lab"): the Lab's test flight is two page loads (profile.js trip 'reload'); neither shows the menu, the next start does ----
{
  const tab = {}, ls = { 'flydiy.experience': 'phone' };   // one tab: its sessionStorage outlives the loads
  const NAV = { userAgent: 'Mozilla/5.0 Chrome/148' };
  const wipe = () => { for (const k of Object.keys(tab)) delete tab[k]; };
  const load = src => {
    const loc = { search: '', pathname: '/flyDiy/index.html', hash: '', reload() {}, replace() {} };
    const W = { location: loc, navigator: {}, localStorage: { getItem: k => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); } },
      sessionStorage: { getItem: k => (k in tab ? tab[k] : null), setItem: (k, v) => { tab[k] = String(v); }, removeItem: k => { delete tab[k]; } },
      document: { documentElement: { classList: { toggle: () => {} } }, createElement: () => ({ style: {} }), addEventListener: () => {} }, addEventListener: () => {}, matchMedia: () => ({ matches: false }) };
    W.window = W;
    vm.runInNewContext(src || psrc, { window: W, URL });
    // the menu's decision with this load's profile (welcome.js with no document: decided, nothing shown)
    const w2 = { navigator: {}, PROFILE: W.PROFILE }; w2.window = w2;
    vm.runInNewContext(wsrc, Object.assign({ window: w2 }, w2));
    return { P: W.PROFILE, md: q => w2.WELCOME.decideMode(q || '', NAV, 'degaror.github.io').mode };
  };
  const trip = src => {
    wipe();
    const g0 = load(src), m0 = g0.md();                                  // the start: the menu
    const went = g0.P.flyStart(null), f = load(src), mf = f.md();        // out: the flight page
    f.P.flyEnd(); const g1 = load(src), m1 = g1.md();                    // back: the garage page
    const m2 = load(src).md();                                           // the next start: the menu again
    g1.P.flyStart(null); load(src); const m3 = load(src).md(), m4 = load(src).md();   // a reload in flight: the garage; then a start
    g1.P.flyStart(null); const f2 = load(src); f2.P.tripEnd(); const m5 = load(src).md();   // Main menu, pressed on the flight page
    return { ok: m0 === null && went && !!f.P.flight && mf === 'garage' && !g1.P.flight && m1 === 'garage' && m2 === null && m3 === 'garage' && m4 === null && m5 === null,
      t: [m0, mf, m1, m2, m3, m4, m5].map(String).join(' > ') };
  };
  const r = trip();
  ok(r.ok, '6a the Lab\'s test flight shows no menu on the way out, on the way back, or after a reload in flight; a start does, and so does Main menu pressed in flight', r.t);
  wipe(); load().P.flyStart(null);
  const f = load(), c = f.md('?career=1'), s = f.md('?mode=sandbox'), w = f.md('?welcome=1');
  ok(c === 'career' && s === 'sandbox' && w === null, '6b an address that names its mode still wins over the trip', [c, s, String(w)].join(', '));
  ok(/function gmMainMenu\(\) \{\n[^\n]*PROFILE\.tripEnd\(\)/.test(rd('src/viewer/app.js')), '6c the game\'s own Main menu ends the trip before it loads the page');
  const line = "P.inTrip = on && P.name === 'phone';", was = trip(psrc.replace(line, 'P.inTrip = false;'));
  ok(psrc.includes(line) && !was.ok, '6d selftest: without the mark the menu is back in between', was.t);
}

console.log('GATE EXPERIENCE: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
process.exit(bad ? 1 : 0);
