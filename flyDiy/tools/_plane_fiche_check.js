#!/usr/bin/env node
// GATE PLANEFICHE - AIRCRAFT-BOARD: plane_fiche.js, the fiche's generator. Pure node (~1 s), its source and its pure parts;
// the drawing itself needs a page (a box run). What is held:
//   THE VIEWS     six, the user's "inverse hero" among them: the same lens from above, whole, wings on
//   THE AWARD     refused without the airworthiness certificate; a stored fiche is never removed but by forget, and a new one
//                 is stored only once drawn ("a plane having received one does not lose it")
//   THE MATTE     on a known draw: a solid pixel, a half-covered one, the background out, the row order, the crop
//   THE CLONE     Material.clone() drops the finish's shader step: dup carries it back (the twin's white wing, 4 Nov)
//   THE TARGET    display-space (aa_resolve.js's flag), restored; build.js loads it after plane_thumb.js
// PLANE-RENDERS R3 (8 Nov), the fiche in the game (src/viewer/fiche_board.js):
//   THE LIVE DRAW  the shed holds its frame (FLYDIY_UI_HOLD) for the whole draw and is let go in the finally; the studio's
//                  programs compiled in slices (FLIGHT_PROBE.compileScreen) before the first picture and again after the cut;
//                  a picture is several tasks (black, white, matte + encode); no shot mode (it re-insets the canvas)
//   THE AWARD      bench.js calls FICHE_BOARD.certified() beside BENCH_CERTIFIED (the story's slot is never taken); in a stub
//                  page: nothing drawn at the call, nor while the certificate's card is up, nor without a save's name, nor out
//                  of the garage; one draw once all hold; a certificate gone before then draws nothing; a save without a
//                  pending award draws nothing
//   THE DOORS      garage.js: saved() at a save, forget() at both deletes, rowButton() on the fleet's rows; card_drag.js
//                  registers #pfBoard (by its header) and #pfNote; build.js loads fiche_board.js after plane_fiche.js; the
//                  share goes through navigator.share with files, else a saved file
// THE USER'S RULES (9 Nov, on the Cub's fiche - flyDiy/HANDOVER.md, "FICHE RULES"):
//   THE SPINNING PROP  the hero's propeller is the game's disc (prop_disc.js) at full weight, the blades hidden; the hero only
//   THE TITLE          the plane's own display name, never a file key ("piperCub" -> "Piper Cub" through the baked index's `file`)
//   THE CUTAWAY        its eye pinned (50 round, 15 up: lower than the old 28, it reads wider); placed under the hero's measured
//                      wing line on the board and in the shared picture
//   THE SIGNATURE      the game's name from its one place (GAME_NAMES.game) + " · certified airworthy"
//   THE FRAME          a thin quiet rounded line round the whole sheet, on the board and in the shared picture
// THE PAGES (the user's fiche structure, 12 Nov): FICHE_BOARD.pages - the slot order (an unknown id at the end), the same id
//   replaces, 'log' hidden, a page shown only when registered and visible (false or a throw: no button), the open page back to
//   Main when it is not; ctx passed whole; the baked record carries listRow + listFile; garage.js listed() only while the plane
//   on the stand is the one opened from the list; build.js loads fiche_mass.js after fiche_board.js
// THE MASS PAGE (fiche_mass.js, the user's sunburst): on the Cub - the rows add up to the ledger, the engine split into
//   engine / installation / propeller / mount and the gear into main / tail wheel (each summing to its section), no
//   "Fittings" and no "Engine & fuel"; every callout inside its frame, none over another; the seats check with full tanks
//   at 80 kg a seat; a baked index entry with weights has the data's shape
//   node tools/_plane_fiche_check.js [--selftest]  -> "GATE PLANEFICHE: PASS|FAIL"
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const rd = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const SELF = process.argv.includes('--selftest');
process.on('unhandledRejection', () => {});   // (a break's stray store call in a page with no IndexedDB: its own check reports it)
function load(src, W) {
  const ctx = { window: W, console, performance: { now: () => 0 }, Uint8ClampedArray, Uint8Array, Promise, JSON, Math, Map };
  vm.runInNewContext(src, ctx);
  return W.PLANE_FICHE;
}
async function run(S) {
  const { F, B } = S;
  const FB = S.FB, BE = S.BE, G = S.G, CD = S.CD;
  const fails = []; let checks = 0;
  const ok = (c, m) => { checks++; if (!c) fails.push(m); };
  ok(/const VIEWS = \['hero', 'above', 'side', 'plan', 'front', 'cutaway'\]/.test(F), 'the six views');
  ok(/shoot\('hero', heroCam\(T, F, HERO_W \/ HERO_H, 38, -28\)/.test(F), 'the hero: yaw 38, from below');
  ok(/shoot\('above', heroCam\(T, F, HERO_W \/ HERO_H, 38, 28\)/.test(F), 'the inverse hero: the same yaw, from above');
  ok(/38, 28\), HERO_W, HERO_H, false, CUT_STUDIO, F\)/.test(F), 'the inverse hero: its own lights, not the below view\'s');
  ok(/room\.forEach\(\(l, i\) => \{ l\.intensity = roomI\[i\] \* st\.room; \}\)/.test(F) && /room: 0\.35/.test(F) && /room\.forEach\(\(l, i\) => \{ l\.intensity = roomI\[i\]; \}\);\n\s*discsOff\(discs\);\n\s*if \(cut\) cutOff/.test(F), 'a view from above dims the room, and the room is put back');
  ok(/m\.n === w \* h\) throw/.test(F) && /m\.edge\) throw/.test(F), 'a picture that drew nothing or touches its frame stops the fiche');
  ok(/numbers\(spec, F, opts\.title \|\| opts\.name\)/.test(F) && /name: title \|\| \(spec\.meta/.test(F), 'the name is the save\'s or the list\'s, before the file\'s');
  ok(F.indexOf("only.includes('above')") < F.indexOf("V.xray = 1"), 'the inverse hero is drawn before the cut: whole, wings on');
  ok(/c\.onBeforeCompile = m\.onBeforeCompile; c\.customProgramCacheKey = m\.customProgramCacheKey/.test(F), 'dup carries the shader step');
  ok(/rt\.isXRRenderTarget = true/.test(F), 'the target is display-space');
  ok(/cutOff\(cut\)[\s\S]{0,400}R\.setRenderTarget\(rt0\)[\s\S]{0,600}root\.rotation\.x = pitch0/.test(F), 'the page is put back in a finally');
  ok(/draw\(o\)\.then\(async rec => \{ if \(o\.store !== false && rec\.name\) await tx\('readwrite', s => s\.put\(rec\)\)/.test(F), 'stored only once drawn');
  ok((F.match(/\.delete\(/g) || []).length === 1 && /forget\(name\) \{ return tx\('readwrite', s => s\.delete\(name\)\)/.test(F), 'only forget removes a fiche');
  ok(/'plane_thumb\.js', 'plane_fiche\.js'/.test(B), 'build.js loads it after plane_thumb.js');
  // ---- R3: the live draw
  ok(/hold\(true\); held = true;/.test(F) && /if \(held\) hold\(false\);\n\s*\}/.test(F) && /window\.FLYDIY_UI_HOLD\(!!on\)/.test(F), 'the shed holds its frame for the draw, let go in the finally');
  ok(F.indexOf("await warm('the pictures')") > 0 && F.indexOf("await warm('the pictures')") < F.indexOf("shoot('hero'"), 'the studio\'s programs before the first picture');
  ok(/await P\.compileScreen\(root, S\)/.test(F) && F.indexOf("cut = cutOn(") < F.indexOf("await warm('the cutaway')") && F.indexOf("await warm('the cutaway')") < F.indexOf("shoot('cutaway'"), 'the cutaway\'s programs after its cut, before its picture');
  ok(/const k = one\(black\); await yieldTask\(/.test(F) && /const wt = one\(white\); await yieldTask\(/.test(F), 'a picture is several tasks');
  ok(!/SHOT_MODE/.test(F), 'no shot mode (it re-insets the canvas)');
  ok(/names\(\) \{ return tx\('readonly', s => s\.getAllKeys\(\)\)/.test(F), 'the store lists its names');
  // ---- THE USER'S RULES (9 Nov)
  {
    const iD = F.indexOf("discs.push(...heroDiscs(T, root))"), iW = F.indexOf("await warm('the pictures')"), iH = F.indexOf("shoot('hero'"), iO = F.indexOf('discsOff(discs);   // the other views'), iA = F.indexOf("shoot('above'");
    ok(iD > 0 && iD < iW && iW < iH && iH < iO && iO < iA && /if \(only\.includes\('hero'\)\) discs\.push/.test(F), 'RULE the spinning prop: the discs made before the warm, for the hero only, taken off before the next view');
    ok(/PD\.make\(T, pg, tmp, \[0, 0, 1\]\)/.test(F) && /dc\.update\(2400, 0, 1, 0\)/.test(F) && /for \(const m of real\) m\.visible = false;/.test(F), 'RULE the spinning prop: the game\'s disc at full weight, the blades hidden');
    ok(/room\.forEach\(\(l, i\) => \{ l\.intensity = roomI\[i\]; \}\);\n\s*discsOff\(discs\);/.test(F), 'RULE the spinning prop: put back in the finally');
    // R3 FREEZE (the box 10 Nov: the twin's first frame after the hold one 4482 ms task, 17 programs made in it): the
    // build-back's programs compiled in slices, after the room is put back and before the hold is lifted
    {
      const fin = F.slice(F.indexOf('} finally {', F.indexOf('async function draw(')));
      const iB = fin.indexOf('V.xray = xray0; U.build();'), iR = fin.indexOf('S.remove(lights);'), iV = fin.indexOf('for (const m of hid) m.visible = true;'),
        iC = fin.indexOf('await P.compileScreen(root, S); tm.backCompileMs'), iH = fin.indexOf('if (held) hold(false);');
      ok(iB > 0 && iR > iB && iV > iR && iC > iV && iH > iC && /if \(held && P\.compileScreen\) \{/.test(fin), 'R3 freeze: the build-back\'s programs are not compiled (sliced, the room put back) before the hold lifts');
    }
    ok(/const CUT_YAW = 50, CUT_EL = 15;/.test(F) && /camC = heroCam\(T, Fc, CUT_W \/ CUT_H, CUT_YAW, CUT_EL\)/.test(F) && /shoot\('cutaway', camC, CUT_W, CUT_H/.test(F), 'RULE the cutaway\'s eye: 50 round, 15 up');
    // CUT TAKES (11 Nov: list:5 / list:7's 10 Nov cutaways came out whole, the cut's programs made inside the picture's draw)
    {
      const iP = F.indexOf("let pre = peek(true); await yieldTask('the cutaway, a first small draw');"), iS = F.indexOf("await shoot('cutaway', camC");
      ok(iP > 0 && iP < iS && F.indexOf("await warm('the cutaway')") < iP, 'CUT TAKES: a small first draw of the cutaway, after its warm, before its picture');
      ok(/const whole = peek\(false\);/.test(F) && /R\.localClippingEnabled = clip;/.test(F) && /if \(opts\.checkCut != null \? opts\.checkCut : opts\.store === false\) \{/.test(F), 'CUT TAKES: the bake draws it whole too (the clipping off)');
      ok(/if \(d < CUT_MIN\) throw new Error\('the cutaway: the cut did not take/.test(F) && iS > F.indexOf('the cut did not take'), 'CUT TAKES: an uncut cutaway stops the fiche, before its picture');
      // CUT PINNED (11 Nov: the Metal Cessna's cut wiped by app.js applyBuildClip - a plane with a reference model mounted)
      ok(/const pinClip = \(n, planes, inter\) => \{\s*Object\.defineProperty\(n, 'clippingPlanes', \{[^\n]*set: \(\) => \{\} \}\);/.test(F) && !/\bn\.clippingPlanes = \[/.test(F) && (F.match(/pinClip\(n, \[p1/g) || []).length >= 3,
        'CUT PINNED: the cut\'s copies keep their planes (a write from outside ignored), every clip site through pinClip');
    }
    ok(/if \(name === 'hero'\) data\.heroWingY = wingLine\(m, w\);/.test(F), 'RULE the cutaway: the hero\'s wing line measured on its picture');
    ok(/const title = titleOf\(name, await baked\(\)/.test(FB) && /nmS = titleOf\(d\.name \|\| name, bakedIdx\)/.test(FB) && /g\.fillText\(titleOf\(d\.name/.test(FB), 'RULE the title: the draw, the board and the share all through titleOf');
    ok(!/flyDiy ·/.test(FB) && /g\.fillText\(sig\(\)/.test(FB) && /sg\.textContent = sig\(\)/.test(FB) && /GAME_NAMES\.game/.test(FB), 'RULE the signature: the game\'s name from its one place, on the board and the share');
    ok(/^\s*game:\s*'[^']+',/m.test(S.N), 'RULE the signature: 01_names.js holds the game\'s name');
    ok(/\.pfFrame \{[^}]*border:1px solid #[0-9a-f]{6};[^}]*border-radius:\d+px/.test(FB) && /fr\.appendChild\(top\)/.test(FB) && /g\.roundRect\(24, 24, Wd - 48, Ht - 48, 28\)/.test(FB) && /g\.stroke\(\);/.test(FB), 'RULE the frame: a thin rounded line, on the board and the share');
    { // ROWFIT (the 14:42 twin share 10 Nov: the water row ran over the engine's): a value keeps to its column - drawn on a
      // stub canvas (a glyph half its size wide), every piece inside maxW and inside the row's 44 px
      const m = FB.match(/const rowFit = \(v, x, y, maxW\) => \{[\s\S]*?\n    \};/); let fitOk = !!m && /rowFit\(String\(v\), 270 \+ col \* 450, 1300 \+ rw \* 44, col \? 260 : 230\)/.test(FB);
      if (fitOk) { try {
        const drawn = []; const g = { font: '', measureText: t => ({ width: String(t).length * (+(/(\d+)px/.exec(g.font) || [0, 30])[1]) * 0.5 }),
          fillText: (t, x, y) => drawn.push({ w: g.measureText(t).width, y }) };
        const rowFit = new Function('g', m[0] + '\nreturn rowFit;')(g);
        for (const [v, mw] of [['on water: see the hydroplane test', 230], ['1151 m', 230], ['sea level only — needs 1178 m', 260]]) {
          drawn.length = 0; rowFit(v, 270, 1300, mw);
          if (!drawn.length || drawn.some(d => d.w > mw + 0.5 || Math.abs(d.y - 1300) > 20)) fitOk = false; }
      } catch (e) { fitOk = false; } }
      ok(fitOk, 'ROWFIT the share\'s values keep to their column (smaller, then two lines)');
    }
    ok(/const p = cutFit\(heroBm, hr \?/.test(FB) && /if \(p\) g\.drawImage\(im, 60 \+ p\.x, 60 \+ p\.y, p\.w, p\.h\);/.test(FB) && /const p = cutFit\(hero, \{ x: 0, y: 0, w: hero\.offsetWidth, h: hh \}, c, cw, ch,/.test(FB) && !/cutPlace\(/.test(FB), 'RULE the cutaway (the user 10 Nov): placed where it fits by cutFit on the board and the share, never held under the wing');
  }
  // ---- R3: the doors
  ok(/window\.BENCH_CERTIFIED\(\); \} catch \(e\) \{\} \}\n[^\n]*\n\s*if \(!wasPassed && passed\(\) && window\.FICHE_BOARD\) \{ try \{ window\.FICHE_BOARD\.certified\(\); \} catch \(e\) \{\} \}/.test(BE), 'bench.js awards the fiche beside BENCH_CERTIFIED');
  ok(!/BENCH_CERTIFIED\s*=/.test(FB), 'the story\'s slot is not taken');
  ok(/PLANE_THUMB\.saved\(name\); \} catch \(e\) \{\}\n[^\n]*\n\s*try \{ if \(window\.FICHE_BOARD\) window\.FICHE_BOARD\.saved\(name\)/.test(G), 'garage.js: a save tells the fiche (an unsaved plane\'s waits for its name)');
  // WS-551-2 (A0, 23 Dec): THE GARAGE MENU'S FICHE (garage.js ficheMenu, pure, run here on its own): an official plane
  // opened untouched from the list opens the game's baked fiche; a saved plane opens its own when certified or kept;
  // greyed with its reason otherwise (a certificate that no longer holds said as such). And the doors: the baked key is
  // the list row on the stand's (listedRow, only while it is the plane opened), the click opens it through FICHE_BOARD.show
  {
    const m = /\n  const ficheMenu = (o => \{[\s\S]*?\n  \});\n/.exec(G);
    let fm = null; try { fm = m ? vm.runInNewContext('(' + m[1] + ')', {}) : null; } catch (e) { fm = null; }
    ok(typeof fm === 'function', 'garage.js: the menu fiche\'s rule (ficheMenu) is there and pure');
    if (typeof fm === 'function') {
      const at = o => fm(Object.assign({ door: true, slot: '', passed: false, stored: false, plaque: false, baked: null }, o));
      const r1 = at({ baked: 'list:7' });
      ok(r1.open === 'baked' && r1.key === 'list:7', 'MENU an official plane opened from the list: its Fiche opens the baked fiche (' + JSON.stringify(r1) + ')');
      ok(!!at({}).off && /Save it first/.test(at({}).off), 'MENU an unsaved build with no list row: greyed, "Save it first"');
      ok(at({ slot: 'Mine', passed: true }).open === 'mine' && at({ slot: 'Mine', stored: true }).open === 'mine', 'MENU a saved plane, certified or with a kept fiche: opens its own');
      ok(at({ slot: 'Mine', baked: 'list:7', passed: true }).open === 'mine', 'MENU a saved plane is the player\'s: its own fiche, never the baked one');
      ok(/Changed since its certificate/.test(at({ slot: 'Mine', plaque: true }).off || '') && /No airworthiness certificate/.test(at({ slot: 'Mine' }).off || ''),
        'MENU a certificate that no longer holds is said as such, not "no certificate"');
      ok(!!at({ door: false, baked: 'list:7' }).off, 'MENU greyed until the full-screen fiche (WS-550) is there');
    }
    ok(/row = listedRow && listedRow\.spec === spec \? listedRow\.row : null/.test(G), 'garage.js: the menu\'s baked key is the list row on the stand\'s, only while it is the plane opened');
    ok(/at\.open === 'baked' && !slotName && typeof FB\.show === 'function'\) FB\.show\(at\.key\)/.test(G), 'garage.js: the menu opens the baked fiche through the board\'s door');
  }
  // FLEET (13 Nov): Delete and Sell end in ONE door (garage.js forgetSlot), which forgets the fiche; the Fleet's tiles carry
  // the fiche's door (fleet_screen.js: a tile's Fiche opens FICHE_BOARD with the plane's own key)
  const FLT = rd('src/viewer/fleet_screen.js');
  ok((G.match(/window\.FICHE_BOARD\.forget\(n\)/g) || []).length === 1 && /const forgetSlot = n => \{[\s\S]{0,300}window\.FICHE_BOARD\.forget\(n\)/.test(G) &&
     /del: n => \{ forgetSlot\(n\);/.test(G) && /forgetSlot\(n\);\n      return r \|\| \{ ok: true \};/.test(G), 'garage.js: both deletes (Delete, Sell) forget the fiche, through forgetSlot');
  ok(/W\.FICHE_BOARD\.show\(t\.fiche\)/.test(FLT), 'fleet_screen.js: the Fleet\'s tiles carry the fiche\'s door');
  // WS-550 (the user, 23 Dec: "the fiche should be a full screen thing, not a tiny windowed thing"): the board covers the
  // screen (no longer a card: card_drag.js leaves it), Back first in its header and Escape close it; its line stays a card
  ok(!/\['#pfBoard'/.test(CD) && /\['#pfNote', 'ficheNote', ''\]/.test(CD), 'card_drag.js: the full-screen board is not a dragged card; its line still is');
  ok(/#pfBoard \{ position:fixed; inset:0;/.test(FB) && /class="pfHead"><button type="button" class="pfClose"/.test(FB) && /e\.key === 'Escape'\) \{ e\.stopPropagation\(\); e\.preventDefault\(\); close\(\);/.test(FB),
     'WS-550 the board is full screen, Back first in its header, Escape closes it');
  ok(/swipe = d => \{ const i = ids\.indexOf\(pageId\) \+ d;/.test(FB) && /html\.phone #pfBoard \.pfTabs \{ flex-wrap:nowrap; overflow-x:auto;/.test(FB) && /layout = \{ screen: 'phone', theme: 'cream'/.test(FB),
     'WS-550 the phone: the pages a sideways strip of tabs, a swipe turns them, FICHE_KIT\'s phone layout handed to every page');
  // WS-550 (the user, 23 Dec: "On the phone, all my fiches are greyed out. Why can't I get them for my planes?"): a tile's
  // Fiche is live for a certified plane with no fiche on this device, and its open draws it; greyed only without a certificate
  ok(/draw: mineFiches && !mineFiches\.has\(r\.slot\) && r\.cert === 'certified' && !r\.away \? r\.slot : null/.test(FLT) &&
     /if \(!t\.r\.cur && g && g\.fleetDo\) g\.fleetDo\.load\(t\.r\.slot\); W\.FICHE_BOARD\.drawOpen\(t\.r\.slot\);/.test(FLT) &&
     (FLT.match(/ficheBtn\(t, '(Open fiche|Fiche)'\)/g) || []).length === 2, 'WS-550 fleet_screen.js: a certified plane without a fiche here keeps a live Fiche (tile and peek), its open loads it and draws');
  ok(/'plane_fiche\.js', 'fiche_board\.js'/.test(B), 'build.js loads fiche_board.js after plane_fiche.js');
  ok(/navigator\.canShare\(\{ files: \[file\] \}\) && navigator\.share/.test(FB) && /a\.download = fname/.test(FB), 'the share: the device\'s sheet with the file, else a saved file');
  // the award in a stub page: timers by hand
  {
    const timers = []; let gens = 0, el = null;
    const node = () => ({ style: {}, hidden: false, appendChild() {}, prepend() {}, remove() {}, querySelector: () => null, addEventListener() {}, set innerHTML(v) {}, set textContent(v) {} });
    const D = { createElement: node, getElementById: id => (id === 'bAward' ? el : null), body: node(), head: node(), hidden: false };
    const sb = { cert: true, name: '', garage: true };
    const Wb = {
      FLYDIY_HOLDS: () => ({ inGarage: sb.garage, craftAway: false, holdRender: false, rollHold: false }),
      BENCH_STATE: () => ({ passed: sb.cert }), BENCH_FP: () => 'fp', CAGE_UI_SCENE: { parent: {} },
      GARAGE_SPEC: { name: () => sb.name, get: () => ({ a: 1 }) }, dispatchEvent() {},
      PLANE_FICHE: { get: () => Promise.resolve(null), generate: () => { gens++; return Promise.resolve({ name: sb.name, pics: {}, data: {} }); }, _hashOf: () => 'h', names: () => Promise.resolve([]) },
    };
    const ctx = { window: Wb, document: D, console, setTimeout: f => { timers.push(f); return timers.length; }, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, Promise, URL: {}, CustomEvent: function () {} };
    let FBapi = null;
    try { vm.runInNewContext(FB, ctx); FBapi = Wb.FICHE_BOARD; } catch (e) { fails.push('fiche_board.js does not load: ' + e.message); }
    if (FBapi) {
      const tick = async () => { const f = timers.shift(); if (f) f(); for (let i = 0; i < 4; i++) await new Promise(r => setImmediate(r)); };
      let guard = 0;
      FBapi.certified(); ok(gens === 0, 'the award: nothing drawn at the certificate\'s call');
      el = { hidden: false }; sb.name = 'Cubby'; await tick();
      ok(gens === 0 && FBapi.pending, 'the award: nothing drawn while the certificate\'s card is up');
      el.hidden = true; sb.name = ''; await tick();
      ok(gens === 0 && FBapi.pending, 'the award: an unsaved plane waits for its name');
      sb.name = 'Cubby'; FBapi.saved('Cubby'); guard = 0; while (timers.length && gens === 0 && guard++ < 20) await tick();
      ok(gens === 1 && !FBapi.pending, 'the award: one draw once the card is closed and the plane has a name');
      FBapi.saved('Cubby'); await tick(); ok(gens === 1, 'the award: a save without a pending award draws nothing');
      FBapi.certified(); sb.cert = false; guard = 0; while (timers.length && guard++ < 20) await tick();
      ok(gens === 1 && !FBapi.pending, 'the award: a certificate gone before the draw draws nothing');
      sb.cert = true; sb.garage = false; FBapi.certified(); await tick(); await tick();
      ok(gens === 1, 'the award: nothing drawn while the plane is out of the garage');
      sb.garage = true; guard = 0; while (timers.length && gens === 1 && guard++ < 20) await tick();
      ok(gens === 2, 'the award: drawn when it is back on the stand');
    }
  }
  // WS-550 in a stub page with a small DOM: a certified plane with NO stored fiche gets one on its first open
  {
    const mk = tag => {
      const e = { tagName: String(tag).toUpperCase(), children: [], className: '', id: '', hidden: false, style: {}, attrs: {}, _t: '', onclick: null,
        appendChild(c) { this.children.push(c); c.parent = this; return c; }, prepend(c) { this.children.unshift(c); return c; }, remove() {},
        addEventListener() {}, setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return this.attrs[k]; },
        get textContent() { return this._t + this.children.map(c => c.textContent).join(''); }, set textContent(v) { this._t = String(v); this.children = []; },
        get clientWidth() { return 360; }, classList: { contains: () => false },
        set innerHTML(v) { this.children = []; this._t = ''; for (const m of String(v).matchAll(/<(\w+)[^>]*?class="([^"]+)"[^>]*>(?:<\/\1>)?/g)) { const c = mk(m[1]); c.className = m[2]; this.appendChild(c); }
          for (const m of String(v).matchAll(/<div class="pfHead">(<button[^>]*>[^<]*<\/button>)?<b>/g)) { void m; const b = mk('b'); this.children[0] && this.children[0].appendChild(b); } },
        querySelector(sel) { const last = sel.trim().split(/\s+/).pop(), cls = last[0] === '.' ? last.slice(1) : null, tg = cls ? null : last.toUpperCase();
          const walk = n => { for (const c of n.children) { if (cls ? String(c.className).split(' ').includes(cls) : (/^\[/.test(last) ? false : c.tagName === tg)) return c; const r = walk(c); if (r) return r; } return null; };
          return walk(this); } };
      return e;
    };
    const body = mk('body'), head = mk('head');
    const D = { createElement: mk, getElementById: () => null, body, head, hidden: false, documentElement: { classList: { contains: () => false } } };
    const timers = [], store = {}, sb = { name: 'Other', cert: true, garage: true }; let gens = 0;
    const Wd = {
      FLYDIY_HOLDS: () => ({ inGarage: sb.garage, craftAway: false, holdRender: false, rollHold: false }),
      BENCH_STATE: () => ({ passed: sb.cert }), BENCH_FP: () => 'fp', CAGE_UI_SCENE: { parent: {} },
      GARAGE_SPEC: { name: () => sb.name, get: () => ({ a: 1 }) }, dispatchEvent() {}, addEventListener() {},
      PLANE_FICHE: { get: n => Promise.resolve(store[n] || null), names: () => Promise.resolve(Object.keys(store)), _hashOf: () => 'h', stale: () => null,
        generate: o => { gens++; const r = { name: o.name, hash: 'h', fp: 'fp', data: { name: o.name }, pics: {} }; store[o.name] = r; return Promise.resolve(r); } },
    };
    let clock = 1e6;
    const ctx = { window: Wd, document: D, console, setTimeout: f => { timers.push(f); return timers.length; }, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, Promise, URL: { revokeObjectURL() {} }, CustomEvent: function () {},
                  Date: { now: () => clock } };
    let A = null; try { vm.runInNewContext(FB, ctx); A = Wd.FICHE_BOARD; } catch (e) { fails.push('WS-550 fiche_board.js does not load in the small DOM: ' + e.message); }
    if (A && A.drawOpen) {
      const mounted = []; A.pages.add({ id: 'main', label: 'Main', mount: (sh, r) => { mounted.push(r.name); } });
      const settle = async () => { for (let i = 0; i < 6; i++) await new Promise(r => setImmediate(r)); };
      const tick = async () => { const f = timers.shift(); if (f) f(); await settle(); };
      const board = () => body.children.find(c => c.id === 'pfBoard');
      const msg = () => { const b = board(); const m = b && b.querySelector('.pfBody .pfMsg'); return m ? m.textContent : ''; };
      A.drawOpen('Cubby'); await settle();
      ok(board() && !board().hidden && gens === 0 && /(Drawing|Opening) the fiche of Cubby/.test(msg()), 'WS-550 the open: the board up at once on its "drawing" line, nothing drawn before the plane is on the stand (' + JSON.stringify(msg()) + ')');
      await tick(); await tick();
      ok(gens === 0 && A.waiting === 'Cubby', 'WS-550 the open: still waiting while the stand holds another plane');
      sb.name = 'Cubby'; let g = 0; while (timers.length && gens === 0 && g++ < 10) await tick(); await settle();
      ok(gens === 1 && store.Cubby && mounted.includes('Cubby') && !A.waiting, 'WS-550 a certified plane with no stored fiche gets one on open: drawn once, stored, shown on the board (' + gens + ' draws, shown ' + JSON.stringify(mounted) + ')');
      A.close(); A.drawOpen('Cubby'); g = 0; while (timers.length && g++ < 10) await tick(); await settle();
      ok(gens === 1, 'WS-550 its next open shows the stored fiche: no second draw (' + gens + ')');
      store.Cubby.hash = 'old'; store.Cubby.fp = 'old'; mounted.length = 0; A.close(); A.drawOpen('Cubby'); g = 0; while (timers.length && g++ < 10) await tick(); await settle();
      ok(gens === 1 && mounted.includes('Cubby') && !A.waiting, 'WS-550 an out-of-date stored fiche opens as it is, never redrawn by an open (the 7 Nov rule: Update is the player\'s)');
      A.close(); sb.name = 'Other'; A.drawOpen('Pipit'); await settle(); A.close(); g = 0; while (timers.length && g++ < 10) await tick(); sb.name = 'Pipit'; g = 0; while (timers.length && g++ < 10) await tick();
      ok(gens === 1 && !store.Pipit && !A.waiting, 'WS-550 closed before the draw starts: nothing is drawn');
      // (settled first: the stored-fiche read answers before the step's timer is queued - without it the loop found no timer
      // and the board still read its first line)
      sb.cert = false; A.drawOpen('Pipit'); await settle(); g = 0; while (timers.length && g++ < 30) { clock += 500; await tick(); }
      ok(gens === 1 && !store.Pipit && /certificate does not hold/.test(msg()), 'WS-550 its certificate not holding on the stand: nothing drawn, the board says why (' + JSON.stringify(msg()) + '; ' + g + ' ticks, waiting ' + JSON.stringify(A.waiting || null) + ')');
    } else if (A) fails.push('WS-550 FICHE_BOARD.drawOpen is missing');
  }
  // THE USER'S RULES, run: the board's helpers (the real baked index), the wing line on a known silhouette
  {
    const Wr = {}, ctx = { window: Wr, document: {}, console, setTimeout() {}, clearTimeout() {}, setInterval() {}, clearInterval() {}, Promise, URL: {}, GAME_NAMES: { game: 'Wingsmith' } };
    try { vm.runInNewContext(FB, ctx); } catch (e) {}
    const A = Wr.FICHE_BOARD, IDX = (S.IDX && S.IDX.fiches) || {};
    if (!A || !A.titleOf) fails.push('RULE the board\'s helpers are not there'); else {
      checks++;
      ok(A.titleOf('piperCub', IDX) === 'Piper Cub', 'RULE the title: the official Cub loaded from its file is "Piper Cub", not "piperCub" (' + A.titleOf('piperCub', IDX) + ')');
      ok(A.titleOf('Cubby', IDX) === 'Cubby' && A.titleOf('build', IDX) === 'build', 'RULE the title: a player\'s own name stays; a name two files share maps to neither');
      const L = (S.LISTS && S.LISTS.planes) || [], off = L.filter(p => ['reproduction', 'story', 'original'].includes(p.list) && p.thumb && IDX[p.thumb]);   // PLANE-LIST: the classes with fiches
      ok(off.length >= 5 && off.every(p => typeof IDX[p.thumb].file === 'string'), 'RULE the title: every baked official fiche names its file (' + off.length + ')');
      ok(A.sig() === 'Wingsmith · certified airworthy', 'RULE the signature: "' + A.sig() + '"');
      // the cutaway where it fits: a 20 x 10 area, a solid 6 x 4 cutaway; the hero a block somewhere in it
      const grid = (w, h, f) => { const a = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = f(x, y) ? 1 : 0; return { w, h, a }; };
      const C = grid(6, 4, () => true);
      const left = A.cutSpot(grid(20, 10, (x, y) => x < 12), C), right = A.cutSpot(grid(20, 10, (x, y) => x >= 8), C), bot = A.cutSpot(grid(20, 10, (x, y) => y >= 5), C);
      const full = A.cutSpot(grid(20, 10, (x, y) => !(x >= 3 && x < 9 && y >= 4 && y < 8)), C);
      ok(left.over === 0 && left.x >= 12 && left.y === 0, 'RULE the cutaway: the hero on the left -> top right, clear of it (' + JSON.stringify(left) + ')');
      ok(right.over === 0 && right.x + 6 <= 8, 'RULE the cutaway: the hero on the right -> the left, clear of it (' + JSON.stringify(right) + ')');
      ok(bot.over === 0 && bot.y + 4 <= 5 && bot.x === 14, 'RULE the cutaway: the hero low -> the top, a tie to the right (' + JSON.stringify(bot) + ')');
      ok(full.over === 0 && full.x === 3 && full.y === 4, 'RULE the cutaway: the one clear hole is found (' + JSON.stringify(full) + ')');
    }
  }
  // the pure parts, in a stub page
  const W = { BENCH_STATE: () => ({ passed: false }), BENCH_FP: () => 'fpA', GARAGE_SPEC: { get: () => ({ a: 1 }) } };
  let api = null;
  try { api = load(F, W); } catch (e) { fails.push('the file does not load: ' + e.message); return { fails, checks }; }
  // two pixels wide, two rows, rows bottom-up: the corner background; a solid red; half-covered white; background
  const k = [0, 0, 0, 255, 200, 0, 0, 255, 100, 100, 100, 255, 0, 0, 0, 255], wt = [255, 255, 255, 255, 200, 0, 0, 255, 227, 227, 227, 255, 255, 255, 255, 255];
  const m = api._matte(new Uint8Array(k), new Uint8Array(wt), 2, 2);
  ok(m.n === 2, 'the matte: two pixels of aeroplane');
  if (api._cutDiffers) {   // CUT TAKES: the check's measure
    const n = 200 * 160, a = new Uint8Array(n * 4), b = new Uint8Array(n * 4);
    ok(api._cutDiffers(a, b) === 0, 'CUT TAKES: two equal draws read as uncut');
    for (let i = 0; i < n * 0.05; i++) b[i * 4] = 200;
    ok(api._cutDiffers(a, b) >= api.CUT_MIN, 'CUT TAKES: a side opened (5% of the pixels) reads as cut');
  } else ok(false, 'CUT TAKES: no _cutDiffers');
  ok(m.d[4 * 0 + 3] > 120 && m.d[4 * 0 + 3] < 135 && m.d[0] > 190, 'the matte: top-left is the half-covered row-bottom-up pixel, its colour unmixed');
  ok(m.d[4 * 1 + 3] === 0 && m.d[4 * 3 + 3] === 255 && m.d[4 * 3] === 200, 'the matte: the solid pixel whole, the background out');
  let refused = null; try { refused = await api.award('x'); } catch (e) {}
  ok(refused && refused.refused === 'no certificate', 'no certificate: no fiche');
  const s = api.stale({ fp: 'fpOld', hash: api._hashOf({ a: 1 }) });
  ok(s.cert === true && s.paint === false, 'a lapsed certificate marks the fiche, it does not remove it');
  ok(api.stale({ fp: 'fpA', hash: 'other' }).paint === true, 'a repaint marks the fiche');
  {   // the wing line: 20 x 10, a wing tip in the right-hand band at rows 1-2, the fuselage low on the left (rows 6-8)
    const w = 20, h = 10, d = new Uint8ClampedArray(w * h * 4);
    const px = (x, y) => { d[(y * w + x) * 4 + 3] = 255; };
    for (let x = 17; x < 20; x++) { px(x, 1); px(x, 2); }
    for (let x = 0; x < 12; x++) for (let y = 6; y < 9; y++) px(x, y);
    const wl = api._wingLine({ d, x0: 0, y0: 1, x1: 19, y1: 8 }, w);
    ok(wl === +((2 - 1 + 1) / 8).toFixed(3), 'RULE the cutaway: the wing line is the right band\'s lowest row (' + wl + ')');
  }
  {   // FICHE-WATER (FLAGSHIP 10 Nov): a seaplane's take-off is its water run, never genTORunAt's land roll (the floats rolled
      // as wheels: 800-1557 m on every float card). numbers() itself, out of the file, in a stub page with a stub bench.
    const i0 = F.indexOf('  function numbers('), i1 = F.indexOf('\n  // ---- the draw', i0);
    let numbersOf = null; const cx = { JSON, Math, String }; cx.window = cx;
    try { numbersOf = vm.runInNewContext('(function () {\n' + F.slice(i0, i1) + '\nreturn numbers; })()', cx); }
    catch (e) { fails.push('FICHE-WATER: numbers() does not load: ' + e.message); }
    if (typeof numbersOf === 'function') {
      const Fx = { len: () => 1 }, sp = d => (d && d.specs) || {};
      cx.FLYDIY_POD = { shake: () => ({ empty: 600, mass: 820, TORun: 1151 }) };
      const at = (gear, hydro, cage) => { cx.BENCH_STATE = () => ({ results: hydro === undefined ? {} : { hydro } });
        return numbersOf({ gear: { type: gear }, cage: cage || {}, engines: [], cabin: {} }, Fx, 't'); };
      const land = at('tricycle'), none = at('floats'), hull = at('tricycle', undefined, { hullOn: 1 }),
            off = at('floats', { ok: true, verdict: 'LIFTS OFF THE WATER', lift: { t: 21, dist: 357, V: 25 } }),
            old = at('floats', { ok: true, verdict: 'LIFTS OFF THE WATER' }),
            stuck = at('floats', { ok: false, verdict: 'STUCK AT THE HUMP', lift: null }),
            stale = at('floats', { ok: true, stale: true, verdict: 'LIFTS OFF THE WATER', lift: { t: 21, dist: 357, V: 25 } });
      ok(sp(land).TORun === 1151 && !sp(land).TOWater, 'FICHE-WATER: a land build keeps its take-off run');
      ok(sp(none).TORun == null && sp(none).TOWater === 'see the hydroplane test', 'FICHE-WATER: floats, no hydroplane run: "see the hydroplane test", never the land roll');
      ok(sp(hull).TORun == null && sp(hull).TOWater === 'see the hydroplane test', 'FICHE-WATER: a hull is a seaplane too');
      ok(sp(off).TORun === 357 && sp(off).TOWater == null, 'FICHE-WATER: floats that lift off: the water distance');
      ok(sp(old).TORun == null && sp(old).TOWater === 'lifts off the water', 'FICHE-WATER: a save from before the lift numbers: the verdict, no number');
      ok(sp(stuck).TORun == null && sp(stuck).TOWater === 'stuck at the hump', 'FICHE-WATER: stuck at the hump: the verdict');
      ok(sp(stale).TORun == null && sp(stale).TOWater === 'see the hydroplane test', 'FICHE-WATER: a stale hydroplane result counts for nothing');
    }
    ok(/s\.TOWater \? 'on water: ' \+ s\.TOWater : num\(s\.TORun, 'm'\)/.test(FB), 'FICHE-WATER: the board prints the water row');
    ok(/lift: off \? \{ t: r\.lift\.t, dist: r\.lift\.dist, V: r\.lift\.V \} : null,/.test(BE), 'FICHE-WATER: the hydroplane verdict carries the lift-off as numbers');
  }
  {   // FLAPLESS-SAID (FLAGSHIP 13 Nov): a build genTrim could not land as built says so - the shakedown's landing key, the sheet's
      // rows, the fiche's words (numbers() on a stub sheet) and the board's rows
    ok(/if \(g\.landsFlapless\) L\.flapless = true;/.test(S.GB) && /if \(g\.apprTrimFail != null\) L\.trimFail = g\.apprTrimFail;/.test(S.GB) && /if \(Object\.keys\(L\)\.length\) out\.landing = L;/.test(S.GB),
      'FLAPLESS-SAID: the shakedown carries genTrim\'s landing verdict, and only when there is one');
    ok(/if \(Lg\.flapless\) R\('landing flaps'/.test(S.AP) && /if \(Lg\.trimFail != null\) R\('approach trim'/.test(S.AP), 'FLAPLESS-SAID: the shakedown sheet prints it');
    ok(/\.\.\.\(s\.landing \? \[\['lands', s\.landing\]\] : \[\]\)/.test(FB) && /\.\.\.\(s\.trimFail \? \[\['approach trim', s\.trimFail\]\] : \[\]\)/.test(FB), 'FLAPLESS-SAID: the fiche board prints it');
    const i0 = F.indexOf('  function numbers('), i1 = F.indexOf('\n  // ---- the draw', i0);
    let numbersOf = null; const cx = { JSON, Math, String }; cx.window = cx;
    try { numbersOf = vm.runInNewContext('(function () {\n' + F.slice(i0, i1) + '\nreturn numbers; })()', cx); } catch (e) { numbersOf = null; }
    if (typeof numbersOf === 'function') {
      const at = landing => { cx.FLYDIY_POD = { shake: () => Object.assign({ empty: 600, mass: 820, TORun: 300 }, landing ? { landing } : {}) }; cx.BENCH_STATE = () => ({ results: {} });
        const d = numbersOf({ gear: { type: 'tricycle' }, cage: {}, engines: [], cabin: {} }, { len: () => 1 }, 't'); return (d && d.specs) || {}; };
      const plain = at(null), none = at({ flapless: true, trimFail: 0.266 }), part = at({ partial: 0.6, full: 1 });
      ok(!plain.landing && !plain.trimFail, 'FLAPLESS-SAID: a build that lands as built says nothing');
      ok(/without its flap/.test(none.landing || '') && none.trimFail === 'out of reach', 'FLAPLESS-SAID: flapless + trim out of reach: both said on the fiche');
      ok(/^60 % flap/.test(part.landing || '') && !part.trimFail, 'FLAPLESS-SAID: a partial notch: its share said');
    } else fails.push('FLAPLESS-SAID: numbers() does not load');
  }
  // ---- THE PAGES (the registry, run on a stub page)
  {
    const Wp = {}, ctx = { window: Wp, document: {}, console, setTimeout() {}, clearTimeout() {}, setInterval() {}, clearInterval() {}, Promise, URL: {} };
    try { vm.runInNewContext(FB, ctx); } catch (e) {}
    const A = Wp.FICHE_BOARD, PG = A && A.pages;
    if (!PG) fails.push('PAGES the registry is not there'); else {
      const mnt = () => {};
      ok(PG.ids().join() === 'main,cutaway', 'PAGES Main and Cutaway are the board\'s own (' + PG.ids().join() + ')');
      PG.add({ id: 'zz', label: 'ZZ', mount: mnt }); PG.add({ id: 'log', label: 'Flight log', mount: mnt }); PG.add({ id: 'drag', label: 'Drag', mount: mnt, visible: () => false });
      PG.add({ id: 'mass', label: 'Mass', mount: mnt, visible: r => !!(r && r.m) }); PG.add({ id: 'physics', label: 'Physics', mount: mnt, visible: () => { throw new Error('x'); } });
      ok(PG.ids().join() === 'main,cutaway,mass,drag,physics,log,zz', 'PAGES the slot order, an unknown id at the end (' + PG.ids().join() + ')');
      ok(PG.add({ id: 'mass', label: 'Mass 2', mount: mnt, visible: () => true }) && PG.get('mass').label === 'Mass 2' && PG.ids().filter(i => i === 'mass').length === 1, 'PAGES the same id replaces the page');
      ok(!PG.add({ id: 'nomount' }) && !PG.get('nomount'), 'PAGES a page without a mount is refused');
      const sh = PG.shown({ pics: {} }, {});
      ok(!sh.includes('log') && !sh.includes('drag') && !sh.includes('physics') && sh.includes('mass') && sh.includes('zz') && sh[0] === 'main',
        'PAGES the hidden log, a page not visible and a page whose visible() throws get no button (' + sh.join() + ')');
      ok(!sh.includes('cutaway') && PG.shown({ pics: { cutaway: 'x' } }, {}).includes('cutaway'), 'PAGES Cutaway only with a baked cutaway');
      const br = A.bakedRec('list:7', { 'list:7': { name: 'Rufus', listFile: 'builds/rufus.json', pics: { hero: 'list_7/hero.webp' } } });
      ok(br && br.listRow === 'list:7' && br.listFile === 'builds/rufus.json' && br.pics.hero === 'media/fiches/list_7/hero.webp', 'PAGES the baked record carries listRow and listFile');
    }
    ok(/if \(!ids\.includes\(pageId\)\) pageId = ids\.includes\('main'\) \? 'main'/.test(FB), 'PAGES an open page no longer visible falls back to Main');
    ok(/return \{ spec, title, propOff, listFile: r\.listFile \|\| '', listRow: r\.listRow \|\| '', urlOf, layout \};/.test(FB) && /const p = pg\.mount\(sh, r, ctx\);/.test(FB), 'PAGES ctx goes whole to the page');
    // LISTED-1 (A0 27 Dec): matched on LIVE code only - a line's text after its '//' is a comment. The raw-text match passed for 24
    // days while b1d2216c5f had left `listed:` inside a line comment and GARAGE_SPEC.listed was undefined (fiche_board.js:375 skipped).
    const live = (src, re) => src.split('\n').some(l => { const m = re.exec(l); if (!m) return false; const c = l.indexOf('//'); return c < 0 || c > m.index; });
    ok(live(S.G, /listed: \(\) => \(listedRow && listedRow\.spec === spec \?/) && live(S.G, /listedRow = \{ file: p\.file, row: p\.thumb \|\| /), 'PAGES garage.js: the listed row only while the plane on the stand is the one opened from it (GARAGE_SPEC.listed live, not in a comment)');
    ok(/'plane_fiche\.js', 'fiche_board\.js', 'fiche_mass\.js'/.test(B), 'PAGES build.js loads fiche_mass.js after fiche_board.js');
  }
  // ---- THE MASS PAGE (fiche_mass.js) on the Cub
  if (S.M) {
    const m = { exports: {} };
    try { new Function('module', 'exports', S.M)(m, m.exports); } catch (e) { fails.push('MASS fiche_mass.js does not load: ' + e.message); }
    const FM = m.exports;
    let C = null, LB = null; try { C = require(path.join(ROOT, 'tools', 'flight_core.js')); LB = require(path.join(ROOT, 'tools', '_load_build.js')); } catch (e) {}
    if (FM.data && C && LB) {
      const spec = LB.gameSpecFull(JSON.parse(rd('builds/cub_2026-09-20_corrected.json'))).spec;
      let D = null; try { D = FM.data(spec, C); } catch (e) { fails.push('MASS the Cub could not be weighed: ' + e.message); }
      if (D) {
        const def = C.buildGen(JSON.parse(JSON.stringify(spec))), Lg = def.parts.ledger, sum = Object.values(Lg).reduce((a, e) => a + (e.mass > 0.05 ? e.mass : 0), 0);
        const kg = keys => D.rows.filter(r => keys.includes(r.key)).reduce((a, r) => a + r.kg, 0);
        ok(Math.abs(D.M - sum) < 0.5 && D.rows.every(r => typeof r.key === 'string' && typeof r.name === 'string' && r.cat && r.kg > 0 && isFinite(r.x) && typeof r.payload === 'boolean'),
          'MASS the rows add up to the ledger (' + D.M + ' of ' + sum.toFixed(2) + ' kg) in massproto\'s shape');
        ok(['engine', 'install', 'prop', 'mount'].every(k => D.rows.some(r => r.key === k)) && Math.abs(kg(['engine', 'install', 'prop', 'mount']) - Lg.engines.mass) < 0.1,
          'MASS the engine split: engine, installation, propeller, mount = the engine section');
        ok(D.rows.some(r => r.key === 'gearMain') && D.rows.some(r => r.key === 'gearAux' && r.name === 'Tail wheel') && Math.abs(kg(['gearMain', 'gearAux', 'floats']) - Lg.gear.mass) < 0.2,
          'MASS the gear split by its nodes: main gear and tail wheel = the gear section');
        ok(!D.rows.some(r => /Fittings|Engine & fuel/.test(r.name)) && !Object.values(FM.CAT).some(c => /Fittings|Engine & fuel/.test(c[0])), 'MASS no "Fittings", no "Engine & fuel"');
        ok(D.steps.length === 4 && D.steps[0][1].m < D.M && D.mtow > 0 && D.bal && isFinite(D.bal.npX) && D.seats === 2 && D.occKg === 80, 'MASS the walk, the maximum, the balance and the seats');
        const Sv = FM.svg(D, null), bx = Sv.box, P = Sv.placed;
        const out = P.filter(q => q.x < bx.x0 || q.x + q.w > bx.x1 || q.y < bx.y0 || q.y + q.h > bx.y1);
        let ov = 0; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = P[i], b = P[j]; if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) ov++; }
        ok(P.length === D.rows.filter(r => !r.payload).length && !out.length && !ov, 'MASS every part its callout, inside the frame, none over another (' + P.length + ' callouts, ' + out.length + ' out, ' + ov + ' over)');
        const empty = D.rows.filter(r => !r.payload).reduce((a, r) => a + r.kg, 0), full = Math.round(empty + D.fuelFull + 2 * 80);
        ok(Sv.weight.includes('>' + full + ' kg<') && /THE SEATS CHECK/.test(Sv.weight), 'MASS the seats check: full tanks + 80 kg a seat (' + full + ' kg for two)');
      }
    } else fails.push('MASS fiche_mass.js or the core is not there');
    for (const [k, e] of Object.entries((S.IDX && S.IDX.fiches) || {})) {
      const d = e && e.data && e.data.mass; if (!d) continue;
      checks++; if (!(Array.isArray(d.rows) && d.rows.length && Array.isArray(d.steps) && d.steps.length === 4 && d.mtow > 0 && d.bal && Array.isArray(d.xNodes))) fails.push('MASS the baked weights of ' + k + ' are not in the data\'s shape');
    }
  }
  // FIGURES-1 (the user 24 Dec through A0: "Add the price of the plane, its max speed and range in the details"): every plane of the
  // official list carries its figures on its baked fiche (fiche_bake.js --figures-only, off its card by the game's own functions), so
  // the Fleet's details never read "not flown yet" for a listed plane. A figure the core cannot give (a glider's top speed, the range
  // of a plane without fuel) stays null with its key written; the price always exists (the Market prices every ledger)
  {
    const IDX = (S.IDX && S.IDX.fiches) || {}, by = {}, gone = new Set(((S.LISTS && S.LISTS.planes) || []).filter(p => p && p.deleted).map(p => p.n)), none = [];
    for (const e of Object.values(IDX)) if (e && e.listRow) by[e.listRow] = e;
    // (25 Dec, A0: every plane a player can see - the beta's list and the normal game's other shown rows, garage.js planeLists - and the
    // fiche's fuel line is its card's: the Client Cub's said 21 L of an older bake beside its card's 45)
    const PC = ['reproduction', 'story', 'original', 'wip', 'boatlab'], offN = ((S.OFF && S.OFF.rows) || []).map(Number);
    const seen = offN.concat(((S.LISTS && S.LISTS.planes) || []).filter(p => p && PC.includes(p.list) && !p.lab && !p.rides && !offN.includes(p.n)).map(p => p.n));
    const fuelBad = [];
    for (const n of seen.filter(n => !gone.has(n))) {
      checks++; const e = by['list:' + n], d = e && e.data, sp = d && d.specs;
      if (!d || !sp || !('Vmax' in sp) || !('rangeKm' in sp) || d.price == null) none.push(n + (d && d.name ? ' ' + d.name : ' (no fiche)'));
      const card = e && S.FUEL ? S.FUEL[e.listFile] : undefined;
      if (d && card !== undefined && (d.fuelL || null) !== (card || null)) fuelBad.push(n + ' ' + (d.name || '') + ': fiche ' + d.fuelL + ' L, card ' + card + ' L');
    }
    if (fuelBad.length) fails.push('FIGURES the fiche\'s fuel is its card\'s (fiche_bake.js --fuel-only) - ' + fuelBad.join('; '));
    if (!(S.OFF && Array.isArray(S.OFF.rows) && S.OFF.rows.length)) fails.push('FIGURES the official list is not there');
    else if (none.length) fails.push('FIGURES every listed plane carries its figures (price, top speed, range) on its fiche - none on ' + none.join(', '));
  }
  return { fails, checks };
}
(async () => {
  const S = { F: rd('src/viewer/plane_fiche.js'), B: rd('tools/build.js'), FB: rd('src/viewer/fiche_board.js'), BE: rd('src/viewer/bench.js'),
              G: rd('src/viewer/garage.js'), CD: rd('src/viewer/card_drag.js'), N: rd('src/core/01_names.js'), M: rd('src/viewer/fiche_mass.js'),
              IDX: JSON.parse(rd('media/fiches/index.json')), LISTS: JSON.parse(rd('builds/lists/plane_lists.json')), OFF: JSON.parse(rd('builds/lists/official_planes.json')), FUEL: (() => { const o = {}, ix = JSON.parse(rd('media/fiches/index.json')).fiches || {}; for (const e of Object.values(ix)) if (e && e.listFile && fs.existsSync(path.join(ROOT, e.listFile))) { const t = JSON.parse(rd(e.listFile)), sp = t.spec || t; o[e.listFile] = (sp.fuel && sp.fuel.litres) || null; } return o; })(),
              GB: rd('src/core/64_gen_build.js'), AP: rd('src/viewer/app.js') };
  const F = S.F, FB = S.FB;
  const base = await run(S);
  if (!SELF) {
    for (const m of base.fails) console.log('  FAIL ' + m);
    console.log('  ' + base.checks + ' checks');
    console.log('GATE PLANEFICHE: ' + (base.fails.length ? 'FAIL (' + base.fails.length + ' of ' + base.checks + ')' : 'PASS'));
    process.exit(base.fails.length ? 1 : 0);
  }
  const BREAKS = [
    ['the inverse hero from below', F.replace('HERO_W / HERO_H, 38, 28)', 'HERO_W / HERO_H, 38, -28)')],
    ['the shader step dropped', F.replace('c.onBeforeCompile = m.onBeforeCompile; ', '')],
    ['a fiche without a certificate', F.replace("if (!st || !st.passed) return { refused: 'no certificate' };", '')],
    ['stored before it is drawn', F.replace("if (o.store !== false && rec.name) await tx", 'if (0) await tx')],
    ['a stale fiche removed', F.replace('if (!rec) return null;', "if (!rec) return null; tx('readwrite', s => s.delete(rec.name));")],
    ['the matte upside down', F.replace('const row = (h - 1 - y) * w * 4;', 'const row = y * w * 4;')],
    ['the target linear', F.replace('rt.isXRRenderTarget = true;', '')],
    ['the top view on the below lights', F.replace('false, CUT_STUDIO, F);   // its eye', 'false, STUDIO, F);   // its eye')],
    ['the room left dim', F.replace('room.forEach((l, i) => { l.intensity = roomI[i]; });', '')],
    ['the room at full on a top view', F.replace('room: 0.35', 'room: 1')],
    ['the frame check off', F.replace("if (m.edge) throw new Error('the ' + name + ' picture touches its frame');", '')],
    ['the file\'s name first', F.replace('numbers(spec, F, opts.title || opts.name)', 'numbers(spec, F)')],
  ].map(([n, f]) => [n, 'F', f]).concat([
    ['R3: the shed drawn under the studio', 'F', F.replace('hold(true); held = true;', 'held = true;')],
    ['R3: no programs before the pictures', 'F', F.replace("await warm('the pictures');", '')],
    ['R3: the cutaway uncompiled', 'F', F.replace("await warm('the cutaway');", '')],
    ['R3: one picture in one task', 'F', F.replace("const k = one(black); await yieldTask(name + ' on black');", 'const k = one(black);')],
    ['R3: the award drawn at the call', 'FB', FB.replace('function certified() { pending = true; if (!looking) looking = setTimeout(look, 1200); }', 'function certified() { pending = true; look(); }')],
    ['R3: the award over the certificate\'s card', 'FB', FB.replace("const aw = document.getElementById('bAward'); if (aw && !aw.hidden) return false;", '')],
    ['R3: drawn without its certificate', 'FB', FB.replace('if (!certNow()) { pending = false; return; }', '')],
    ['R3: a save draws', 'FB', FB.replace('function saved() { if (pending && !looking)', 'function saved() { pending = true; if (!looking)')],
    ['R3: drawn out of the garage', 'FB', FB.replace('if (H && (!H.inGarage || H.craftAway', 'if (H && (H.craftAway')],
    ['R3: the bench\'s call gone', 'BE', S.BE.replace('window.FICHE_BOARD.certified();', '0;')],
    ['RULE: the hero\'s blades still', 'F', F.replace("if (only.includes('hero')) discs.push(...heroDiscs(T, root));", '')],
    ['RULE: the disc left on for every view', 'F', F.replace('discsOff(discs);   // the other views', '//')],
    ['RULE: the cutaway from the old height', 'F', F.replace('CUT_YAW = 50, CUT_EL = 15', 'CUT_YAW = 50, CUT_EL = 28')],
    ['CUT TAKES: no first small draw', 'F', F.replace("let pre = peek(true); await yieldTask('the cutaway, a first small draw');", 'let pre = null;')],
    ['CUT TAKES: an uncut cutaway saved', 'F', F.replace("if (d < CUT_MIN) throw new Error('the cutaway: the cut did not take (", "if (d < CUT_MIN) console.warn('the cutaway: the cut did not take (")],
    ['CUT PINNED: a write from outside takes', 'F', F.replace("get: () => planes, set: () => {} });", "get: () => planes, set: v => { planes = v; } });")],
    ['RULE: no wing line', 'F', F.replace("if (name === 'hero') data.heroWingY = wingLine(m, w);", '')],
    ['RULE: the wing line from the left band', 'F', F.replace('xa = m.x1 - Math.max(1, Math.round(cw * WING_BAND)) + 1', 'xa = m.x0')],
    ['RULE: the file key as the title', 'FB', FB.replace('const title = titleOf(name, await baked().catch(() => ({})));', 'const title = label(name);')],
    ['RULE: titleOf a no-op', 'FB', FB.replace('if (b && b.file && b.file === k) return b.name || k;', '')],
    ['RULE: the old signature', 'FB', FB.replace("g.fillText(sig(), Wd - 70, 1556)", "g.fillText('flyDiy · certified airworthy', 2060, 1560)")],
    ['RULE: no game name in the table', 'N', S.N.replace(/^\s*game:.*\n/m, '')],
    ['RULE: no frame on the share', 'FB', FB.replace('if (g.roundRect) g.roundRect(24, 24, Wd - 48, Ht - 48, 28); else g.rect(24, 24, Wd - 48, Ht - 48);', '')],
    ['ROWFIT: a value drawn whole', 'FB', FB.replace("rowFit(String(v), 270 + col * 450, 1300 + rw * 44, col ? 260 : 230)", "g.fillText(v, 270 + col * 450, 1300 + rw * 44)")],
    ['ROWFIT: no two lines', 'FB', FB.replace("g.fillText(a, x, y - 11, maxW); g.fillText(ws.slice(i).join(' '), x, y + 13, maxW);", 'g.fillText(v, x, y);')],
    ['RULE: the cutaway blind to the hero', 'FB', FB.replace('o += hero.a[hr + i] * cut.a[cr + i];', 'o += 0;')],
    ['RULE: the cutaway always top right', 'FB', FB.replace('if (p) g.drawImage(im, 60 + p.x, 60 + p.y, p.w, p.h);', 'if (p) g.drawImage(im, 1560, 60, p.w, p.h);')],
    ['R3 freeze: no compile after the build-back', 'F', F.replace('await P.compileScreen(root, S); tm.backCompileMs', 'tm.backCompileMs')],
    ['R3 freeze: the compile after the hold lifts', 'F', F.replace(/(\s*if \(held && P\.compileScreen\) \{[\s\S]*?\n      \}\n)(\s*if \(held\) hold\(false\);)/, '$2$1')],
    ['FIGURES: a fiche\'s fuel from an older bake', 'IDX', (() => { const c = JSON.parse(JSON.stringify(S.IDX)), n = S.OFF.rows[0]; for (const e of Object.values(c.fiches || {})) if (e && e.listRow === 'list:' + n && e.data) e.data.fuelL = (e.data.fuelL || 0) + 21; return c; })()],
    ['FIGURES: a listed plane without its figures', 'IDX', (() => { const c = JSON.parse(JSON.stringify(S.IDX)), n = S.OFF.rows[0]; for (const e of Object.values(c.fiches || {})) if (e && e.listRow === 'list:' + n && e.data) { delete e.data.price; if (e.data.specs) delete e.data.specs.Vmax; } return c; })()],
    ['RULE: the shared index without files', 'IDX', JSON.parse(JSON.stringify(S.IDX, (k, v) => (k === 'file' ? undefined : v)))],
    ['FICHE-WATER: the land roll on floats', 'F', F.replace('data.specs.TORun = done && h.ok && h.lift ? h.lift.dist : null;', '')],
    ['FICHE-WATER: a hull on its land figure', 'F', F.replace(' || +(spec.cage && spec.cage.hullOn) > 0', '')],
    ['FICHE-WATER: the board prints the land figure', 'FB', FB.replace("s.TOWater ? 'on water: ' + s.TOWater : num(s.TORun, 'm')", "num(s.TORun, 'm')")],
    ['FICHE-WATER: no lift numbers', 'BE', S.BE.replace('lift: off ? { t: r.lift.t, dist: r.lift.dist, V: r.lift.V } : null,', '')],
    ['FLAPLESS-SAID: the shakedown keeps it quiet', 'GB', S.GB.replace('if (Object.keys(L).length) out.landing = L;', '')],
    ['FLAPLESS-SAID: the sheet does not print it', 'AP', S.AP.replace("if (Lg.flapless) R('landing flaps'", "if (0) R('landing flaps'")],
    ['FLAPLESS-SAID: the fiche drops the words', 'F', F.replace("if (s.landing.flapless) data.specs.landing = 'without its flap (the flap will not trim)';", '')],
    ['FLAPLESS-SAID: the board drops the rows', 'FB', FB.replace("...(s.landing ? [['lands', s.landing]] : []), ", '')],
    ['PAGES: the log shown', 'FB', FB.replace("hidden: p.hidden != null ? !!p.hidden : p.id === 'log'", 'hidden: !!p.hidden')],
    ['PAGES: an unknown id first', 'FB', FB.replace('return SLOTS.filter(i => k.includes(i)).concat(k.filter(i => !SLOTS.includes(i)));', 'return k.filter(i => !SLOTS.includes(i)).concat(SLOTS.filter(i => k.includes(i)));')],
    ['PAGES: a throwing visible() shows its button', 'FB', FB.replace('try { return !!p.visible(rec, ctx); } catch (e) { return false; }', 'try { return !!p.visible(rec, ctx); } catch (e) { return true; }')],
    ['PAGES: no fallback to Main', 'FB', FB.replace("if (!ids.includes(pageId)) pageId = ids.includes('main') ? 'main'", "if (0) pageId = ids.includes('main') ? 'main'")],
    // re-pinned (REDS 6 Dec): PHYSICS-AUDIT 1d (deb9c49a7, 24 Nov) wrapped the record in Object.assign(..., physicsAt)
    ['PAGES: the baked record without its row', 'FB', FB.replace("pics, listRow: key, listFile: b.listFile || '' },", 'pics },')],
    ['MASS: the engine in one piece', 'M', S.M.replace('if (eng > 0 && eng + inst + prop <= e.mass + 0.5) {', 'if (0) {')],
    ['MASS: the gear in one piece', 'M', S.M.replace("if (k === 'gear' && Array.isArray(e.nodeM) && e.nodeM.length) {", 'if (0) {')],
    ['MASS: the callouts not pushed apart', 'M', S.M.replace('if (hit(Pl[i], Pl[j])) { L2[i].th -= 0.012; L2[j].th += 0.012; moved = true; }', 'if (0) moved = true;')],
    ['MASS: the seats check without the fuel', 'M', S.M.replace('base = emptyKg + (D.fuelFull || 0)', 'base = emptyKg')],
    // LISTED-1: the exact 3 Dec slip - the property pushed back into the line comment before it
    ['LISTED: GARAGE_SPEC.listed inside a comment', 'G', S.G.replace(/(Fleet\))\n\s*\/\/ LISTED-1[\s\S]*?\n(\s*)(listed: \(\) =>)/, '$1 $3')],
    ['MENU: an official plane\'s fiche greyed', 'G', S.G.replace("if (o.baked) return { open: 'baked', key: o.baked, title: 'The fiche of this aeroplane' };", '')],
    ['MENU: a saved plane gets the baked fiche', 'G', S.G.replace("    if (o.slot) {\n      if (o.passed", "    if (o.slot && !o.baked) {\n      if (o.passed")],
    ['MENU: the old "no certificate" for a changed plane', 'G', S.G.replace("o.plaque ? 'Changed since its certificate: certify it again and its fiche is drawn' : ", '')],
  ]);
  let bad = 0;
  for (const [nm, k, f2] of BREAKS) { if (f2 === S[k]) { console.log('  selftest ' + nm + ': the break did not apply'); bad++; continue; } const r = await run(Object.assign({}, S, { [k]: f2 })); if (!r.fails.length) { console.log('  selftest ' + nm + ': NOT caught'); bad++; } }
  console.log('  selftest: ' + (BREAKS.length - bad) + ' of ' + BREAKS.length + ' caught');
  console.log('GATE PLANEFICHE: ' + (bad || base.fails.length ? 'FAIL' : 'PASS'));
  for (const m of base.fails) console.log('  FAIL ' + m);
  process.exit(bad || base.fails.length ? 1 : 0);
})().catch(e => { console.log('  FAIL the check itself threw: ' + (e && e.message)); console.log('GATE PLANEFICHE: FAIL (the check threw)'); process.exit(1); });
