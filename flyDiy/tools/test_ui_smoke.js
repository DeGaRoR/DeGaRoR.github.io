// Gate: the built artifact's UI block actually RUNS (not just parses).
// Catches unresolved identifiers, wrong call signatures, bad wiring —
// the class of bug node --check cannot see (e.g. the MODEL_OFF regression).
// Stubs: minimal DOM + THREE. The vendor (three.min.js) and render_world
// blocks are NOT executed — buildWorldScene is stubbed so the gate stays
// focused on core + models + app wiring. Runs setAircraft, the full loop
// path (script/sync/poseModel/hud) for 120 frames, then every button
// handler and the aircraft-change door (selAc, the garage build — the fleet
// keys it used to switch through retired with the fiches, 2026-09-05).
const fs = require('fs'), vm = require('vm'), path = require('path');
const { readGeo } = require('./_media_lib.js');   // G930: the geo bins are gzip on disk

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const blocks = [...html.matchAll(/<script(?: type="text\/x-flydiy")?>([\s\S]*?)<\/script>/g)].map(m => m[1]);   // G434.3: the inlined scripts are inert (text/x-flydiy) until the island loader promotes them
const pick = (marker, label) => {
  const b = blocks.find(x => x.includes(marker));
  if (!b) { console.log(`missing ${label} block (no "${marker}")`); console.log('GATE UISMOKE: FAIL'); process.exit(1); }
  return b;
};
const coreBlock = pick('function makePilot(', 'core');
// Model and prop payloads are <script src> refs since the multi-file artifact
// (2026-09-01), not inline blocks. The gate still tests the ARTIFACT: it first
// asserts the artifact references every published payload, then executes
// exactly those files — the same set the served page would fetch. (Before
// this, `pick('const MODEL_PA18')` quietly executed ONE payload: each rode in
// its own <script> block and only pa18's was ever found.)
const { MANIFEST } = require('./build.js');
const payloadFiles = MANIFEST.models.map(f => ['src/models', f])
  .concat(MANIFEST.props.map(f => ['src/props', f]));
for (const [sub, f] of payloadFiles)
  if (!html.includes(`src="${sub}/${f}?v=`)) {
    console.log(`artifact does not reference ${sub}/${f} — the publish list and the page disagree`);
    console.log('GATE UISMOKE: FAIL'); process.exit(1);
  }
const modelsBlock = payloadFiles.map(([sub, f]) =>
  fs.readFileSync(path.join(__dirname, '..', sub, f), 'utf8')).join('\n');
const appBlock = pick('function setAircraft', 'app');
const worldBootBlock = pick('FLYDIY_WORLD_COMPOSE = function', 'world boot');   // G999: the world's composition, ahead of app.js (which calls it when the promote did not)
// THE LOADING SCREEN (LOADING S1): boot.js is its own inline block, ahead of
// the vendor. It is executed here so the boot's step chain runs the way the
// browser runs it minus the waiting - this harness's setTimeout fires at
// once, so BOOT.run unrolls synchronously inside app.js's eval - and so
// the teardown is asserted on the real object, not a shim.
const bootBlock = pick('window.BOOT = B', 'boot');
// G2104 (MOBILE-GARAGE 1): `--phone` - the same smoke on the phone profile (UISMOKE-PHONE in run_gates). profile.js runs
// first, on ?profile=phone, ahead of the graphics menu and app.js, exactly as the page orders them; the boot must then
// be the garage's alone, and the gate ends after the phone's own checks (the flight half has no world to fly in)
const PHONE = process.argv.includes('--phone');
// G3791 (PHONE-TESTFLIGHT): `--phonefly` - the phone's TEST FLIGHT page (?profile=phone&testflight=1: profile.js's flight
// variant): the world's boot rows on the test field (no parked aeroplanes), the roll-out on the pilot as the boot lifts,
// the hand refused, and the way back to the shed is the garage page again (PROFILE.flyEnd). UISMOKE-PHONEFLY in run_gates
const PHONEFLY = process.argv.includes('--phonefly');
const profileBlock = pick('W.PROFILE = {', 'profile');
if (html.indexOf('window.BOOT = B') > html.indexOf('function makePilot('))
  throw new Error('boot.js must precede the core in index.html (the overlay speaks before the vendor parses)');
if (html.indexOf('id="boot"') < 0 || html.indexOf('id="boot"') > html.indexOf('<canvas id="c">'))
  throw new Error('#boot must be the first thing in <body>, ahead of the canvas');
// THE WELCOME'S MODE (G2213, WELCOME-MODES): the artifact's welcome.js block, run as the rigs run it (a driven browser, on
// localhost): no screen, nothing held - the island loader does not wait on FLYDIY_WELCOME - and FLYDIY_MODE 'sandbox'
// (implicitly: the page this gate smokes IS the sandbox). ?mode=sandbox on a real host is the same skip; the menu itself
// is GATE GFX's (welcome.js in a vm over a small DOM) and the stills' (tools/welcome_modes_shot.js)
{
  const welcomeBlock = pick('W.WELCOME = {', 'welcome');
  // a returning player's record (this harness has no WebGL2: the record says the gate was passed), so only the mode decides
  const seen = JSON.stringify({ gpu: '', preset: 'potato', tried: true });
  const run = (search, hostname, navigator) => {
    const box = { navigator, location: { search, hostname }, localStorage: { getItem: k => (k === 'flydiy.welcome' ? seen : null), setItem() {} },
      document: { createElement: () => { throw new Error('the welcome built a screen'); }, getElementById: () => null }, addEventListener() {} };
    box.window = box; vm.createContext(box); vm.runInContext(welcomeBlock, box, { filename: 'welcome.js' }); return box;
  };
  const rig = run('', 'localhost', { webdriver: true, userAgent: 'Mozilla/5.0 HeadlessChrome/141' });
  const pages = run('?mode=sandbox', 'degaror.github.io', { userAgent: 'Mozilla/5.0 Chrome/141' });
  if (rig.FLYDIY_MODE !== 'sandbox' || rig.FLYDIY_WELCOME || pages.FLYDIY_MODE !== 'sandbox' || pages.FLYDIY_WELCOME)
    throw new Error('the welcome block: a rig on localhost / ?mode=sandbox must skip every screen as the sandbox (' + rig.FLYDIY_MODE + ', ' + pages.FLYDIY_MODE + ')');
  console.log("the welcome: a rig on localhost and ?mode=sandbox skip every screen, FLYDIY_MODE 'sandbox', nothing held");
  // G2320 (CAREER-WIRE): ?career=1 IS THE DEV CAREER - the career mode for the page's game code (a rig, localhost, a real
  // host); a near miss (?career=10, ?career=0) is the sandbox. G2740 (CAREER-ON, the user 13 Oct): the career is READY -
  // ?mode=career boots the career, and the menu's New career / Continue choose it
  const nav = { userAgent: 'Mozilla/5.0 Chrome/141' };
  for (const [q, host, n, want] of [['?career=1', 'localhost', { webdriver: true, userAgent: 'HeadlessChrome/141' }, 'career'], ['?career=1', 'degaror.github.io', nav, 'career'],
                                     ['?audio=0&career=1&map=1', 'degaror.github.io', nav, 'career'], ['?career=10', 'localhost', nav, 'sandbox'], ['?career=0', 'localhost', nav, 'sandbox'],
                                     ['?mode=career', 'degaror.github.io', nav, 'career'], ['', 'localhost', nav, 'sandbox']]) {
    const b = run(q, host, n);
    if (b.FLYDIY_MODE !== want || b.FLYDIY_WELCOME) throw new Error('the welcome: ' + q + ' on ' + host + ' -> FLYDIY_MODE ' + b.FLYDIY_MODE + ', expected ' + want + ' with no screen');
    if (b.WELCOME.READY.career !== true) throw new Error("the welcome: the career is not READY (G2740 CAREER-ON: New career / Continue are live)");
    // G3360 (CAREERS): the career a load plays is FLYDIY_CAREER_ID - ?mode=career chooses one (the last played; none saved
    // here, so a new 'c' id); ?career=1 (the dev career) and the sandbox choose none
    const cid = b.FLYDIY_CAREER_ID, dev = /career=1(&|$)/.test(q);
    if (want === 'career' && !dev ? !/^c[0-9a-z]{1,16}$/.test(cid || '') : cid !== undefined)
      throw new Error('the welcome: ' + q + ' on ' + host + ' -> FLYDIY_CAREER_ID ' + cid + (want === 'career' && !dev ? ', expected a new career id' : ', expected none'));
  }
  console.log("the career flag: ?career=1 and ?mode=career -> FLYDIY_MODE 'career' (no screen); ?career=10 / ?career=0 -> the sandbox; the career READY (G2740); ?mode=career chooses a career (FLYDIY_CAREER_ID), ?career=1 none (G3360)");
}
// G2320 (CAREER-WIRE): NO CAREER CODE RUNS WITHOUT THE FLAG - in app.js, every call into the career's page half outside that
// half is guarded by CAREER_DEV (the half itself defines functions and the window.FLYDIY_CAREER door, under the flag)
{
  const app = pick('function setAircraft', 'app');
  const i0 = app.indexOf("G2320 (CAREER-WIRE): THE DEV CAREER'S PAGE HALF"), i1 = app.indexOf('window.FLYDIY_PLAYER = {', i0);
  if (i0 < 0 || i1 < 0) throw new Error("app.js: the dev career's page half is not where this gate reads it");
  const outside = (app.slice(0, i0) + app.slice(i1)).split('\n').filter(l => /\bcareer[A-Z]\w*\(/.test(l.replace(/\/\/.*$/, '')));
  const loose = outside.filter(l => !/CAREER_DEV/.test(l));
  if (loose.length) throw new Error('app.js calls the career outside the CAREER_DEV guard: ' + loose.map(l => l.trim().slice(0, 90)).join(' | '));
  // G2740 (CAREER-ON): the career is ?career=1 (the dev career, flydiy.career.dev) OR the welcome's choice (FLYDIY_MODE
  // 'career': the player's career); the sandbox keeps flydiy.player. G3360 (CAREERS): the player's career is the one the
  // welcome chose (FLYDIY_CAREER_ID: 'main' or a 'c' id, each flydiy.career.<id>; 'main' without one), ?career=1 'dev'
  if (!/const CAREER_DEVFLAG = \(\(\) => \{ try \{ return \/\[\?&\]career=1\(&\|\$\)\/\.test\(window\.location\.search/.test(app)) throw new Error('app.js: the dev flag is not ?career=1 alone');
  if (!/const CAREER_DEV = \(CAREER_DEVFLAG \|\| \(typeof window !== 'undefined' && window\.FLYDIY_MODE === 'career'\)\)/.test(app)) throw new Error("app.js: CAREER_DEV is not the dev flag or the welcome's career");
  if (!/const CAREER_PICK = \(\(\) => \{ try \{ const v = window\.FLYDIY_CAREER_ID; return typeof v === 'string' && \/\^\(main\|c\[0-9a-z\]\{1,16\}\)\$\/\.test\(v\) \? v : 'main'; \} catch \(e\) \{ return 'main'; \} \}\)\(\);/.test(app) ||
      !/const CAREER_ID = CAREER_DEVFLAG \? 'dev' : CAREER_PICK;/.test(app) || !/const PLAYER_KEY = CAREER_DEV \? careerKey\(CAREER_ID\) : 'flydiy\.player';/.test(app))
    throw new Error("app.js: the career's key is not flydiy.career.dev / the welcome's chosen id (main or a 'c' id, never 'dev'), or the sandbox's not flydiy.player");
  // the retired G2740 backup: a New career is a new id, nothing in app.js moves a career document aside
  if (/flydiy\.career\.fresh|PLAYER_KEY \+ '\.prev'/.test(app.replace(/\/\/[^\n]*/g, ''))) throw new Error('app.js: the retired fresh flag / .prev backup is still read');
  if (!/\nif \(CAREER_DEV\) window\.FLYDIY_CAREER = |  if \(CAREER_DEV\) window\.FLYDIY_CAREER = /.test(app)) throw new Error('app.js: window.FLYDIY_CAREER is not behind the flag');
  console.log('the career flag in app.js: ' + outside.length + ' calls into the career outside its page half, every one behind CAREER_DEV (?career=1 -> flydiy.career.dev; the welcome career -> flydiy.career.<FLYDIY_CAREER_ID>; the sandbox keeps flydiy.player)');
}
// G2260 (ECONOMY): THE WALLET ONLY IN A CAREER - in app.js every call into the economy outside its page half is guarded by
// CAREER_DEV (the half defines the functions and window.FLYDIY_ECON, under the flag); garage.js's save asks the page
// first, and the page's answer without the flag is '' (the sandbox saves exactly as before)
{
  const app = pick('function setAircraft', 'app'), gar = pick('function garageInit', 'garage');
  const i0 = app.indexOf("G2260 (ECONOMY): THE CAREER WALLET'S PAGE HALF"), i1 = app.indexOf('window.FLYDIY_PLAYER = {', i0);
  if (i0 < 0 || i1 < 0) throw new Error("app.js: the economy's page half is not where this gate reads it");
  const outside = (app.slice(0, i0) + app.slice(i1)).split('\n').filter(l => /\becon[A-Z]\w*\(/.test(l.replace(/\/\/.*$/, '')));
  const loose = outside.filter(l => !/CAREER_DEV/.test(l));
  if (loose.length) throw new Error('app.js calls the economy outside the CAREER_DEV guard: ' + loose.map(l => l.trim().slice(0, 90)).join(' | '));
  if (!/  if \(CAREER_DEV\) window\.FLYDIY_ECON = /.test(app)) throw new Error('app.js: window.FLYDIY_ECON is not behind the flag');
  if (!/canSave: \(name, isNew\) => \(CAREER_DEV \? econSaveWhy\(name, isNew\) : ''\)/.test(app)) throw new Error("app.js: the save's price door answers the sandbox");
  if (!/if \(api\.canSave\) \{ const why = api\.canSave\(name, !lsGet\(SLOT \+ name\)\); if \(why\) return void alert\(why\); \}/.test(gar)) throw new Error('garage.js: the save does not ask the page first');
  console.log('the wallet in app.js: ' + outside.length + ' calls into the economy outside its page half, every one behind CAREER_DEV; the save asks first (the sandbox: never)');
}
// G2742 (STORY-PAGE): THE STORY ONLY IN THE PLAYER'S CAREER - in app.js every call into the story (79_story.js) outside its
// page half is behind CAREER_DEV; the half itself is STORY_PAGE = CAREER_DEV && CAREER_ID not 'dev' (G3360: every player
// career, each its own story; the dev career ?career=1
// keeps none: every gate's fixture career stays rail-free), its doors (window.FLYDIY_STORY, the bench's hook) behind it
{
  const app = pick('function setAircraft', 'app');
  const i0 = app.indexOf("G2742-G2749 (STORY-PAGE): THE STORY'S PAGE HALF"), i1 = app.indexOf('window.FLYDIY_PLAYER = {', i0);
  if (i0 < 0 || i1 < 0) throw new Error("app.js: the story's page half is not where this gate reads it");
  const outside = (app.slice(0, i0) + app.slice(i1)).split('\n').filter(l => /\bstory[A-Z]\w*\(/.test(l.replace(/\/\/.*$/, '')));
  const loose = outside.filter(l => !/CAREER_DEV/.test(l));
  if (loose.length) throw new Error('app.js calls the story outside the CAREER_DEV guard: ' + loose.map(l => l.trim().slice(0, 90)).join(' | '));
  if (!/const STORY_PAGE = CAREER_DEV && CAREER_ID !== 'dev' && typeof storyNewCareer === 'function';/.test(app)) throw new Error("app.js: the story is not the player's careers' alone (STORY_PAGE: never the dev career)");
  const half = app.slice(i0, i1);
  if (!/  if \(STORY_PAGE\) window\.BENCH_CERTIFIED = storyCertified;/.test(half) || !/  if \(STORY_PAGE\) \{\n/.test(half)) throw new Error("app.js: the story's doors are not behind STORY_PAGE");
  console.log('the story in app.js: ' + outside.length + ' calls into the story outside its page half, every one behind CAREER_DEV; the half behind STORY_PAGE (the player\'s career; ?career=1 keeps none)');
}
// G2345 (FREIGHT-LOAD): THE LOADING VIEW ONLY UNDER ITS FLAGS - its page half is FREIGHT_PAGE = (CAREER_DEV || FREIGHT_DEV),
// FREIGHT_DEV ?freight=1 alone; its door, its entry's timer and the lazy view behind it; the stop record reads the
// accepted load inside the career's half; the view itself is a lazy file (never in the page's static tags)
{
  const app = pick('function setAircraft', 'app');
  if (!/const FREIGHT_DEV = \(\(\) => \{ try \{ return \/\[\?&\]freight=1\(&\|\$\)\/\.test\(window\.location\.search/.test(app)) throw new Error('app.js: FREIGHT_DEV is not ?freight=1 alone');
  if (!/const FREIGHT_PAGE = \(CAREER_DEV \|\| FREIGHT_DEV\) && typeof freightLoadNew === 'function';/.test(app)) throw new Error('app.js: the loading view\'s page half is not behind its flags');
  if (!/  if \(FREIGHT_PAGE\) window\.FLYDIY_FREIGHT = /.test(app) || !/  if \(FREIGHT_PAGE\) setInterval\(/.test(app)) throw new Error('app.js: window.FLYDIY_FREIGHT / the LOAD entry\'s timer are not behind the flags');
  const i0 = app.indexOf("G2320 (CAREER-WIRE): THE DEV CAREER'S PAGE HALF"), i1 = app.indexOf('window.FLYDIY_PLAYER = {', i0);
  const half = app.slice(i0, i1);
  if (!/items: typeof freightStopItems === 'function' \? freightStopItems\(d, flSlot\) : null,/.test(half)) throw new Error("app.js: the stop record does not carry the accepted load's items");
  if (!/res\.doc = freightLoadSettle\(res\.doc\)/.test(half)) throw new Error('app.js: a delivered load does not leave the record');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  if (/<script[^>]+src="[^"]*freight_load\.js/.test(html) || !/"freight_load":"src\/viewer\/freight_load\.js/.test(html)) throw new Error('index.html: the loading view is not a lazy file');
  console.log('the loading view in app.js: behind ?career=1 / ?freight=1 (FREIGHT_PAGE), the door and the entry with it; the stop carries the accepted items; freight_load.js lazy');
}
// G2400 (FREIGHT-STRAP): THE STRAPPED LOAD ONLY UNDER THE SAME FLAGS - its rig handle and its drawing's timer behind
// FREIGHT_PAGE; the masses go aboard at the roll-out (after the bench's fingerprint, before the flight's reset), the
// shed takes them off, the stop hands the next stage over; the drawing a lazy file (never a static tag)
{
  const app = pick('function setAircraft', 'app');
  if (!/  if \(FREIGHT_PAGE\) window\.FLYDIY_STRAP = /.test(app) || !/  if \(FREIGHT_PAGE\) setInterval\(\(\) => \{ try \{ if \(inGarage\) fsRigDue\(\); fsSync\(\); \} catch \(e\) \{\} \}, 700\);/.test(app)) throw new Error('app.js: window.FLYDIY_STRAP / the strap drawing\'s timer are not behind the flags');
  if (!/if \(!FREIGHT_PAGE \|\| !sim \|\| typeof sim\.setFreight !== 'function'\) return null;/.test(app)) throw new Error('app.js: the strap\'s masses are not behind the flags');
  const ro = app.slice(app.indexOf('function rollOutStand()'), app.indexOf('fullReset();', app.indexOf('function rollOutStand()')));
  if (!/BENCH_ROLLOUT[\s\S]*playerFlightStart\(\);[\s\S]*fsFlightStart\(\);/.test(ro)) throw new Error('app.js: the load does not go aboard at the roll-out, after the bench\'s fingerprint and before the reset');
  if (!/try \{ fsGarage\(\); \} catch \(e\) \{\}/.test(app)) throw new Error('app.js: the shed does not take the load off');
  if (!/if \(CAREER_DEV\) out\.freight = fsStop\(\);/.test(app)) throw new Error('app.js: the stop does not hand the next stage\'s load over');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  if (/<script[^>]+src="[^"]*freight_strap\.js/.test(html) || !/"freight_strap":"src\/viewer\/freight_strap\.js/.test(html)) throw new Error('index.html: the strap drawing is not a lazy file');
  console.log('the strapped load in app.js: behind ?career=1 / ?freight=1, aboard at the roll-out after the fingerprint, off in the shed, the stop\'s next stage; freight_strap.js lazy');
}
// THE MAP SCREEN'S ROWS (G2253, MAP-MENU; tools/_map_smoke.js): the sandbox shows no MAP entry without ?map=1, nothing of
// the screen loads before the entry is pressed, the screen's tabs / rows / cards over the contracts fixture, NOHOVER and R1
// on the new UI; --phone the phone's card and the sheet's gestures
try { for (const l of require('./_map_smoke.js')(html, PHONE)) console.log('map: ' + l); }
catch (e) { console.log(e && e.message || String(e)); console.log('GATE ' + (PHONE ? 'UISMOKE-PHONE' : 'UISMOKE') + ': FAIL'); process.exit(1); }

// ---- THE PANELS ARE PLACEABLE AND THEIR CONTROLS STILL PRESS (2026-09-04) --
// Chrome 148 retargets pointerup and the click after it to whatever element
// holds POINTER CAPTURE. flPlace used to capture on pointerdown, so every
// press on a ribbon button, the PFD's fold or the map's canvas became a click
// on the panel and the flight's left bar went dead with no error. The rule:
// the pointerdown handler takes no capture; the drag does, once the 4 px
// threshold has made it a drag. Pinned on the artifact's own text.
{
  const i0 = appBlock.indexOf('function flPlace(');
  const i1 = appBlock.indexOf('THE CROSSHAIR', i0);
  if (i0 < 0 || i1 < 0) throw new Error('flPlace is not where the rail expects it');
  const fp = appBlock.slice(i0, i1);
  const down = fp.slice(fp.indexOf('const down = kind =>'), fp.indexOf('if (handle) handle.addEventListener'));
  const move = fp.slice(fp.indexOf("addEventListener('pointermove'"), fp.indexOf("const up = e =>"));
  if (!down.length || !move.length) throw new Error('flPlace lost its down/move shape');
  if (/setPointerCapture\(e\.pointerId\)/.test(down))
    throw new Error('flPlace captures the pointer on pointerdown — the click after it lands on the panel, not the button');
  if (!/setPointerCapture|grab\(e\)/.test(move))
    throw new Error('flPlace never captures the pointer once dragging — a fast drag drops the panel');
}
// ...AND `hidden` HIDES THE TRACE. `#ui #telp` (two ids) sets display:flex,
// so the hide rule must carry two ids too, or the trace shows with `hidden`
// set — which is what "the trace cannot be hidden any more" was.
if (!html.includes('#ui #telp[hidden]'))
  throw new Error('flight.css: #telp[hidden] needs #ui in front of it, or #ui #telp{display:flex} wins');
// ...AND THE CONTROLS PANEL CLOSES (G200): #ctlPanel is a third top-level
// host with its own sheet, and its hide rule has to be in the artifact
if (!html.includes('#ctlPanel[hidden]'))
  throw new Error('controls.css: #ctlPanel[hidden] is missing — the mapping panel could not be closed');

// ---- THREE stub: chainable no-ops with just enough shape ----
function mkObj() {
  const o = {
    position: vec(), rotation: vec(), scale: vec(), children: [],
    // control surfaces turn as rigid meshes (G4.4), so a mesh needs one
    quaternion: { setFromAxisAngle() { return this; }, copy() { return this; },
                  multiply() { return this; } },
    matrix: { copy: () => {}, },
    visible: true, frustumCulled: true, matrixAutoUpdate: true,
    userData: {}, name: '', parent: null,   // (L40T, 1 Dec: every three Object3D has these - lightStandIns tags its group's userData.sig)
    add(c) { this.children.push(c); return this; },
    remove() {}, traverse(f) { f(o); this.children.forEach(c => f(c)); },
    lookAt() {},
  };
  return o;
}
function vec(x = 0, y = 0, z = 0) {
  return { x, y, z,
    set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; },
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; },
    // the free camera (DEVCAM, the test mode's eye - G760 walks it) moves by these
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; },
    addScaledVector(v, k) { this.x += v.x * k; this.y += v.y * k; this.z += v.z * k; return this; },
    crossVectors(a, b) {
      this.x = a.y*b.z - a.z*b.y; this.y = a.z*b.x - a.x*b.z; this.z = a.x*b.y - a.y*b.x;
      return this; } };
}
class BufferAttribute {
  constructor(arr, sz) { this.array = arr; this.itemSize = sz; this.needsUpdate = false; }
}
class BufferGeometry {
  constructor() { this.attributes = {}; }
  setAttribute(n, a) { this.attributes[n] = a; return this; }
  setIndex(a) { this.index = a; return this; }
  computeVertexNormals() {}
  rotateX() { return this; } translate() { return this; } dispose() {}
  setPosition() {}
  get parameters() { return {}; }
}
const geoLike = () => new BufferGeometry();
const THREE = {
  WebGLRenderer: class { constructor(){ this.shadowMap = {}; }
                         setPixelRatio() {} setSize() {} render() {} },
  Scene: class { constructor(){ this.children=[]; } add(){} remove(){} },
  Color: class { constructor(){} setHex(){return this;} lerp(){return this;} get r(){return 0;} get g(){return 0;} get b(){return 0;} },
  Vector2: class { constructor(x = 0, y = 0) { this.x = x; this.y = y; } },
  // WS-299: the gauge cull keeps one at module scope (app.js gcS) and measures each gauge's parts with it. The real
  // arithmetic, for a matrix that has elements; the stub's own matrices have none, and leave it where it is.
  Sphere: class { constructor(c, r = -1) { this.center = c || vec(); this.radius = r; this.center.length = function () { return Math.hypot(this.x, this.y, this.z); }; }
    copy(q) { this.center.copy(q.center); this.radius = q.radius; return this; }
    applyMatrix4(m) { const e = m && m.elements; if (!e) return this; const { x, y, z } = this.center;
      this.center.set(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
      this.radius *= Math.sqrt(Math.max(e[0] ** 2 + e[1] ** 2 + e[2] ** 2, e[4] ** 2 + e[5] ** 2 + e[6] ** 2, e[8] ** 2 + e[9] ** 2 + e[10] ** 2)); return this; } },
  // G79: the editor's click-to-select throws a ray into the build. Here there
  // is no build and no camera worth the name, so the ray hits nothing — which
  // is the honest stub: it proves the wiring is constructed and reached, and
  // claims nothing about what a ray would find.
  Raycaster: class { setFromCamera() {} intersectObject() { return []; } },
  Fog: class {},
  // A CAMERA HAS AN `up`. It never did here, and nothing asked until the
  // flight rebaseline gave the flight a camera: `level horizon`, off, rolls
  // the eye with the aeroplane, and that is written onto camera.up.
  PerspectiveCamera: class { constructor(){ this.position = vec(); this.up = vec(0, 1, 0);
    this.fov = 46; } lookAt(){} updateProjectionMatrix(){}
    getWorldDirection(v) { return v.set(0, 0, -1); } },   // the free camera seeds its pose from it (G760's test mode)
  Vector3: function(...a) { return vec(...a); },
  // A QUATERNION, because the cockpit's controls turn about two axes at once
  // (G240) and app.js composes them at module scope. As honest as the rest of
  // this stub: it constructs and chains, and claims nothing about the maths.
  Quaternion: class { constructor(){ this.x = 0; this.y = 0; this.z = 0; this.w = 1; }
                      setFromAxisAngle(){ return this; } multiply(){ return this; }
                      copy(){ return this; } setFromRotationMatrix(){ return this; }
                      setFromUnitVectors(){ return this; } invert(){ return this; } },
  Matrix4: class { makeBasis(){ return this; } setPosition(){ return this; }
                   makeScale(){ return this; } copy(){ return this; } },
  // the HEADCAM (the panel arc, session 4b) keeps a normal matrix at module
  // scope to walk the head's look into the world; it constructs, no more
  Matrix3: class { setFromMatrix4(){ return this; } getNormalMatrix(){ return this; } },
  PlaneGeometry: class extends BufferGeometry {
    constructor(w, h, sx = 1, sy = 1) {
      super();
      const n = (sx + 1) * (sy + 1), pos = new Float32Array(n * 3);
      this.attributes.position = Object.assign(new BufferAttribute(pos, 3), {
        count: n, getX: i => 0, getZ: i => 0, setY: () => {} });
    }
    setAttribute(n, a) { this.attributes[n] = a; return this; }
  },
  ConeGeometry: class extends BufferGeometry {},
  BoxGeometry: class extends BufferGeometry {},
  CylinderGeometry: class extends BufferGeometry {},
  Float32BufferAttribute: BufferAttribute,
  BufferAttribute,
  BufferGeometry,
  Mesh: class { constructor(g, m){ Object.assign(this, mkObj()); this.geometry = g || geoLike(); this.material = m; } },
  Group: class { constructor(){ Object.assign(this, mkObj()); } },
  LineSegments: class { constructor(g){ Object.assign(this, mkObj()); this.geometry = g; } },
  Points: class { constructor(g){ Object.assign(this, mkObj()); this.geometry = g; } },
  InstancedMesh: class { constructor(){ Object.assign(this, mkObj());
    this.instanceMatrix = { needsUpdate: false, clearUpdateRanges() {}, addUpdateRange() {} }; this.instanceColor = null; }
    setMatrixAt() {} setColorAt() {} },
  MeshLambertMaterial: class {}, MeshBasicMaterial: class {},
  // W18: the skin is PBR now. The stub takes the parameter object so the
  // roughness/metalness table is at least executed on the real material names.
  MeshStandardMaterial: class { constructor(o) { Object.assign(this, o); } },
  LineBasicMaterial: class {}, PointsMaterial: class {},
  HemisphereLight: class { constructor(){ Object.assign(this, mkObj()); } },
  // (L40T, 1 Dec: perf-lead-20's lightStandIns builds intensity-0 PointLight / SpotLight stand-ins at boot - the stub
  //  lacked both, so the smoke threw 'THREE.PointLight is not a constructor'; a SpotLight carries its .target)
  PointLight: class { constructor(){ Object.assign(this, mkObj()); } },
  SpotLight: class { constructor(){ Object.assign(this, mkObj()); this.target = mkObj(); } },
  // the studio's key light casts, so it carries a shadow camera the viewer
  // sizes to an aeroplane rather than to a world
  DirectionalLight: class { constructor(){ Object.assign(this, mkObj());
    this.castShadow = false;
    this.shadow = { mapSize: { set() {} }, camera: {} }; } },
  // the studio floor is a shadow catcher, and its dome is what the environment
  // is baked from. PMREMGenerator is deliberately ABSENT: app.js guards on it,
  // so leaving it out exercises the no-environment path headlessly.
  ShadowMaterial: class { constructor(o) { Object.assign(this, o || {}); } },
  SphereGeometry: class extends BufferGeometry {},
  BackSide: 1,
  // onLoad fires synchronously so the skin's texture-decode gate is exercised:
  // if it ever stops firing, the aircraft stays a wireframe forever
  TextureLoader: class { load(url, onLoad) { const t = { anisotropy: 0 };
    if (onLoad) onLoad(t); return t; } },
  // the garage's CG/NP labels are canvas sprites (G3.5b)
  CanvasTexture: class { constructor(c) { this.image = c; this.colorSpace = ''; }
    dispose() {} },
  SpriteMaterial: class { constructor(o) { Object.assign(this, o || {}); }
    dispose() {} },
  Sprite: class { constructor(m) { this.material = m; this.scale = { set() {} };
    this.position = { set() {} }; this.renderOrder = 0; } },
  DoubleSide: 2,
  SRGBColorSpace: 'srgb', LinearSRGBColorSpace: 'srgb-linear', NoColorSpace: '',
  ACESFilmicToneMapping: 0, PCFShadowMap: 0,
};

// ---- DOM stub ----
const handlers = {};
function el(id) {
  return {
    id,
    // A REAL `style` (the third fold). It was `{}`, which is fine for
    // `style.display = 'none'` and not for the custom properties the workshop
    // lays itself out with — the panel reports its width and body carries it
    // as `--ws-right`, and a stub with no setProperty cannot see that happen.
    style: (() => {
      const v = {};
      return { setProperty: (k, x) => { v[k] = x; },
               getPropertyValue: k => v[k] || '',
               removeProperty: k => { delete v[k]; } };
    })(),
    textContent: '', innerHTML: '', title: '', className: '',
    // A REAL classList (G86). It was three no-ops and a `false`, which was
    // fine while nothing the gate cared about was expressed as a class — and
    // then the WORKSHOP/FLIGHT mode became exactly that. A stub that always
    // answers "no" cannot tell a mode switch from a mode that never happened.
    classList: (() => {
      const set = new Set();
      return {
        add: (...c) => c.forEach(x => set.add(x)),
        remove: (...c) => c.forEach(x => set.delete(x)),
        contains: c => set.has(c),
        toggle: (c, on) => {
          const want = on === undefined ? !set.has(c) : !!on;
          if (want) set.add(c); else set.delete(c);
          return want;
        },
        get length() { return set.size; },
        toString: () => [...set].join(' '),
      };
    })(),
    addEventListener() {}, setPointerCapture() {}, appendChild() {},
    // A DOCUMENT HAS A TREE, AND A CONTROL HAS A VALUE (the flight
    // rebaseline). The flight layer builds its rail and its flyouts by
    // walking one and reading the other — a stub that answers neither does
    // not test a narrower app, it tests a different one. Same argument the
    // `body`, `style` and `classList` folds above each make in turn; each of
    // them was added the first time the real UI needed the real thing.
    // querySelector answers with an ELEMENT, not with null: the rail writes
    // its label into the span it just put into its own innerHTML, and a stub
    // that says "no such child" of markup it was handed a moment ago is
    // modelling a document that forgets.
    querySelector: () => el(id + ' >'), querySelectorAll: () => [],
    closest: () => null,
    children: [], childNodes: [], firstChild: null,
    parentElement: null, nextSibling: null,
    removeChild() {}, insertBefore() {}, remove() {},
    dataset: {}, options: [], selectedIndex: -1, checked: false,
    hidden: false, disabled: false, type: '', value: '',
    offsetWidth: 0, offsetHeight: 0,
    getBoundingClientRect: () => ({ left: 0, right: 0, top: 0, bottom: 0,
                                    width: 0, height: 0 }),
    getContext: () => new Proxy({}, { get: () => () => {} }),
    width: 460, height: 180,
    set onclick(f) { handlers[id] = f; }, get onclick() { return handlers[id]; },
    set onchange(f) { handlers[id] = f; }, get onchange() { return handlers[id]; },
  };
}
const els = {};
const routeFetched = [];   // G3070: the drawing's file, each time route_lazy.js asked for it
let ceN = 0;
let rafCb = null, rafCount = 0;
const sandbox = {
  console, window: { innerWidth: 390, innerHeight: 800, devicePixelRatio: 2,
                     addEventListener() {} },
  // A DOCUMENT HAS A BODY. It never did here, and app.js never asked — until
  // G77.1 put the editor's width classes on it, because the CANVAS has to move
  // with the panel and the canvas is not inside #ui. A stub that is missing a
  // thing every real document has does not test a narrower app, it tests a
  // different one.
  document: { getElementById: id => (els[id] = els[id] || el(id)),
              createElement: () => el('_ce' + (++ceN)),
              querySelector: () => null, querySelectorAll: () => [],
              // the DEVCAM (W0c) and the HEADCAM (the panel arc) listen for
              // pointerlockerror on the document, as a real one allows
              addEventListener() {},
              get body() { return (els.__body = els.__body || el('body')); } },
  requestAnimationFrame: cb => { rafCb = cb; rafCount++; },
  // timers fire immediately: the point of this gate is to EXECUTE the deferred
  // path (the boot-splash teardown), not to model the event loop
  setTimeout: cb => { cb(); return 0; },
  clearTimeout() {},
  atob: s => Buffer.from(s, 'base64').toString('binary'),
  THREE, Buffer,
  // The RENDER block (garage.js) is deliberately not executed here, so
  // `garageInit` would be undefined and app.js would skip the whole GARAGE
  // BRIDGE. Stubbing it captures the api object instead, which both keeps the
  // bridge on the executed path and lets this gate drive the load test the way
  // the panel does. If the bridge's shape ever changes, this notices.
  garageInit: api => { sandbox.garageApi = api; },
  // ...and the ENGINEERING BENCH bridge the same way (G64). src/viewer/bench.js
  // is not in the executed block either, so capturing the api is what keeps
  // app.js's benchInit call on the executed path AND lets this gate drive a
  // live test the way the bench does. If the bridge's shape changes, this
  // notices.
  benchInit: api => { sandbox.benchApi = api; },
  // ...and THE EDITOR PANEL bridge (G77), for the same reason: src/viewer/
  // editor.js is in the RENDER block, which is not executed here, so without
  // this stub app.js would skip the whole editorInit call and the bridge would
  // never be on the executed path at all.
  editorInit: api => { sandbox.editorApi = api; },
};
sandbox.window.document = sandbox.document;
// THE GEOMETRY IS EXTERNAL (2026-09-01): payloads name .bin files under
// media/geo/ and the app fetches them through window.ASSET_FETCH. The
// browser's lives in src/viewer/assets.js (RENDER block, not executed here);
// this harness answers the same contract with fs, so the aircraft switches
// below exercise the real decode+skin path against the same bytes the page
// would fetch.
sandbox.window.ASSET_FETCH = url => {
  try {
    return Promise.resolve(readGeo(url.split('?')[0]));   // gunzips the .gz.bin transport, as assets.js does
  } catch (e) { return Promise.reject(e); }
};
vm.createContext(sandbox);

const frames = n => { for (let i = 0; i < n && rafCb; i++) { const cb = rafCb; rafCb = null; cb(); } };
// ---- G2690 HANGAR-STORAGE: THE PAGE'S STORAGE DOORS AND THE PANEL (both profiles) --------------------------------------
// FLYDIY_STORE on this page (app.js): the view of `here`'s building, the ONE move written to the document (a refusal with
// its reason), a Fly's start per kind; storage_ui.js run from its own source over a small DOM: opened from the shelf's
// #gStore, a card TAPPED then a column tapped (the phone's way) moves it, a card DROPPED on a slot moves it there, Fly asks
// first; on the phone (no world) Fly is refused with its reason and the button is off; on the desktop the confirmed Fly
// rolls out through the garage's own roll-out - inside -> the lined-up start, no door shot.
function storageChecks() {
  const W = sandbox.window, PL = W.FLYDIY_PLAYER, S = W.FLYDIY_STORE;
  if (!S || ['view', 'move', 'fly', 'flyStart', 'card', 'workOn', 'where'].some(k => typeof S[k] !== 'function')) throw new Error('FLYDIY_STORE is missing its doors (G2690)');
  const d0 = PL.doc();
  const doc = JSON.parse(JSON.stringify(d0));
  const foot = { half: 5.4, fwd: 1.3, aft: 5.5, h: 2.0 };
  doc.fleet = { Cub: { hangar: null, aero: 'HOME', kind: 'outside', slot: 0, foot }, Jodel: { hangar: 'HOME', aero: 'HOME', kind: 'long', foot },
                Twin: { hangar: 'HOME', aero: 'HOME', kind: 'inside', slot: 0, foot } };
  PL.set(doc);
  const v = S.view();
  if (!v || v.hangar !== 'HOME' || v.inside.N !== 2 || v.inside.slots[0] !== 'Twin' || v.outside.slots[0] !== 'Cub' || v.long.join() !== 'Jodel')
    throw new Error('the storage view of HOME: ' + JSON.stringify(v));
  const r0 = S.move('Jodel', { kind: 'inside', slot: 0 });
  if (r0.ok || !/taken/.test(r0.why)) throw new Error('a move onto a taken inside slot was not refused with its reason: ' + JSON.stringify(r0));
  if (S.flyStart('Twin').start !== 'lineup' || S.flyStart('Cub').start !== 'stand' || S.flyStart('Jodel').ok) throw new Error('the Fly starts per kind: ' + ['Twin', 'Cub', 'Jodel'].map(n => JSON.stringify(S.flyStart(n))).join(' '));
  // THE PANEL over a small DOM
  const all = [];
  const cls = e => ({ add: (...c) => { for (const x of c) if (!cls.has(e, x)) e.className = (e.className + ' ' + x).trim(); }, remove: (...c) => { e.className = e.className.split(/\s+/).filter(x => !c.includes(x)).join(' '); },
    contains: x => cls.has(e, x), toggle: (x, on) => { if (on === undefined ? !cls.has(e, x) : on) e.classList.add(x); else e.classList.remove(x); } });
  cls.has = (e, x) => (' ' + e.className + ' ').includes(' ' + x + ' ');
  const match = (e, sel) => sel[0] === '#' ? e.id === sel.slice(1) : sel[0] === '.' ? cls.has(e, sel.slice(1)) : e.tagName === sel.toUpperCase();
  const mk = tag => {
    const e = { tagName: String(tag).toUpperCase(), id: '', children: [], parentNode: null, className: '', dataset: {}, style: {}, attrs: {}, on: {}, hidden: false, disabled: false, title: '', type: '', tabIndex: 0, _t: '',
      get textContent() { return this._t + this.children.map(c => c.textContent).join(''); }, set textContent(x) { this._t = String(x); this.children = []; },
      set innerHTML(x) { this.children = []; this._t = ''; }, get innerHTML() { return ''; },
      setAttribute(k, v2) { this.attrs[k] = v2; }, getAttribute(k) { return this.attrs[k]; },
      addEventListener(k, f) { (this.on[k] || (this.on[k] = [])).push(f); },
      appendChild(c) { c.parentNode = this; this.children.push(c); return c; },
      querySelectorAll(sel) { const out = []; const w = n => { for (const c of n.children) { if (match(c, sel)) out.push(c); w(c); } }; w(this); return out; },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      closest(sel) { let n = this; while (n) { if (match(n, sel)) return n; n = n.parentNode; } return null; },
      getContext: () => null, fire(k, ev) { const E = Object.assign({ target: this, preventDefault() {}, stopPropagation() { E.stopped = true; } }, ev || {}); let n = this; while (n && !E.stopped) { for (const f of (n.on[k] || [])) f(E); n = n.parentNode; } return E; } };
    e.classList = cls(e); all.push(e); return e;
  };
  const body = mk('body'), head = mk('head');
  const shelfBtn = mk('button'); shelfBtn.id = 'gStore'; body.appendChild(shelfBtn);
  const doc2 = { readyState: 'complete', body, head, createElement: mk, createTextNode: t => { const n = mk('#text'); n._t = String(t); return n; },
                 getElementById: id => body.querySelectorAll('#' + id)[0] || null, addEventListener() {} };
  const ctx = { window: W, document: doc2, getComputedStyle: () => ({ getPropertyValue: () => '' }), confirm: () => true, console };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'storage_ui.js'), 'utf8'), ctx, { filename: 'storage_ui.js' });
  if (!W.STORAGE_UI) throw new Error('storage_ui.js published no STORAGE_UI');
  // WS-551 PARKED (the user 23 Dec: "Get rid of storage for now (that functionality is dead) and export all"): the core's
  // moves above still hold (the game's own hangar placement); the PANEL is parked - no button binds, open() refuses. The
  // panel's rows below stay for the day STORAGE_PARKED goes back to false
  if (W.STORAGE_UI.parked) {
    shelfBtn.fire('click');
    if (body.querySelector('#hsStore')) throw new Error('storage is parked (WS-551), but a #gStore click opened the panel');
    if (W.STORAGE_UI.open() !== null || body.querySelector('#hsStore')) throw new Error('storage is parked (WS-551), but STORAGE_UI.open() opened the panel');
    PL.set(d0);
    console.log('STORAGE: the view (inside 1/2, outside 1/6, long-term 1) and a refusal with its reason; the panel PARKED (WS-551): no button binds, open() refuses');
    return;
  }
  shelfBtn.fire('click');
  const root = body.querySelector('#hsStore');
  if (!root || root.hidden) throw new Error('#gStore did not open the storage panel');
  const cardOf = n => root.querySelectorAll('.hsCard').find(c => c.dataset.name === n);
  const colOf = k => root.querySelectorAll('.hsCol').find(c => c.dataset.col === k);
  const heads = root.querySelectorAll('.hsColH').map(h => h.textContent).join(' | ');
  if (!/inside1\/2/.test(heads.replace(/\s/g, '')) || !/outside1\/6/.test(heads.replace(/\s/g, '')) || !/long-term1/.test(heads.replace(/\s/g, '')))
    throw new Error('the panel\'s columns: ' + heads);
  // the phone's way: tap the card, then the column
  cardOf('Cub').fire('click');
  colOf('long').fire('click');
  if (S.where('Cub').kind !== 'long') throw new Error('tap a card, then a column: the Cub is ' + JSON.stringify(S.where('Cub')));
  // drag and drop onto a numbered slot
  const slot1 = root.querySelectorAll('.hsSlot').find(e => e.dataset.slot === '1' && e.parentNode && e.parentNode.dataset.col === 'inside');
  slot1.fire('drop', { dataTransfer: { getData: () => 'Jodel' } });
  if (S.where('Jodel').kind !== 'inside' || S.where('Jodel').slot !== 1) throw new Error('a drop on inside slot 2: the Jodel is ' + JSON.stringify(S.where('Jodel')));
  const msg = root.querySelector('.hsMsg').textContent;
  // a long-term card has no Fly; a shown one asks first
  if (cardOf('Cub').querySelector('.hsFly')) throw new Error('a long-term card offers Fly');
  const fb = cardOf('Twin').querySelector('.hsFly');
  if (!fb) throw new Error('an inside card offers no Fly');
  const flown = [];
  const keepFly = S.fly;
  if (PHONE) {
    if (!fb.disabled || S.canFly() || S.fly('Twin').ok) throw new Error('the phone garage offers Fly (no world to fly in)');
    PL.set(d0);
    console.log('STORAGE (phone): the view (inside 1/2, outside 1/6, long-term 1), a refusal with its reason, tap-then-column and a drop moved the aeroplanes (' + msg + '); Fly off');
    return;
  }
  // the desktop: the confirmed Fly rolls out through the garage's own roll-out, lined up (no door shot)
  let onStand = null;
  const keepG = W.GARAGE_SPEC;
  W.GARAGE_SPEC = Object.assign({}, keepG || {}, { name: () => onStand, open: n => { onStand = n; } });
  try {
    handlers['selAc']({ target: { value: 'gen' } });
    fb.fire('click');
    const ask = root.querySelector('.hsAsk');
    if (!ask || ask.hidden || !/lined up/.test(ask.textContent)) throw new Error('Fly did not ask first, saying where it starts: ' + (ask && ask.textContent));
    S.fly = n => { flown.push(n); return keepFly(n); };
    root.querySelector('.hsGo').fire('click');
    frames(10);
    const st = S.start();
    if (flown.join() !== 'Twin' || !st || st.start !== 'lineup' || onStand !== 'Twin' || sandbox.garageApi.inGarage())
      throw new Error('the confirmed Fly: flown ' + flown.join() + ', start ' + JSON.stringify(st) + ', on the stand ' + onStand + ', in the garage ' + sandbox.garageApi.inGarage());
    if (S.where('Twin').kind !== 'inside') throw new Error('flying from inside moved the Twin in the document: ' + JSON.stringify(S.where('Twin')));
    const trip = (W.FLYDIY_TRIPS || []).filter(t => t && t.kind === 'rollout').pop();
    if (trip && trip.anim && !/away|none|cannot/.test(trip.anim)) throw new Error('an inside Fly played the door shot: ' + trip.anim);
  } finally { S.fly = keepFly; W.GARAGE_SPEC = keepG; handlers['selAc']({ target: { value: 'gen' } }); PL.set(d0); }
  const anim = (W.FLYDIY_TRIPS || []).filter(t => t && t.kind === 'rollout').map(t => t.anim).pop() || 'no roll-out screen in this harness';
  console.log('STORAGE: the view (inside 1/2, outside 1/6, long-term 1), a refusal with its reason, tap-then-column and a drop moved the aeroplanes (' + msg + '); Fly asked, then rolled out lined up (' + anim + ')');
}
// ---- G2104: THE PHONE PROFILE'S OWN CHECKS (UISMOKE-PHONE) -------------------------------------------------------------
// The boot above ran the garage alone; here: nothing of the world or the flight was made, the roll-out is refused, the
// picture is the lightest preset, and phone.css is the phone's alone, selector by selector (the desktop's pixels cannot
// move through it). phone.js needs a laid-out document (the knob reads the scale's box) - tools/phone_still.js --checks
// drives it with real touch events in a real browser.
// G3791: THE PHONE'S TEST FLIGHT PAGE - out on the test field on the pilot as the boot lifted, the bench's arming, the hand
// refused, and the shed's button reloads the garage page (the intent gone, ?testflight=1 dropped)
function phoneFlyChecks() {
  const W = sandbox.window, G = sandbox.garageApi, P = W.FLIGHT_PROBE;
  if (!W.FLYDIY_PHONE_FLY || !W.FLYDIY_PHONE_FLY.started) throw new Error('the phone test flight did not start as the boot lifted (' + JSON.stringify(W.FLYDIY_PHONE_FLY) + ')');
  frames(10);
  if (G.inGarage()) throw new Error('the phone test flight is still in the garage after its start');
  const wd = P && P.world && P.world();
  // (LAB WATER 59a9e51c6, WS-476, the user 22 Dec: the flat field carries the Lab's water lane SEA beside HOME; GATE
  // TESTFIELD pins the same registry, HOME then SEA (kind water), and nothing else)
  const ids = wd && (wd.aerodromes || []).map(a => a && a.id).join(',');
  const sea = wd && (wd.aerodromes || [])[1];
  if (!wd || wd.flat !== true || ids !== 'HOME,SEA' || !sea || sea.kind !== 'water') throw new Error('the phone test flight is not on the test field (flat ' + (wd && wd.flat) + ', aerodromes ' + ids + ')');
  if (!W.TEST_FLIGHT || !W.TEST_FLIGHT.armed()) throw new Error('the phone test flight is not armed (the bench certificate would not follow the arrival)');
  P.setManual(true, 'rig');
  if (P.manual()) throw new Error('the hand took the phone test flight (no hand flying in v1)');
  const de = W.document && W.document.documentElement;   // (the sandbox's document may carry none: then profile.js set none)
  if (de && de.classList && !de.classList.contains('phfly')) throw new Error('html.phfly is not set on the flight page');
  console.log('the phone test flight: out on the test field (flat, HOME + the water lane SEA alone), armed, the hand refused, html.phfly');
  // the way back: the shed button -> PROFILE.flyEnd -> the garage page (the URL without ?testflight=1)
  let went = null;
  W.location = { search: '?profile=phone&testflight=1', pathname: '/flyDiy/', hash: '', replace: u => { went = u; }, reload: () => { went = 'reload'; } };
  if (typeof handlers['bHangar2'] !== 'function') throw new Error('#bHangar2 is not wired');
  handlers['bHangar2']();
  delete W.location;
  if (went !== '/flyDiy/?profile=phone') throw new Error('the shed button on the phone test flight went to ' + went + ', expected the garage page /flyDiy/?profile=phone');
  console.log('the way back: the shed button loads ' + went + ' (the garage page, no world in memory)');
}
// PHONE-TESTFLIGHT-UX (the user, 24 Nov, on the phone: "There's little feedback on button push, and the test flight might
// rather be an option in the plaque"): THE PLAQUE'S TEST FLIGHT AND THE HAND-OFF SAID. The markup: #pqFlyRow is the
// information panel's first line (inside #edInfoBody, ahead of #plaque) and hidden by its markup (the desktop never
// shows it), #phFlyGo hidden by its markup. On the phone garage app.js shows the row and wires #pqFly to the same ask as
// the menu's line: the hand-off screen at once, then the bench's own row (BENCH_RUN('flight'), which calls the bench
// api's testFlight as bench.js's row does - bench.js is not run here, so a stand-in does exactly that). Held: a hand-off
// that goes (the intent stored, the page reloaded, the screen "Taking ... to the test field"), one the browser refuses
// (no session store: the screen says it could not start, with an OK that puts it down), a busy bench (said), and the
// menu's line asking the same
function phoneFlyAskChecks() {
  const W = sandbox.window, B = sandbox.benchApi;
  const iBody = html.indexOf('<div id="edInfoBody">'), iRow = html.indexOf('<div id="pqFlyRow" hidden>'), iPq = html.indexOf('<section id="plaque">');
  if (!(iBody >= 0 && iRow > iBody && iPq > iRow)) throw new Error('index.html: #pqFlyRow (hidden) is not the information panel\'s first line, ahead of the plaque (' + [iBody, iRow, iPq].join(' ') + ')');
  if (!/<div id="pqFlyRow" hidden>\s*<button id="pqFly" type="button">Test flight<\/button>/.test(html)) throw new Error('index.html: the plaque\'s Test flight button is not in #pqFlyRow');
  if (!/<div id="phFlyGo"[^>]* hidden>/.test(html)) throw new Error('index.html: the hand-off screen #phFlyGo is not hidden by its markup');
  const row = els.pqFlyRow, box = () => els.phFlyGo, msg = () => (els.phFlyMsg && els.phFlyMsg.textContent) || '';
  if (!row || row.hidden) throw new Error('the phone garage does not show the plaque\'s Test flight (#pqFlyRow)');
  if (typeof handlers['pqFly'] !== 'function') throw new Error('#pqFly (the plaque\'s Test flight) is not wired');
  if (typeof handlers['phFlyOk'] !== 'function') throw new Error('#phFlyOk (the hand-off screen\'s OK) is not wired');
  // LAB-MENU (the user 22 Dec: "In the lab, the test flight option should also be the first option under the plane icon"):
  // #gTestFly is the plane's shelf's FIRST button, hidden by its markup; the Lab shows it and wires it to the same ask
  if (!/<div id="edShelf" role="menu" hidden>\s*(<!--[\s\S]*?-->\s*)?<button id="gTestFly" type="button" hidden\b/.test(html)) throw new Error('index.html: #gTestFly (hidden) is not the plane shelf\'s first button');
  if (!els.gTestFly || els.gTestFly.hidden || typeof handlers['gTestFly'] !== 'function') throw new Error('the Lab\'s garage does not show and wire the plane shelf\'s Test flight (#gTestFly)');
  if (!B || typeof B.testFlight !== 'function') throw new Error('the bench api has no testFlight (the hand-off)');
  const keep = { R: W.BENCH_RUN, ss: W.sessionStorage, loc: W.location };
  const runs = [];
  const stand = () => { const R = id => { runs.push(id); R.why = ''; const ok = id === 'flight' && !!B.testFlight({ alt: null, V: null, fp: null }); if (!ok) R.why = 'refused'; return ok; }; return R; };
  const UX = W.PHONE_FLY_UX;
  try {
    // 1. THE HAND-OFF GOES: the session store takes the intent, the page reloads, the screen says where the aeroplane goes
    const store = {}; let reloads = 0;
    W.sessionStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
    W.location = { search: '?profile=phone', pathname: '/flyDiy/', hash: '', reload: () => { reloads++; } };
    W.BENCH_RUN = stand();
    handlers['pqFly']();
    if (runs.join() !== 'flight') throw new Error('the plaque\'s Test flight did not run the bench\'s flight row (ran ' + runs.join() + ')');
    if (reloads !== 1 || !store['flydiy.phone.fly']) throw new Error('the plaque\'s Test flight did not hand off (reloads ' + reloads + ', intent ' + store['flydiy.phone.fly'] + ')');
    if (box().hidden || box().className !== 'go' || !/^Taking .+ to the test field/.test(msg())) throw new Error('the hand-off screen is not up on a test flight that went (' + box().hidden + ' ' + box().className + ' "' + msg() + '")');
    if (!UX || UX.note().kind !== 'go') throw new Error('PHONE_FLY_UX.note() does not read the hand-off (' + JSON.stringify(UX && UX.note()) + ')');
    console.log('the plaque\'s Test flight: the bench\'s row run, the intent stored, the page reloaded, the screen "' + msg() + '"');
    handlers['phFlyOk']();
    if (!box().hidden || UX.note().kind) throw new Error('the hand-off screen\'s OK did not put it down');
    // 2. THE HAND-OFF REFUSED (no session store: profile.js flyStart says no) - said, with an OK
    W.sessionStorage = undefined; runs.length = 0;
    handlers['pqFly']();
    if (runs.join() !== 'flight' || reloads !== 1) throw new Error('the refused hand-off: ran ' + runs.join() + ', reloads ' + reloads);
    if (box().hidden || box().className !== 'bad' || !/Could not start the test flight/.test(msg()) || els.phFlyOk.hidden) throw new Error('a refused hand-off does not say so (' + box().hidden + ' ' + box().className + ' "' + msg() + '", OK hidden ' + els.phFlyOk.hidden + ')');
    console.log('a refused hand-off: "' + msg() + '" with an OK');
    handlers['phFlyOk']();
    // 3. A BUSY BENCH (BENCH_RUN false, why 'busy') - said
    W.BENCH_RUN = Object.assign(id => { runs.push(id); return false; }, { why: 'busy' });
    handlers['pqFly']();
    if (box().hidden || box().className !== 'bad' || !/bench is busy/.test(msg())) throw new Error('a busy bench is not said (' + box().className + ' "' + msg() + '")');
    console.log('a busy bench: "' + msg() + '"');
    handlers['phFlyOk']();
    // 3b. THE PLANE SHELF'S TEST FLIGHT (LAB-MENU) ASKS THE SAME
    runs.length = 0; W.BENCH_RUN = Object.assign(id => { runs.push(id); return false; }, { why: 'busy' });
    handlers['gTestFly']();
    if (runs.join() !== 'flight' || box().hidden || box().className !== 'bad' || !/bench is busy/.test(msg())) throw new Error('the plane shelf\'s Test flight does not ask as the plaque does (ran ' + runs.join() + ', ' + box().className + ' "' + msg() + '")');
    console.log('the plane shelf\'s Test flight (the Lab): the same ask ("' + msg() + '")');
    handlers['phFlyOk']();
    // 4. THE MENU'S LINE ASKS THE SAME (the hand-off screen, then the bench's row)
    runs.length = 0; W.BENCH_RUN = Object.assign(id => { runs.push(id); return false; }, { why: 'off' });
    const M = W.FLYDIY_MENU;
    if (!M || typeof M.act !== 'function') throw new Error('FLYDIY_MENU has no act');
    M.act('testflight');
    if (runs.join() !== 'flight' || box().className !== 'bad' || !/Could not start the test flight/.test(msg())) throw new Error('the menu\'s Test flight line does not ask as the plaque does (ran ' + runs.join() + ', ' + box().className + ' "' + msg() + '")');
    console.log('the menu\'s Test flight line: the same ask ("' + msg() + '")');
    handlers['phFlyOk']();
  } finally {
    W.BENCH_RUN = keep.R; W.sessionStorage = keep.ss;
    if (keep.loc === undefined) delete W.location; else W.location = keep.loc;
    if (UX) UX.down();
  }
}
function phoneChecks() {
  const W = sandbox.window, G = sandbox.garageApi;
  if (W.FLYDIY_SIMW) throw new Error('the phone garage made the sim worker');
  const gp = W.GFX && W.GFX.get && W.GFX.get().preset;
  if (gp !== 'laptop') throw new Error('the phone garage draws on ' + gp + ', expected laptop (profile.js preset)');
  if (!G || !G.inGarage()) throw new Error('the phone garage is not in the garage after its boot');
  // the shed's Roll out is the game's own #bGo (editor.js's #edRoll presses it), and the garage bridge's rollOut
  if (typeof handlers['bGo'] !== 'function' || typeof G.rollOut !== 'function') throw new Error('#bGo / garageApi.rollOut are not wired');
  handlers['bGo'](); frames(5); G.rollOut();
  frames(10);
  if (!G.inGarage()) throw new Error('Roll out left the phone garage (profile.js fly none: there is no world)');
  if (W.FLYDIY_TRIPS && W.FLYDIY_TRIPS.some(t => t && t.kind === 'rollout')) throw new Error('a roll-out trip ran on the phone');
  console.log('the phone garage: no sim worker, preset laptop, roll-out refused (still in the garage after ' + 10 + ' frames)');
  // TANK-TAIL (PERF-LEAD 23 Dec): a balance answer that moves nothing builds nothing - the posts stand (a geometry made
  // and disposed wakes the phone's still shed for five seconds of frames); a moved answer builds them again
  {
    const S = W.FLYDIY_IND_STAT, L = W.BALANCE_LISTENERS;
    if (!S || !Array.isArray(L) || !L.length) throw new Error('TANK-TAIL: no FLYDIY_IND_STAT / BALANCE_LISTENERS on the phone garage');
    const b = { cgX: 1.0123, npX: 1.2345, staticMargin: 0.123, cBar: 1.5, xLEmac: 0.61, gearX: 0.3, mass: 612.5, cgMX: 0.52, cgMY: 0.11 };
    let msN = 0; const tell = r => { for (const f of L) f(Object.assign({ kind: 'balance', ms: ++msN }, r)); };
    const n0 = S.builds; tell(b);
    const n1 = S.builds, k1 = S.kept, read1 = JSON.stringify(W.CG_READ); tell(b);
    const n2 = S.builds, k2 = S.kept, read2 = JSON.stringify(W.CG_READ); tell(Object.assign({}, b, { cgX: 1.0623 }));
    const n3 = S.builds;
    if (!(n1 === n0 + 1)) throw new Error('TANK-TAIL: a new balance answer did not build the posts (builds ' + n0 + ' -> ' + n1 + ')');
    if (!(n2 === n1 && k2 === k1 + 1)) throw new Error('TANK-TAIL: the same answer again built the posts (builds ' + n1 + ' -> ' + n2 + ', kept ' + k1 + ' -> ' + k2 + ')');
    if (read1 !== read2) throw new Error('TANK-TAIL: the kept posts read otherwise (' + read1 + ' vs ' + read2 + ')');
    if (!(n3 === n2 + 1)) throw new Error('TANK-TAIL: a moved answer (cgX +5 cm) did not build the posts (builds ' + n2 + ' -> ' + n3 + ')');
    console.log('TANK-TAIL: the posts built on a new answer, kept on the same one (CG_READ ' + read1 + '), built on a moved one');
  }
  phoneFlyAskChecks();
  // phone.css: every rule under html.phone, or a default that HIDES one of the phone's own elements
  const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'phone.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  // (the selector carries the test flight's stand-down since PHONE-1b, html.phone:where(:not(.phfly)) - G3910)
  if (!/html\.phone(:where\(:not\(\.phfly\)\))? #phTabs button\.on/.test(html)) throw new Error('index.html does not carry phone.css');
  const OWN = /^(#phTabs|#phBubble(\.fine|\[hidden\])?|\.phKnob|\.phStep)$/;
  const bad = [], seen = [];
  // a selector list split at its top-level commas (the ones inside :is( ) belong to their selector)
  const topCommas = t => { const out = []; let d = 0, b0 = 0;
    for (let k = 0; k < t.length; k++) { const c = t[k]; if (c === '(') d++; else if (c === ')') d--; else if (c === ',' && !d) { out.push(t.slice(b0, k)); b0 = k + 1; } }
    out.push(t.slice(b0)); return out.map(x => x.trim()).filter(Boolean); };
  const walk = (src, inMedia) => {
    let i = 0;
    while (i < src.length) {
      const o = src.indexOf('{', i); if (o < 0) break;
      const sel = src.slice(i, o).trim();
      let d = 1, j = o + 1; while (j < src.length && d) { if (src[j] === '{') d++; else if (src[j] === '}') d--; j++; }
      const body = src.slice(o + 1, j - 1);
      if (/^@media/.test(sel)) walk(body, true);
      else for (const one of topCommas(sel)) {
        seen.push(one);
        const okHide = OWN.test(one) && /display\s*:\s*none/.test(body);
        const okBubble = /^#phBubble/.test(one);   // the bubble exists only on the phone (phone.js makes it)
        if (!(/^html\.phone(\b|[ .:#\[])/.test(one) || okHide || okBubble)) bad.push(one);
      }
      i = j;
    }
  };
  walk(css, false);
  if (bad.length) throw new Error('phone.css: rules that are not the phone\'s alone (they would reach the desktop): ' + bad.join(' | '));
  console.log('phone.css: ' + seen.length + ' selectors, every one under html.phone (or hiding a phone-only element)');
}
(async () => {
try {
  vm.runInContext(coreBlock, sandbox, { filename: 'core.js' });      // physics + codec
  vm.runInContext(modelsBlock, sandbox, { filename: 'models.js' });  // baked payloads
  // MANUAL CONTROLS (G200): src/viewer/input.js rides in the RENDER block,
  // which is not executed here — so it is run from its own source, or app.js
  // would make no instance and the manual branch of script() would never be
  // on the smoked path. There is no navigator and no localStorage in this
  // sandbox, and the model has to live with both absent.
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'input.js'), 'utf8'),
                  sandbox, { filename: 'input.js' });
  // THE PLAQUE'S SHEET AND THE STICKERS (G208) ride the RENDER block too:
  // app.js's drawPlaque builds its rows through window.PLAQUE, and the decal
  // list app.js applies asks window.AERO_EXTRA_DECALS for the certification
  // strip — so both run from their own source, or the plaque would throw
  // before its first row.
  for (const f of ['plaque.js', 'stickers.js'])
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', f), 'utf8'),
                    sandbox, { filename: f });
  // render_world is not executed; the app only needs its factory's return shape
  sandbox.buildWorldScene = () => ({ worldUpdate() {} });
  // THE GRAPHICS MENU (G760): gfx_settings.js rides the RENDER block too; it runs from its own source so the
  // rail walk below reaches the real menu in its folds. Its frame readout asks the window for a frame and an
  // interval, which this sandbox answers with nothing (the loop's own rAF is the global one, untouched). The
  // flight recorder is not executed (its hooks would ride the loop); its two rows stand in for it, no attach.
  sandbox.window.requestAnimationFrame = () => 0;
  sandbox.setInterval = () => 0; sandbox.clearInterval = () => {};
  sandbox.window.FLYDIY_WORLDS = [{ id: 'none', name: 'the analytic world' }, { id: 'jolene', name: 'Jolene' }].concat(PHONEFLY ? [{ id: 'testfield', name: 'Test field' }] : []);
  sandbox.window.FLYDIY_WORLD = PHONEFLY ? 'testfield' : 'none';   // (G3791: the loader's pick on the flight page)
  sandbox.window.FLIGHT_REC = {
    mount(b, H) { this.mountMeter(b, H); this.mountLog(b, H); },
    mountMeter(b, H) { H.row(b, 'fps meter'); H.pills(b, [{ label: 'off' }, { label: 'on' }], () => false, () => {}); },
    mountLog(b, H) { H.row(b, 'flight log'); H.note(b, ''); H.pills(b, [{ label: 'save log' }, { label: 'previous session' }], () => false, () => {}); } };
  // G2104: the profile, before the graphics menu (its preset) and app.js (its boot) - the desktop's on the plain run
  sandbox.window.location = { search: PHONEFLY ? '?profile=phone&testflight=1' : PHONE ? '?profile=phone' : '' };
  vm.runInContext(profileBlock, sandbox, { filename: 'profile.js' });
  delete sandbox.window.location;
  if ((sandbox.window.PROFILE && sandbox.window.PROFILE.name) !== (PHONE || PHONEFLY ? 'phone' : 'desktop'))
    throw new Error('profile.js: the page is on ' + (sandbox.window.PROFILE && sandbox.window.PROFILE.name) + ', expected ' + (PHONE || PHONEFLY ? 'phone' : 'desktop'));
  if (!!(sandbox.window.PROFILE && sandbox.window.PROFILE.flight) !== PHONEFLY || (PHONEFLY && !sandbox.window.PROFILE.is('boot', 'testfield')))
    throw new Error('profile.js: the flight variant is ' + (sandbox.window.PROFILE.flight ? 'on' : 'off') + ' (boot ' + sandbox.window.PROFILE.get('boot') + '), expected ' + (PHONEFLY ? 'on, boot testfield' : 'off'));
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'gfx_settings.js'), 'utf8'),
                  sandbox, { filename: 'gfx_settings.js' });
  // THE SOUND (G1600): audio_params.js and audio.js ride the RENDER block too - run from their own source, so the rail's
  // SOUND item mounts the real menu and the loop's AUDIO.update runs (no gesture, no AudioContext here: it returns at once)
  for (const f of ['audio/audio_params.js', 'audio/audio.js'])
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', f), 'utf8'), sandbox, { filename: f });
  // THE CLOCK (G2650 SIM-CLOCK): day_clock.js rides the RENDER block too - run from its own source so app.js binds the
  // real DAY_CLOCK (no storage, no location here: the game's day) and the route rows carry its clock line and wait select
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'day_clock.js'), 'utf8'), sandbox, { filename: 'day_clock.js' });
  // TIME-CONTROLS: day_ui.js (window.DAY_UI, the time menu) rides the same block - run from its own source so the G2650
  // block finds the page's time menu
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'day_ui.js'), 'utf8'), sandbox, { filename: 'day_ui.js' });
  // G3070 (ROUTE-LAZY): the drawn route's door (route_lazy.js) rides the RENDER block - run from its own source, with
  // the page's file name (index.html's ROUTE_LOADER) and a fetch that records the drawing's file and never answers (the
  // drawing itself is GATE ROUTE's); any other fetch is what it was here, absent
  sandbox.window.FLYDIY_ROUTE_SRC = (/var SRC = window\.FLYDIY_ROUTE_SRC = "(route_draw\.[0-9a-f]{8}\.js)";/.exec(html) || [])[1];
  if (!sandbox.window.FLYDIY_ROUTE_SRC) throw new Error("index.html's route loader names no route_draw.<h8>.js (G3070)");
  sandbox.fetch = u => { if (String(u) !== sandbox.window.FLYDIY_ROUTE_SRC) throw new ReferenceError('fetch is not defined'); routeFetched.push(String(u)); return new Promise(() => {}); };
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'route_lazy.js'), 'utf8'), sandbox, { filename: 'route_lazy.js' });
  vm.runInContext(bootBlock, sandbox, { filename: 'boot.js' });      // the loading screen's brain
  vm.runInContext(worldBootBlock, sandbox, { filename: 'world_boot.js' });   // G999: FLYDIY_WORLD_COMPOSE (app.js runs it)
  // ASSETS-GREEN fix-forward (8 Nov): THE MATERIAL LIBRARY (matlib.js) - the page loads it ahead of app.js (build.js's
  // scripts, after assets.js), and app.js's material sites ask MATLIB.make now (GATE ASSETS); without it the first
  // site's fallback reached for a require this sandbox has not got
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'matlib.js'), 'utf8'), sandbox, { filename: 'matlib.js' });
  vm.runInContext(appBlock, sandbox, { filename: 'app.js' });        // UI (runs setAircraft)
  if (!handlers['bSkin']) throw new Error('bSkin not wired');
  // drive the loop: HOLDING frames, then press Fly and run 2 s of circuit
  frames(30);
  // ...and the loading screen has lifted: every step ran (the log names them
  // in order), nothing was left pending, three quiet frames tore it down
  {
    const B = sandbox.window.BOOT;
    if (!B || B.state !== 'gone') throw new Error('the loading screen never lifted (state ' + (B && B.state) + ', pending ' + (B && B.pending().join(', ')) + ')');
    const steps = B.log.filter(e => e.k === 'step').map(e => e.id);
    // B9 (G1020): the sync in its three (snapshot, C4a's bake - a no-op without the module -, spec) and THE WORLD in the
    // one loading (the roll-out screen's steps, then the aeroplane's programs in its light, the world drawn once)
    const want = PHONE   // G2100: the phone garage boots the garage alone (profile.js boot 'garage': the study's §1.2 table)
      ? ['treeBins', 'aircraft', 'garage', 'editor', 'seed', 'snapshot', 'spec', 'restore', 'compile', 'firstFrame', 'recheck']
      : ['treeBins', 'aircraft', 'garage', 'editor', 'seed', 'world', 'town', 'parking', 'trees', 'ring', 'settle', 'hangars', 'parked',
      'snapshot', 'bake', 'spec', 'restore', 'images', 'upload', 'worldCompile', 'compile', 'firstFrame', 'frames', 'craft', 'recheck']
        .filter(id => !(PHONEFLY && id === 'parked'));   // (G3791: the phone's test field parks no aeroplane)   // compile: LOADING S2 (sync here: the stub renderer has no compileAsync); parked: G411 (a no-op without the world pack); treeBins: S3 (the world scene builds under the roll-out screen); seed: G995 (the editor's seed in its own tasks - a no-op here, openEditor seeds inline without the screen)
    // (RE-PINNED 22 Dec, GATE ROUNDTRIP: 'hangars' = the roll-out's 'restore' trip step - the side hangars at their stages - now run
    //  by the boot after the world's steps, as garage-first's GF_IDS always did; roll-out 1 found it unrecorded and ran it)
    if (steps.join(',') !== want.join(',')) throw new Error('boot steps ran as ' + steps.join(',') + ', expected ' + want.join(','));
    if (B.log.some(e => e.k === 'error')) throw new Error('a boot step threw: ' + JSON.stringify(B.log.filter(e => e.k === 'error')));
    if (B.log.some(e => e.k === 'fail')) throw new Error('the loading screen gave up: ' + JSON.stringify(B.log.filter(e => e.k === 'fail')));
    if (!els['boot'].classList.contains('gone')) throw new Error('#boot did not get .gone');
    console.log('the loading screen: ' + steps.length + ' steps in order, lifted on frame ' + B.log.find(e => e.k === 'ready').t);
  }
  // G2320 (CAREER-WIRE): the sandbox booted (no ?career=1): no career door, no career plate
  if (sandbox.window.FLYDIY_CAREER !== undefined || els.crPlate || els.crKg) throw new Error('the sandbox booted with the career (FLYDIY_CAREER / #crPlate) without ?career=1');
  console.log('the sandbox without the flag: no FLYDIY_CAREER, no career plate');
  // G2345 (FREIGHT-LOAD): ...and no loading view: no FLYDIY_FREIGHT, no LOAD entry, the lazy view never fetched
  if (sandbox.window.FLYDIY_FREIGHT !== undefined || sandbox.window.FREIGHT_LOAD !== undefined || els.frEntry || els.frLoad) throw new Error('the sandbox booted with the loading view (FLYDIY_FREIGHT / #frEntry) without ?career=1 or ?freight=1');
  console.log('the sandbox without the flags: no FLYDIY_FREIGHT, no LOAD entry');
  // G2400 (FREIGHT-STRAP): ...and no strapped load: no FLYDIY_STRAP, the lazy drawing never fetched
  if (sandbox.window.FLYDIY_STRAP !== undefined || sandbox.window.FREIGHT_STRAP_VIEW !== undefined) throw new Error('the sandbox booted with the strapped load (FLYDIY_STRAP / FREIGHT_STRAP_VIEW) without ?career=1 or ?freight=1');
  console.log('the sandbox without the flags: no FLYDIY_STRAP, no strap drawing');
  // G3070 (ROUTE-LAZY): ...and no route drawing: the door is up, the drawing's file never asked for
  {
    const RD = sandbox.window.ROUTE_DRAW;
    if (!RD || !RD.attach || RD.loaded()) throw new Error('the drawn route\'s door (route_lazy.js window.ROUTE_DRAW) is not up, or the drawing is already there');
    if (routeFetched.length) throw new Error('the boot asked for the route drawing (' + routeFetched.join(', ') + ') with no route armed');
    console.log('the boot without an armed route: the door up (window.ROUTE_DRAW), ' + sandbox.window.FLYDIY_ROUTE_SRC + ' never asked for');
  }
  // G2260 (ECONOMY): ...and no wallet: no FLYDIY_ECON, no wallet line in the garage
  if (sandbox.window.FLYDIY_ECON !== undefined || els.ecWallet || els.ecSum) throw new Error('the sandbox booted with the wallet (FLYDIY_ECON / #ecWallet) without ?career=1');
  console.log('the sandbox without the flag: no FLYDIY_ECON, no wallet line');
  if (PHONE) { phoneChecks(); storageChecks(); console.log('GATE UISMOKE-PHONE: PASS'); process.exit(0); }
  // LAB-MENU: the full game's plane shelf keeps its verbs - no Test flight there (the Lab's alone)
  //   (the shim's elements start shown: what holds is the markup's hidden and that nothing here wires or unhides it)
  if (!PHONEFLY && (!/<button id="gTestFly" type="button" hidden\b/.test(html) || typeof handlers['gTestFly'] === 'function'))
    throw new Error('the full game wires the Lab\'s plane-shelf Test flight (#gTestFly), or its markup is not hidden');
  if (!PHONEFLY) console.log('the full game\'s plane shelf: no Test flight (hidden by its markup, never wired: the Lab\'s alone)');
  if (PHONEFLY) { phoneFlyChecks(); console.log('GATE UISMOKE-PHONEFLY: PASS'); process.exit(0); }
  // ---- G1065 (POLISH-1): THE FLY BUTTON DRAWS THE EYE ONCE THE SETUP IS TOUCHED ----
  // The user: "when the player changes any option on the roll-out setup screen during the load, the Fly button must draw
  // attention - a gentle pulsing animation (prefers-reduced-motion: a static highlight instead). No pulse while
  // untouched (it auto-starts then)." The look is one function of (touched, ready) - app.js setupLook, driven here on the
  // real #bootFly through FLYDIY_SETUP.look - and the pulse and its reduced-motion ring are the artifact's own CSS.
  {
    const S = sandbox.window.FLYDIY_SETUP;
    if (!S || typeof S.look !== 'function') throw new Error('FLYDIY_SETUP.look is missing (G1065)');
    const [u0, u1, t0, t1] = [[false, false], [false, true], [true, false], [true, true]].map(([t, r]) => S.look(t, r));
    if (!u0 || u0.pulse || u1.pulse) throw new Error('the Fly button pulses on an untouched setup screen (it auto-starts then): ' + JSON.stringify([u0, u1]));
    if (!t0.pulse || !t1.pulse) throw new Error('a touched setup screen: the Fly button does not pulse: ' + JSON.stringify([t0, t1]));
    if (t0.on || !t0.disabled || !t1.on || t1.disabled) throw new Error('Fly is lit and pressable only when the load is done: ' + JSON.stringify([t0, t1]));
    S.look(false, false);
    if (!/#bootFly\.pulse \{ animation:bootFlyPulse [0-9.]+s ease-in-out infinite; \}/.test(html) || !/@keyframes bootFlyPulse \{/.test(html))
      throw new Error('style.css: #bootFly.pulse has no pulse animation');
    if (!/@media \(prefers-reduced-motion: reduce\) \{\s*#bootFly\.pulse \{ animation:none; box-shadow:[^}]+\}/.test(html))
      throw new Error('style.css: no static highlight for #bootFly.pulse under prefers-reduced-motion');
    console.log('the Fly button: no pulse untouched; touched, it pulses (an outline while it loads, lit when ready); reduced motion: a still ring');
  }
  handlers['bGo'] && handlers['bGo']();
  frames(120);
  // ---- THE PILOT IS YOU (G200) ----
  // Hand the aeroplane over, hold a key, read the elevator, hand it back.
  // The probe is the door the capture rig uses; the same three handles here.
  {
    const P = sandbox.window.FLIGHT_PROBE;
    if (!P || typeof P.setManual !== 'function') throw new Error('FLIGHT_PROBE has no setManual (G200)');
    P.setManual(true);
    if (!P.manual()) throw new Error('setManual(true) did not take');
    P.input().press('ArrowDown', true);
    frames(60);
    if (!(P.sim().ctl.de > 0.5))
      throw new Error('a held ArrowDown did not reach sim.ctl.de under manual (' + P.sim().ctl.de + ')');
    P.input().press('ArrowDown', false);
    frames(30);
    // G2480 (HAND-CONTROLS): the LEFT toe brake reaches sim.ctl as the solver's differential brake (brakeD > 0: the
    // +z main, the left), and handing back takes it off the aeroplane
    P.input().press('Semicolon', true);
    frames(30);
    if (!(P.sim().ctl.brakeD > 0.3))
      throw new Error('a held [ (the left toe brake) did not reach sim.ctl.brakeD under manual (' + P.sim().ctl.brakeD + ')');
    P.setManual(false);
    P.input().press('Semicolon', false);
    if (P.sim().ctl.brakeD !== 0 || P.sim().ctl.wr !== null)
      throw new Error('setManual(false) left the hand\'s brakeD / wr on the aeroplane (' + P.sim().ctl.brakeD + ', ' + P.sim().ctl.wr + ')');
    frames(60);
    if (P.manual()) throw new Error('setManual(false) did not take');
    if (typeof P.ap().phase !== 'string') throw new Error('the AP came back with no phase');
    console.log('manual controls: a key flew it, the AP took it back in ' + P.ap().phase);
  }
  // ---- THE HONEST READINGS (G700, the Jolene playtest) ----
  // AGL: the wheels over the ground under them, 0 standing (the PFD read cg - ap.refAlt: -2..-4 m on the
  // runway, -235 m at the altiport); lifted 40 m it reads 40. IAS: an ASI's floor - below ~35 km/h the readout is the ground speed (G1016).
  // FLY ON: after a stop at the destination the next leg flies from where the aeroplane stands (it was a
  // fullReset back onto the departure stand).
  {
    const P = sandbox.window.FLIGHT_PROBE;
    if (typeof P.agl !== 'function') throw new Error('FLIGHT_PROBE has no agl (G700)');
    const sim = P.sim(), n = sim.n;
    const a0 = P.agl();
    if (!(a0 >= 0 && a0 < 0.05)) throw new Error(`AGL on the ground reads ${a0.toFixed(2)} m (want 0)`);
    for (let i = 0; i < n; i++) sim.p[i * 3 + 1] += 40;
    const a1 = P.agl();
    for (let i = 0; i < n; i++) sim.p[i * 3 + 1] -= 40;
    if (!(Math.abs(a1 - 40 - a0) < 0.05)) throw new Error(`AGL 40 m up reads ${a1.toFixed(2)} m`);
    const raw = ((sim.out.Veas ?? sim.out.V) || 0) * 3.6;
    const shown = els['r-ias'].textContent;
    // G1016: under the ASI's floor the readout is the GROUND speed (labelled gs): the taxi read 0 while it rolled
    const gsK = ((sim.out.Vg) || 0) * 3.6;
    if (raw < 25 && Math.abs(+shown - gsK) > 1) throw new Error(`under the ASI's floor the readout shows ${shown}, not the ground speed ${gsK.toFixed(1)} km/h (G1016)`);
    // FLY ON: an arrival (the pilot STOPPED where it said), the aeroplane 100 m from the stand
    const apOld = P.ap();
    for (let i = 0; i < n; i++) sim.p[i * 3] -= 100;
    for (let i = 0; i < n * 3; i++) sim.v[i] = 0;
    const cg0 = sim.cgPos().slice();
    apOld.phase = 'STOPPED';
    handlers['bGo']();
    const cg1 = P.sim().cgPos();
    if (P.ap() === apOld) throw new Error('fly on did not hand the aeroplane to a fresh pilot');
    if (P.ap().phase === 'STOPPED') throw new Error('fly on left the pilot STOPPED');
    if (Math.hypot(cg1[0] - cg0[0], cg1[2] - cg0[2]) > 0.5)
      throw new Error(`fly on moved the aeroplane ${Math.hypot(cg1[0] - cg0[0], cg1[2] - cg0[2]).toFixed(1)} m (a reset, not a leg)`);
    frames(30);
    console.log(`honest readings: AGL ${a0.toFixed(2)} m standing, ${a1.toFixed(2)} m lifted 40 (the pilot's own datum read ` +
      `${apOld.dbg && apOld.dbg.agl != null ? apOld.dbg.agl.toFixed(2) : '-'}); IAS "${shown}" at ${raw.toFixed(1)} km/h; ` +
      `fly on: a new leg in place (${P.ap().phase}), not a reset`);
  }
  // ---- G1945 DEST-TO: ONE "TO" ----
  // The user: "we could gradually drop the FROM-TO in favour of a simple 'To', which can be updated in flight or on the
  // ground. The plane reacts like its autopilot's destination has been updated." The From picker is gone (#selFrom is
  // never asked for); a To picked while the pilot taxis is the route at once (setDest 'kept': the same pilot, the
  // aeroplane not moved); on a leg of the arrival it re-plans ('replan'); STOPPED, it is the next leg from where the
  // aeroplane stands (the From derived: the field under it) - a new pilot, no reset.
  {
    const P = sandbox.window.FLIGHT_PROBE, R = sandbox.window.FLYDIY_ROUTE;
    if (!R || typeof R.to !== 'function' || typeof R.where !== 'function') throw new Error('FLYDIY_ROUTE.to / .where are missing (G1945)');
    if ('selFrom' in els) throw new Error('#selFrom was asked for: the From picker is retired (G1945)');
    const W = P.world(), other = W.aerodromes.find(a => a.kind !== 'meadow' && a.kind !== 'water' && !a.water && a.id !== 'HOME');
    if (!other) throw new Error('no second land strip in the smoke world');
    const sim = P.sim(), ap0 = P.ap(), cg0 = sim.cgPos().slice();
    if (ap0.phase === 'STOPPED') throw new Error('the pilot is STOPPED before the To test');
    const how1 = R.to(other.id);
    if (how1 !== 'kept' || P.ap() !== ap0 || !ap0.route.to || ap0.route.to.id !== other.id)
      throw new Error(`a To picked while ${ap0.phase}: ${how1}, route.to ${ap0.route.to && ap0.route.to.id} (want kept, ${other.id}, the same pilot)`);
    const ph0 = ap0.phase;
    ap0.phase = 'ENROUTE';
    const how2 = R.to('CIRCUIT');
    ap0.phase = ph0;
    if (how2 !== 'replan' || ap0.route.to.id !== ap0.route.from.id) throw new Error(`a To picked on a leg of the arrival: ${how2} (want replan, back to ${ap0.route.from.id})`);
    const cg1 = sim.cgPos();
    if (Math.hypot(cg1[0] - cg0[0], cg1[2] - cg0[2]) > 0.5) throw new Error('a To change moved the aeroplane (a reset, not a destination)');
    ap0.phase = 'STOPPED';
    const where = R.where();
    const how3 = R.to(other.id);
    const ap1 = P.ap(), cg2 = P.sim().cgPos();
    if (how3 !== 'leg' || ap1 === ap0 || ap1.phase === 'STOPPED' || !ap1.route.from || ap1.route.from.id !== (where && where.id))
      throw new Error(`STOPPED, a new To: ${how3}, from ${ap1.route.from && ap1.route.from.id} (want leg, a new pilot, the From derived: ${where && where.id})`);
    if (Math.hypot(cg2[0] - cg0[0], cg2[2] - cg0[2]) > 0.5) throw new Error('the next leg moved the aeroplane (a reset, not a leg)');
    if (R.get().from !== where.id || R.get().to !== other.id || R.get().base !== 'HOME') throw new Error('FLYDIY_ROUTE: ' + JSON.stringify(R.get()));
    R.to('CIRCUIT');
    frames(30);
    console.log(`one To: taxiing ${how1}, on a leg ${how2}, stopped ${how3} from ${where.kind} ${where.id} (the From derived), the aeroplane never moved`);
  }
  // ---- TOW-LAUNCH (13 Nov): THE SANDBOX'S START CHOOSER's API (window.FLYDIY_START, Game draws the chooser) - run, not read:
  //      the sandbox has it, the vehicle kind is the page's (VEHICLE_KIND), a powered plane's starts are the aerodromes its gear
  //      may use (and no glider launch), its destinations the circuit and the fields, a go() outside the garage refused ----
  {
    const S = sandbox.window.FLYDIY_START, W = sandbox.window.FLIGHT_PROBE.world();
    if (!S || ['available', 'vehicle', 'powered', 'starts', 'destinations', 'go'].some(k => typeof S[k] !== 'function')) throw new Error('window.FLYDIY_START is missing or incomplete (the start chooser)');
    // (vehicle_kind.js rides the RENDER block beside garage.js, not executed here: the artifact must carry it, and its own
    //  source is given to the sandbox as the page's block would)
    if (!/root\.VEHICLE_KIND = vehicleKind;/.test(html)) throw new Error('index.html does not carry window.VEHICLE_KIND (src/viewer/vehicle_kind.js, eager)');
    if (typeof sandbox.window.VEHICLE_KIND !== 'function') sandbox.window.VEHICLE_KIND = require(path.join(__dirname, '..', 'src', 'viewer', 'vehicle_kind.js')).vehicleKind;
    if (!S.available() || S.vehicle() !== 'plane' || !S.powered()) throw new Error('FLYDIY_START in the sandbox: available ' + S.available() + ', ' + S.vehicle() + ', powered ' + S.powered());
    const st = await S.starts(), modes = new Set(st.map(x => x.mode)), land = W.aerodromes.filter(a => a.kind !== 'meadow' && a.kind !== 'water');
    if (!st.length || [...modes].some(m => m !== 'field' && m !== 'water' && m !== 'trailer') || !land.every(a => st.some(x => x.id === a.id && x.ok)))
      throw new Error('FLYDIY_START.starts() for a powered plane: ' + JSON.stringify(st.map(x => x.mode + ':' + x.id + (x.ok ? '' : '!'))));
    const ds = await S.destinations(land[0].id);
    if (!ds.length || ds[0].id !== 'CIRCUIT' || !land.every(a => ds.some(x => x.id === a.id))) throw new Error('FLYDIY_START.destinations(): ' + JSON.stringify(ds.map(x => x.id)));
    // (go() takes what starts() gives: every start's id parses back to its own mode; a bare field id and 'field:<id>' are
    //  the same start - Game's browser check: a bare 'w3' read as mode 'w' and rolled out at HOME)
    if (typeof S.parse !== 'function') throw new Error('FLYDIY_START.parse is missing');
    const badP = st.filter(x => { const q = S.parse(x.id); return q.mode !== x.mode || (x.mode === 'field' || x.mode === 'water') && q.id !== x.id; });
    const w = land.find(a => a.id !== 'HOME') || land[0], pb = S.parse(w.id), pp = S.parse('field:' + w.id), wat = W.aerodromes.find(a => a.kind === 'water');
    if (badP.length || pb.mode !== 'field' || pb.id !== w.id || pp.mode !== 'field' || pp.id !== w.id || (wat && S.parse(wat.id).mode !== 'water') || S.parse('nonsense').mode !== null)
      throw new Error('FLYDIY_START.parse: ' + JSON.stringify({ badP: badP.map(x => x.id), pb, pp, water: wat && S.parse(wat.id) }));
    let refused = null; try { await S.go({ start: land[0].id, to: 'CIRCUIT' }); } catch (e) { refused = e.message; }
    console.log('the start chooser (FLYDIY_START): a powered plane, ' + st.filter(x => x.ok).length + ' of ' + st.length + ' starts usable (' + [...modes].join(', ') + '), ' + ds.length + ' destinations; every start\'s id parses back to its mode (bare field ids too); go() ' + (refused ? 'refused out of the garage ("' + refused + '")' : 'ran'));
  }
  // ---- G3078 FLOATS-FIX: THE PLAYER'S TO SURVIVES A FIT ----
  // A To this build may not fly (a water lane, on wheels) is FITTED to the circuit for the flight, but the player's choice
  // (`want`) is kept through every refit and saved, so the floats build gets Metlakatla back (the user's route to mk_sea
  // came out as the circuit: the boot's fit on the bench's wheeled build overwrote it)
  {
    const P = sandbox.window.FLIGHT_PROBE, R = sandbox.window.FLYDIY_ROUTE, W = P.world();
    const lane = W.aerodromes.find(a => a.kind === 'water' || a.water || +a.surface === 4);
    if (!lane) console.log('the To of the player kept through a fit: no water lane in the smoke world - not judged');
    else {
      if (!('want' in R.get())) throw new Error('FLYDIY_ROUTE.get() carries no `want` (G3078)');
      R.to(lane.id); R.sync(); R.sync();
      const g = R.get();
      if (g.want !== lane.id) throw new Error(`the player's To was overwritten by the fit: want ${g.want} (wanted ${lane.id}, G3078)`);
      if (g.to !== 'CIRCUIT') throw new Error(`a wheeled build was sent to the water lane ${lane.id}: to ${g.to} (the fit must give CIRCUIT)`);
      R.to('CIRCUIT'); frames(10);
      console.log(`the player's To kept through a fit: ${lane.id} wanted, the wheels fly the circuit (G3078)`);
    }
  }
  // ---- G2650 SIM-CLOCK: THE ROUTE ROW'S CLOCK + WAIT IT OUT ----
  // Both route rows (the shed's, the roll-out screen's) carry the clock line ("16:00 · 21 Jun"); TIME-CONTROLS (A0 2 Nov):
  // their "wait until…" select is gone - the time menu (DAY_UI.menu) is the one place for time, and its waits are
  // DAY_CLOCK.wait, driven here. A wait is on the ground only (the page's guard: in the garage or on the stand) - in
  // flight it is refused and the clock does not move; allowed, it is ONE jump, forward. The sandbox keeps its clock.
  {
    const CK = sandbox.window.DAY_CLOCK, FC = sandbox.window.FLYDIY_CLOCK, P = sandbox.window.FLIGHT_PROBE;
    if (!CK || typeof CK.wait !== 'function' || typeof CK.jump !== 'function' || !FC) throw new Error('DAY_CLOCK.wait / jump or FLYDIY_CLOCK missing (G2650)');
    if (CK.isCareer()) throw new Error('the sandbox page runs the career\'s clock (G2650)');
    const rows = FC.rows();
    for (const w of ['garage', 'rollout']) {
      const r = rows.find(x => x.where === w);
      if (!r || !/^\d\d:\d\d · \d{1,2} [A-Z][a-z]{2}/.test(r.text)) throw new Error(`the ${w} route row has no clock line: ${JSON.stringify(r && r.text)}`);
      if (r.sel || r.opts !== 0) throw new Error(`the ${w} route row still has a wait select (${r.opts} hours): the time menu is the one place for time`);
    }
    const day = P.world().day, a0 = day.jdn * 86400 + day.utc, j0 = CK.jumps, can = CK.canWait();
    if (!sandbox.window.DAY_UI || typeof sandbox.window.DAY_UI.menu !== 'function') throw new Error('DAY_UI.menu (the time menu) is missing');
    const wr = CK.wait('dusk');
    const a1 = day.jdn * 86400 + day.utc;
    if (can) { if (!(CK.jumps === j0 + 1 && a1 > a0 && CK.lastJump.why === 'wait:dusk' && Math.abs(day.sunEl + 6) < 0.1)) throw new Error(`a wait on the ground: jumps ${CK.jumps - j0}, moved ${a1 - a0} s, sun ${day.sunEl}`); }
    else if (!(CK.jumps === j0 && Math.abs(a1 - a0) < 1 && wr && !wr.ok && /ground/.test(wr.why))) throw new Error(`a wait in flight was not refused: jumps ${CK.jumps - j0}, moved ${a1 - a0} s, "${wr && wr.why}"`);
    frames(10);
    console.log(`the clock: both route rows ("${FC.rows()[0].text}", no wait select - the time menu's); a wait ${can ? 'on the ground is one jump to dusk' : 'in flight is refused, the clock unmoved'}`);
  }
  // ---- G2230 PREM-S2: THE GARAGE'S BASE LINE + SELECT, AND THE FLEET POPUP'S PLACE BADGE ----
  // The bases are derived from the hangars held (38b_dest.js flightBasesOf, ruling gp1): the sandbox's one hangar is
  // today's line ("Home base · the WWII hangar"); a second hangar held makes it a select, and picking one moves the
  // garage there (playerGoTo). The fleet popup (garage.js, run from its own source on a shelf with three saved
  // aeroplanes and THIS page's doors - app.js's garageInit api) shows where each stands ("in HOME", "out at <field>",
  // "away at <field>"), greys an aeroplane standing at another base and asks "fly from there?", and its house button
  // brings one home (free).
  {
    const PL = sandbox.window.FLYDIY_PLAYER, R = sandbox.window.FLYDIY_ROUTE, GA = sandbox.garageApi, P = sandbox.window.FLIGHT_PROBE;
    if (!PL || typeof PL.set !== 'function' || typeof PL.place !== 'function') throw new Error('FLYDIY_PLAYER is missing (G2230)');
    if (!GA || typeof GA.place !== 'function' || typeof GA.slotsChanged !== 'function' || typeof GA.flyFrom !== 'function' || typeof GA.bringHome !== 'function')
      throw new Error('the garage bridge lacks the fleet ledger doors (place / slotsChanged / flyFrom / bringHome)');
    // HANGAR-SWITCH (the user 22 Nov: "the three hangars should be constructed, renovated" in the sandbox): today's sandbox holds
    // HOME and the two hangars it is GIVEN (71_player_bases.js playerSandboxHangars, sandbox: true) - nothing else. This block's
    // ledger is about ONE hangar held (the base row a line; a second held makes it a select), so the given two are taken off first
    const dS = PL.doc();
    if (dS.mode !== 'sandbox' || dS.here !== 'HOME' || !dS.sheds.HOME || Object.keys(dS.sheds).some(k => k !== 'HOME' && !(dS.sheds[k] && dS.sheds[k].sandbox)))
      throw new Error('the page\'s player is not today\'s sandbox: ' + JSON.stringify(dS).slice(0, 200));
    { const one = JSON.parse(JSON.stringify(dS)); for (const k of Object.keys(one.sheds)) if (k !== 'HOME') delete one.sheds[k]; PL.set(one); }
    const d0 = PL.doc();
    if (Object.keys(d0.sheds).join() !== 'HOME') throw new Error('the one-hangar sandbox did not take: ' + Object.keys(d0.sheds).join());
    for (const w of ['garage', 'rollout']) {
      const row = R.baseRow(w);
      if (!row || row.kind !== 'line' || row.text !== 'Home base · the WWII hangar') throw new Error(`the sandbox's ${w} base row is not today's line: ${JSON.stringify(row && { kind: row.kind, text: row.text })}`);
    }
    const W = P.world(), other = W.aerodromes.find(a => a.kind !== 'meadow' && a.kind !== 'water' && !a.water && a.id !== 'HOME');
    const doc = JSON.parse(JSON.stringify(d0));
    doc.sheds[other.id] = { shell: 'field', kits: ['park'], base: other.id, tenure: 'own', dims: { HW: 8.5, HD: 9, EAVE: 3.6 }, since: 1 };
    doc.fleet = { Cub: { hangar: 'HOME', aero: 'HOME' }, Jodel: { hangar: null, aero: other.id, outSince: 0 }, Twin: { hangar: null, aero: 'nowhere', outSince: 0 } };
    PL.set(doc);
    const rowG = R.baseRow('garage'), rowR = R.baseRow('rollout');
    for (const row of [rowG, rowR])
      if (!row || row.kind !== 'select' || row.options.join() !== 'HOME,' + other.id || !/^Home base · the WWII hangar$/.test(row.labels[0]))
        throw new Error(`two hangars held: the base row is not a select of both: ${JSON.stringify(row && { kind: row.kind, options: row.options, labels: row.labels })}`);
    rowG.sel.onchange({ target: { value: other.id } });
    if (PL.doc().here !== other.id || R.get().base !== other.id) throw new Error(`picking ${other.id} on the base select did not move the garage there (here ${PL.doc().here}, base ${R.get().base})`);
    rowG.sel.onchange({ target: { value: 'HOME' } });
    if (PL.doc().here !== 'HOME') throw new Error('the base select did not come back to HOME');
    // the place badge, as the page computes it
    // (WS-232, the user 6 Dec: "none should remain unnamed" - the badge names the hangar and the field, never the ids it
    //  printed before, 'in HOME' / 'out at <id>': the same rows, held to the words now; HOME's shed the sandbox's club = medium)
    const pc = PL.place('Cub'), pj = PL.place('Jodel'), pt = PL.place('Twin');
    const nmOf = id => (W.aerodromes.find(a => a.id === id) || {}).name;
    if (!nmOf('HOME') || !other.name || other.name === other.id)
      throw new Error(`the place badge: the sandbox's fields have no names to show (HOME ${nmOf('HOME')}, ${other.id} ${other.name})`);
    if (pc.text !== 'in the medium hangar at ' + nmOf('HOME') || !pc.here || pj.text !== 'out at ' + other.name || pj.here || !/^away at /.test(pt.text) || pt.here)
      throw new Error(`the place badge: ${pc.text} / ${pj.text} / ${pt.text}`);
    // THE POPUP, garage.js from its own source, its doors this page's
    const kids = [];
    const mk = (tag) => {
      const e = { tag, children: [], style: {}, className: '', textContent: '', innerHTML: '', title: '', hidden: false, disabled: false, value: '', on: {}, _q: {},
        addEventListener(k, f) { this.on[k] = f; }, appendChild(c) { this.children.push(c); kids.push(c); return c; },
        querySelector(sel) { return this._q[sel] || (this._q[sel] = mk('q')); }, querySelectorAll: () => [], remove() {}, click() { if (this.on.click) this.on.click({ target: this }); },
        setAttribute() {} };
      return e;
    };
    const els2 = {}, store = new Map();
    const LS = { get length() { return store.size; }, key: i => Array.from(store.keys())[i], getItem: k => (store.has(k) ? store.get(k) : null),
                 setItem: (k, v) => { store.set(k, String(v)); }, removeItem: k => { store.delete(k); } };
    for (const n of ['Cub', 'Jodel', 'Twin']) LS.setItem('flydiy.build.' + n, JSON.stringify({ what: 'flydiy-build', name: n, spec: { meta: { name: n } } }));
    let asked = null, flew = null;
    const gb = { console, document: { getElementById: id => (els2[id] || (els2[id] = mk('#' + id))), createElement: t => mk(t), body: mk('body') },
                 alert: () => {}, prompt: () => null, confirm: q => { asked = q; return true; },
                 setTimeout: f => { f(); return 0; }, clearTimeout() {}, genNormaliseSpec: x => x, genSpecMerge: (a2, b2) => Object.assign({}, a2, b2) };
    gb.window = { localStorage: LS };
    { const CORE = require('./flight_core.js'); for (const k of Object.keys(CORE)) if (/^(card|CARD_)/.test(k)) gb[k] = CORE[k]; }   // WS-464: the envelope's one writer, as the page has it
    vm.createContext(gb);
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'garage.js'), 'utf8'), gb, { filename: 'garage.js' });
    gb.garageInit({ defaults: () => ({}), apply() {}, resolved: () => null, isGen: () => true, inGarage: () => true,
                    place: n => GA.place(n), flyFrom: n => { flew = n; return GA.flyFrom(n); }, bringHome: n => GA.bringHome(n), wear: n => 0 });
    // FLEET (13 Nov): LOAD opens the full-screen Fleet on Your hangar; the hangar's rows are garage.js's data (GARAGE_SPEC.fleet)
    // and their doors fleetDo - the screen that draws them and asks on the tile is GATE FLEET's
    let fsOpen = null;
    gb.window.FLEET_SCREEN = { open: o => { fsOpen = o; return true; }, refresh() {} };
    els2.gLoad.on.click();
    if (!fsOpen || fsOpen.tab !== 'mine') throw new Error('LOAD did not open the Fleet screen on Your hangar: ' + JSON.stringify(fsOpen));
    const FG = gb.window.GARAGE_SPEC;
    const byName = () => { const o = {}; for (const r of FG.fleet().rows) o[r.name] = r; return o; };
    let rows = byName();
    const badge = r => (r && r.place ? r.place.text : null);
    if (!rows.Cub || !rows.Jodel || !rows.Twin) throw new Error('the Fleet did not list the three saved aeroplanes: ' + Object.keys(rows).join(','));
    // (WS-232: the Fleet's badges are PL.place's words above - the names, never 'in HOME' / 'out at <id>')
    if (badge(rows.Cub) !== 'in the medium hangar at ' + nmOf('HOME') || badge(rows.Jodel) !== 'out at ' + other.name || !/^away at /.test(badge(rows.Twin) || ''))
      throw new Error(`the Fleet's place badges: ${badge(rows.Cub)} / ${badge(rows.Jodel)} / ${badge(rows.Twin)}`);
    if (rows.Cub.away || !rows.Jodel.away || !rows.Twin.away)
      throw new Error(`the Fleet greys the wrong rows: Cub ${rows.Cub.away}, Jodel ${rows.Jodel.away}, Twin ${rows.Twin.away}`);
    if (rows.Cub.home || !rows.Jodel.home || !rows.Twin.home) throw new Error('"bring it home" is offered on the wrong rows');
    // bring the Twin home from the Fleet: the page's ledger moves it to HOME (inside if a slot and the floor allow, else outside)
    FG.fleetDo.home('Twin');
    const pt2 = PL.place('Twin');
    if (pt2.aero !== 'HOME' || !pt2.here) throw new Error('bring it home from the Fleet left the Twin ' + pt2.text);
    rows = byName();
    if (badge(rows.Twin) !== pt2.text) throw new Error('the Fleet did not re-read the Twin\'s place: ' + badge(rows.Twin));
    // "fly from there?" on the greyed Jodel (the tile asks - GATE FLEET): the door flies from its base (a hangar is held there)
    FG.fleetDo.load('Jodel');
    if (flew !== 'Jodel' || PL.doc().here !== other.id)
      throw new Error(`"fly from there": flew ${flew}, the garage at ${PL.doc().here}`);
    // the build on the stand here is unsaved (no slot): its roll-out is the garage's base - now that field
    if (PL.rollFrom() !== other.id) throw new Error('the roll-out of the unsaved build on the stand is not the garage\'s base (' + other.id + '): ' + PL.rollFrom());
    PL.set(d0);
    if (PL.rollFrom() !== 'HOME') throw new Error('back in the sandbox, the roll-out is not HOME: ' + PL.rollFrom());
    if (R.baseRow('garage').kind !== 'line') throw new Error('back to one hangar, the base row is not a line again');
    console.log(`PREM-S2: the sandbox's base line "${rowR.labels[0]}"; two hangars -> a select (${rowG.options.join(', ')}), picking moves the garage; ` +
      `the Fleet: ${badge(rows.Cub)} / out at ${other.name} (greyed) / away -> brought home (${pt2.text}); "fly from there" moved the garage to ${other.id}`);
  }
  storageChecks();   // G2690 HANGAR-STORAGE
  // PRICE-CAL: THE FLEET CARD'S SELL (garage.js renderFleet): a career's airframe carries Sell at its used-market price
  // (api.saleOf / api.sell, the page's careerSaleOf / careerSellNow over 76_economy econSaleValue / econSell); greyed
  // with the reason when it cannot be sold now (the tutorial); a row the economy does not price carries none; a sale
  // asks first, then the slot leaves the shelf
  {
    const kids = [];
    const mk = (tag) => {
      const e = { tag, children: [], style: {}, className: '', textContent: '', innerHTML: '', title: '', hidden: false, disabled: false, value: '', on: {}, _q: {},
        addEventListener(k, f) { this.on[k] = f; }, appendChild(c) { this.children.push(c); kids.push(c); return c; },
        querySelector(sel) { return this._q[sel] || (this._q[sel] = mk('q')); }, querySelectorAll: () => [], remove() {}, click() { if (this.on.click) this.on.click({ target: this }); },
        setAttribute() {} };
      return e;
    };
    const els3 = {}, store = new Map();
    const LS = { get length() { return store.size; }, key: i => Array.from(store.keys())[i], getItem: k => (store.has(k) ? store.get(k) : null),
                 setItem: (k, v) => { store.set(k, String(v)); }, removeItem: k => { store.delete(k); } };
    for (const n of ['Cub', 'Jodel', 'Rufus']) LS.setItem('flydiy.build.' + n, JSON.stringify({ what: 'flydiy-build', name: n, spec: { meta: { name: n } } }));
    let asked = null, soldN = null;
    const gb = { console, document: { getElementById: id => (els3[id] || (els3[id] = mk('#' + id))), createElement: t => mk(t), body: mk('body') },
                 alert: () => {}, prompt: () => null, confirm: q => { asked = q; return true; },
                 setTimeout: f => { f(); return 0; }, clearTimeout() {}, genNormaliseSpec: x => x, genSpecMerge: (a2, b2) => Object.assign({}, a2, b2) };
    gb.window = { localStorage: LS };
    { const CORE = require('./flight_core.js'); for (const k of Object.keys(CORE)) if (/^(card|CARD_)/.test(k)) gb[k] = CORE[k]; }   // WS-464: the envelope's one writer, as the page has it
    vm.createContext(gb);
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'garage.js'), 'utf8'), gb, { filename: 'garage.js' });
    const SALE = { Cub: { value: 35700, cap: '', why: '' }, Jodel: { value: 30000, cap: '', why: 'no sales during the tutorial' } };
    gb.garageInit({ defaults: () => ({}), apply() {}, resolved: () => null, isGen: () => true, inGarage: () => true,
                    place: () => null, wear: () => 0, money: v => String(v),
                    saleOf: n => SALE[n] || null, sell: n => { soldN = n; return { ok: true, value: SALE[n].value }; } });
    gb.window.FLEET_SCREEN = { open: () => true, refresh() {} };
    els3.gLoad.on.click();
    const FG = gb.window.GARAGE_SPEC;
    const rowsOf = () => { const o = {}; for (const r of FG.fleet().rows) o[r.name] = r; return o; };
    let rows = rowsOf();
    if (!rows.Cub || !rows.Cub.sale || !rows.Cub.sale.ok || rows.Cub.sale.value !== 35700 || rows.Cub.sale.text !== '35700') throw new Error('the Fleet: no live Sell at its price on the Cub (' + JSON.stringify(rows.Cub && rows.Cub.sale) + ')');
    if (!rows.Jodel || !rows.Jodel.sale || rows.Jodel.sale.ok || !/tutorial/.test(rows.Jodel.sale.why)) throw new Error('the Fleet: the Jodel\'s Sell is not greyed with the tutorial\'s reason');
    if (!rows.Rufus || rows.Rufus.sale) throw new Error('the Fleet: a row the economy does not price (the Rufus) carries a Sell');
    const sold = FG.fleetDo.sell('Cub');
    if (!sold || sold.ok === false || soldN !== 'Cub' || LS.getItem('flydiy.build.Cub') !== null || rowsOf().Cub)
      throw new Error('the Sell: ' + JSON.stringify(sold) + ', sold ' + soldN + ', the slot ' + (LS.getItem('flydiy.build.Cub') ? 'still saved' : 'gone'));
    void asked;
    console.log('PRICE-CAL: the Fleet\'s Sell - live at its price on the Cub, greyed in the tutorial on the Jodel, none on the Rufus; the sale sells and clears the slot (the tile asks first: GATE FLEET)');
  }
  // exercise every wired button (Skin cycles all 3 states)
  // bEdit is the editor door the shelf's move left behind (G63): CAGE_UI_BOOT
  // does not exist in this sandbox, so what it proves is the WIRING — that the
  // handler is on the button and returns cleanly with no editor to open.
  // #bTel went with the bottom bar (the trace is a rail flyout now); #bSkin
  // is still wired and still owns the covering cycle — it simply lives in
  // #flStore and is pressed by the `camera` flyout's pills.
  for (const id of ['bSkin', 'bSkin', 'bSkin', 'bPause', 'bPause',
                    'bEdit', 'bReset'])
    handlers[id] && handlers[id]({ target: els[id] });
  // ---- THE GARAGE (G3.2): selecting the generated build stops the solver ----
  // The observable is the phase rail. script() is what writes HOLDING there,
  // and in the garage script() must not run at all — so if the `!inGarage`
  // guard in the loop is ever lost, this reads HOLDING instead of GARAGE.
  // Physics off while building is the whole point of the phase; a silent
  // regression would mean a slider drag throws away your aeroplane again.
  handlers['selAc']({ target: { value: 'gen' } });
  if (els['phName'].textContent !== 'GARAGE')
    throw new Error(`selecting the garage build did not enter it (${els['phName'].textContent})`);
  frames(240);
  if (els['phName'].textContent !== 'GARAGE')
    throw new Error('the solver stepped in the garage: the loop guard is gone');
  // ---- THE LOAD TEST (BUILD -> LOAD TEST -> FLY) ----
  // The rig is the one thing that moves while the aeroplane is on the stand, so
  // it needs the opposite assertion to the one above: frames must now CHANGE
  // the aeroplane. Driven through the same GARAGE_SPEC surface the panel uses.
  {
    const G = sandbox.garageApi;
    if (!G) throw new Error('the garage bridge was never called');
    if (!G.loadTest) throw new Error('garage bridge has no loadTest');
    if (G.tested()) throw new Error('a freshly built aeroplane must start untested');
    G.loadTest();
    if (els['phName'].textContent !== 'LOAD TEST')
      throw new Error(`load test did not take the rail (${els['phName'].textContent})`);
    let st = G.loadTestState();
    if (!st) throw new Error('load test produced no state');
    for (let i = 0; i < 60 && !G.loadTestState().done; i++) frames(60);
    st = G.loadTestState();
    if (!st.done) throw new Error('load test never finished');
    if (!(st.ultPct > 0)) throw new Error(`no deflection at ultimate (${st.ultPct})`);
    if (!(st.limitPct > 0) || !(st.ultPct > st.limitPct))
      throw new Error(`deflection did not grow with load (${st.limitPct} -> ${st.ultPct})`);
    if (!G.tested()) throw new Error('a finished load test must mark the build tested');
    if (G.markTested) throw new Error('the panel must not write model state');
    console.log(`load test: ${st.verdict} — limit ${st.limitPct.toFixed(2)}% ` +
                `ultimate ${st.ultPct.toFixed(2)}% of semispan`);
    G.endLoadTest();
    if (els['phName'].textContent !== 'GARAGE')
      throw new Error('leaving the load test did not return to the garage');
  }

  // ---- THE ENGINEERING BENCH (G64) ----
  // The bench drives the same rig through its own bridge, so what is asserted
  // here is the BRIDGE: the four calls a live test makes, plus the two the
  // instant test makes, plus the plaque switch that decides whether a build
  // has a certificate at all. The plaque is the one with a real trap in it —
  // it used to post itself on entering the garage, and a regression that
  // brought that back would hand every untested aeroplane a certificate.
  {
    const B = sandbox.benchApi;
    if (!B) throw new Error('the bench bridge was never called');
    for (const k of ['shake', 'densAlt', 'plaque', 'showPhysical', 'loadTest',
                     'loadTestState', 'endLoadTest'])
      if (typeof B[k] !== 'function') throw new Error(`bench bridge has no ${k}`);
    // the plaque is EARNED: off until a test says otherwise, and off again
    // the moment the bench withdraws it
    B.plaque(false);
    if (els['plaque'].classList.contains('on'))
      throw new Error('an untested build must not carry a plaque');
    const sh = B.shake();
    if (!sh || !isFinite(sh.mass))
      throw new Error('the bench check measured nothing');
    B.plaque(true);
    if (!els['pqVerdict'].textContent)
      throw new Error('the plaque posted no verdict');
    console.log(`bench check: ${sh.flyableCircuit ? 'FLIES A CIRCUIT' :
      'WILL NOT FLY A CIRCUIT'} — ${sh.mass.toFixed(0)} kg, climb ` +
      `${sh.climbRate.toFixed(2)} m/s, take-off ${sh.TORun.toFixed(0)} m`);
    // THE DENSITY-ALTITUDE TEST (G72) and the plaque section it earns. The
    // section must NOT be on the plaque before its own test has run — it is a
    // measurement of this aeroplane, and the plaque's whole rule is that a
    // certificate you get for free is not one.
    B.plaque(true);
    if (/thin air/i.test(els['pqRows'].innerHTML))
      throw new Error('the thin-air rows appeared before the test that fills them');
    const da = B.densAlt();
    if (!da || !da.cases || da.cases.length < 2)
      throw new Error('the density-altitude test measured nothing');
    const hot = da.cases.filter(c => c.id === 'hot')[0];
    if (!(hot.densAlt > 1000) || !(hot.TORun > 0) || !isFinite(hot.climbRate))
      throw new Error(`the hot-and-high case is not a measurement ` +
                      `(DA ${hot.densAlt}, run ${hot.TORun}, climb ${hot.climbRate})`);
    if (!(hot.TORun > da.cases.filter(c => c.id === 'isa')[0].TORun))
      throw new Error('thin air did not lengthen the take-off run');
    B.plaque(true);
    if (!/thin air/i.test(els['pqRows'].innerHTML))
      throw new Error('the plaque did not grow its thin-air section');
    console.log(`bench density altitude: DA ${hot.densAlt.toFixed(0)} m — ` +
      `${hot.TORun.toFixed(0)} m take-off, ${hot.climbRate.toFixed(2)} m/s climb on ` +
      `${(hot.power * 100).toFixed(0)}% power, service ceiling ` +
      `${da.serviceCeiling == null ? '> ' + da.ceilingCap : da.serviceCeiling.toFixed(0)} m`);
    // THE CROSSWIND LIMIT (G193.2) rode the test flight's report; since A9 it
    // is the crosswind CARD's own sheet (`xwind`) and the plaque prints it in
    // its own section, IN A CROSSWIND — with the roll and the lift-off
    // heading beside it, the row's own bound, and the first rung that failed.
    // Restored the way a saved certificate comes back, so the round trip is
    // the thing tested.
    B.restoreSheets({ flight: { t: 300, report: {
      outcome: 'completed', verdicts: [],
      landing: { run: 152, sink: 0.8, V: 20, offCentre: 0.1, pastAim: 10 } } },
      xwind: { result: { limit: 2, cap: 10, band: 12.5, roll: 10.11, e: 0.227, failW: 4, failWhy: 'off the edge line', runs: [] }, runs: [] } });
    B.plaque(true);
    {
      const h = els['pqRows'].innerHTML;
      if (!/crosswind limit/.test(h))
        throw new Error('the plaque did not print the crosswind limit');
      if (!/in a crosswind/i.test(h) || !/first rung failed/.test(h) || !/4\.0 m\/s · off the edge line/.test(h))
        throw new Error('the crosswind has no section of its own, or the failed rung is not on it');
      if (!/2\.0 m\/s/.test(h) || !/roll 10\.1 m/.test(h) || !/13\u00b0 off/.test(h))
        throw new Error('the crosswind row does not carry its limit, roll and heading: ' +
                        (h.match(/crosswind limit[^<]*<[^>]*>[^<]*/) || [''])[0]);
      if (!/\u2265 4 m\/s/.test(h))
        throw new Error('the crosswind row does not print its bound');
    }
    B.restoreSheets({ xwind: { result: { limit: null, cap: 10, band: 12.5, roll: 3.2, e: 0.02, failW: null, failWhy: null, runs: [] }, runs: [] } });
    B.plaque(true);
    if (!/&gt; 10 m\/s|> 10 m\/s/.test(els['pqRows'].innerHTML))
      throw new Error('a limit above the cap does not print as "> cap"');
    console.log('bench crosswind limit: the plaque row reads 2.0 m/s · roll 10.1 m · 13° off, and "> 10 m/s" above the cap');
    // G2273 (ACCEPT): PROVED IN FLIGHT - off the plaque until the build's logbook holds a valid leg; its rows when it
    // does (the real accept_rec.js over a signed record the core measured off a steady 5-min leg); WITHDRAWN under
    // another fingerprint (the bench's stickers' rule)
    {
      vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'accept_rec.js'), 'utf8'), sandbox, { filename: 'accept_rec.js' });
      const W = sandbox.window, keepG = W.GARAGE_SPEC, keepFp = W.BENCH_FP;
      const smp = [];
      for (let i = 0; i <= 300; i++) smp.push({ t: 200 + i, alt: 300, tas: 35.25, gs: 35.25, vs: 0, bank: 0, E: 32.4 - 10.887 * i / 3600, kind: 'fuel', thr: 0.75, box: true });
      const meas = sandbox.acceptLegMeasure(smp, { E0: 32.4, kind: 'fuel', kgL: 0.72, thr: 0.75, alt: 300 });
      const rec = sandbox.acceptSign(meas, { fp: 'abcd1234', when: '2026-10-07', thr: 0.75, alt: 300, legMin: 5, load: { occupants: 1, payloadKg: 122, massKg: 476 } });
      const LOG = { built: null, tests: [], flights: [], accept: [] };
      W.GARAGE_SPEC = Object.assign({}, keepG || {}, { log: () => LOG });
      W.BENCH_FP = () => 'abcd1234';
      try {
        B.plaque(true);
        if (/proved in flight/i.test(els['pqRows'].innerHTML)) throw new Error('the proved-in-flight section is on the plaque with no leg flown');
        LOG.accept.push(rec);
        B.plaque(true);
        const h = els['pqRows'].innerHTML;
        if (!meas.valid || !/proved in flight/i.test(h) || !/126\.9 km\/h TAS|127 km\/h TAS/.test(h) || !/endurance flown/.test(h) || !/range flown/.test(h) || !/burn flown/.test(h))
          throw new Error('the plaque did not print the acceptance leg: ' + (h.match(/proved in flight[\s\S]{0,300}/i) || [''])[0]);
        W.BENCH_FP = () => 'ffff0000';
        B.plaque(true);
        if (!/withdrawn/.test(els['pqRows'].innerHTML) || /range flown/.test(els['pqRows'].innerHTML))
          throw new Error('a leg flown on another build is not withdrawn from the plaque');
      } finally { W.GARAGE_SPEC = keepG; W.BENCH_FP = keepFp; B.plaque(true); }
      console.log('accept: the plaque has no proved-in-flight rows without a leg, prints the leg (127 km/h TAS, ' + meas.enduranceMin + ' min, ' + meas.rangeKm + ' km), and withdraws it under another fingerprint');
    }
    // the live test, through the bench's own calls
    B.showPhysical(true);
    B.loadTest();
    for (let i = 0; i < 60 && !B.loadTestState().done; i++) frames(60);
    const ls = B.loadTestState();
    if (!ls.done) throw new Error('the bench never finished the wing loading');
    if (!(ls.ultPct > ls.limitPct) || !(ls.limitPct > 0))
      throw new Error(`bench wing loading did not grow with load ` +
                      `(${ls.limitPct} -> ${ls.ultPct})`);
    console.log(`bench wing loading: ${ls.verdict} — limit ` +
      `${ls.limitPct.toFixed(2)}% ultimate ${ls.ultPct.toFixed(2)}% of semispan`);
    B.endLoadTest();
    B.showPhysical(false);
    B.plaque(false);
    if (els['plaque'].classList.contains('on'))
      throw new Error('withdrawing the plaque left it on screen');
  }

  // ---- ONE ROOM (G65) ----
  // `build & fly` is retired: the export is a STEP inside rolling out and
  // inside running a test, not a third button between them. If it ever comes
  // back as a button, the intermediate stop comes back with it.
  if (handlers['edFly'])
    throw new Error('build & fly came back — the middle step is back with it');
  if (typeof sandbox.window.BUILD_SYNC !== 'function')
    throw new Error('rolling out has no way to commit the editor');
  // ROLL OUT READS THE CERTIFICATE and is NEVER locked. The label is the whole
  // mechanism: a locked button would be the game refusing to let you build a
  // bad aeroplane, which is the one thing the roadmap says it must not do.
  {
    const say = () => els['bGo'].textContent;
    sandbox.window.BENCH_STATE = () => ({ any: false, passed: false });
    sandbox.window.BENCH_CHANGED();
    if (say() !== 'Roll out untested')
      throw new Error(`untested build did not say so ("${say()}")`);
    if (els['bGo'].disabled)
      throw new Error('roll out must never be locked');
    sandbox.window.BENCH_STATE = () => ({ any: true, passed: true });
    sandbox.window.BENCH_CHANGED();
    if (say() !== 'Roll out & fly')
      throw new Error(`a passed build still read untested ("${say()}")`);
    console.log('roll out reads the certificate, and is never locked');
  }

  // ---- TWO INTERFACES (G86) ----
  // The mode is the whole chantier, so the mode is what is asserted: the
  // garage must be in WORKSHOP and rolling out must put it back in FLIGHT.
  // Before G86 this was a dozen rules each hiding one thing, and the one
  // nobody wrote was `#card` — which is why the old aircraft card was
  // rendering underneath the new name chip.
  {
    const cls = sandbox.document.body.classList;
    if (!cls.contains('mode-ws'))
      throw new Error(`the garage is not in workshop mode (${cls})`);
    if (cls.contains('mode-fly'))
      throw new Error('the garage is in both modes at once');
    console.log('mode: workshop in the garage');
  }

  // ---- THE EDITOR PANEL (G77) ----
  // The bridge, and the one thing it is for: the panel says how wide it has
  // become and the game's HUD moves over. If the width call ever stops
  // arriving, the bottom bar's right-hand end goes back under an opaque
  // 640 px panel and nothing on screen says why.
  {
    const E = sandbox.editorApi;
    if (!E) throw new Error('the editor panel bridge was never called');
    for (const k of ['panelWidth', 'isGen', 'inGarage'])
      if (typeof E[k] !== 'function') throw new Error(`editor bridge has no ${k}`);
    // the width the panel reports has to arrive as the inset the render is
    // laid out against — that chain is what keeps the aeroplane centred in
    // what you can actually see (G77.1), and it is one call long
    const b = sandbox.document.body;
    E.panelWidth(92);
    if (b.style.getPropertyValue('--ws-right') !== '92px')
      throw new Error(`the panel's width did not reach the render's inset ` +
        `(${b.style.getPropertyValue('--ws-right')})`);
    E.panelWidth(640);
    if (b.style.getPropertyValue('--ws-right') !== '640px')
      throw new Error('the inset did not follow the panel back');
    console.log('editor panel bridge wired; width reaches the inset');
  }

  // ...and ROLL OUT commits it: physics back on, autopilot flying the circuit
  handlers['bGo']();
  frames(240);
  if (els['phName'].textContent === 'GARAGE')
    throw new Error('roll out did not leave the garage');
  {
    const cls = sandbox.document.body.classList;
    if (!cls.contains('mode-fly') || cls.contains('mode-ws'))
      throw new Error(`roll out did not switch the interface (${cls})`);
  }
  console.log(`garage -> roll out -> ${els['phName'].textContent}, mode: flight`);

  // ---- SKIP TO LINE-UP (G771): offered while taxiing, lands on the hold, then stands down --------
  {
    const P = sandbox.window.FLIGHT_PROBE, b = els['bSkip'];
    if (!b || b.hidden) throw new Error('#bSkip is not offered on a taxi start (G771)');
    if (b.disabled) throw new Error('#bSkip is disabled while the aeroplane taxis (phase ' + P.ap().phase + ')');
    const c0 = P.sim().cgPos();
    handlers['bSkip']();
    frames(6);
    const ph = P.ap().phase, cg = P.sim().cgPos();
    if (!['STOP', 'HOLD', 'ROLL'].includes(ph)) throw new Error('the skip handed the pilot ' + ph + ', not the hold');
    if (Math.abs(cg[2]) > 1.5 || cg[0] > -40) throw new Error('the skip did not land on the HOME hold (cg ' + cg.map(v => v.toFixed(1)).join(', ') + ')');
    if (P.sim().wheelsOnGround() < 2) throw new Error('the skip left the aeroplane off its wheels');
    if (!b.disabled) throw new Error('#bSkip still offered at the hold');
    console.log('skip to line-up: ' + Math.hypot(cg[0] - c0[0], cg[2] - c0[2]).toFixed(0) + ' m from the taxi to the hold, pilot in ' + ph + ', the button stands down');
    // G3325 (AP-TOGGLE): the permanent toggle - in sight in flight, the autopilot by default, handed over and back through
    // the published state (the story's cards read it), the button's words following
    {
      const AP = sandbox.window.FLYDIY_AP, bAP = els['bAP'];
      if (!AP) throw new Error('FLYDIY_AP is not published (G3325)');
      if (!bAP) throw new Error('#bAP, the autopilot toggle, is missing (G3325)');
      if (!AP.autopilot()) throw new Error('the flight did not start on the autopilot (G3120 / G3325)');
      if (bAP.hidden) throw new Error('#bAP is hidden in flight (G3325: always in sight)');
      AP.set(false);
      if (!AP.manual()) throw new Error('FLYDIY_AP.set(false) did not hand the aeroplane over');
      if (!/^Manual/.test(bAP.textContent)) throw new Error('#bAP says ' + JSON.stringify(bAP.textContent) + ' by hand');
      AP.set(true);
      if (!AP.autopilot()) throw new Error('FLYDIY_AP.set(true) did not give the aeroplane back');
      if (!/^Autopilot: ON/.test(bAP.textContent)) throw new Error('#bAP says ' + JSON.stringify(bAP.textContent) + ' on the autopilot');
      console.log('the autopilot toggle (G3325): in sight, on by default, handed over and back');
    }
    // CONTROLS-STRIP (the user 16 Nov, variant A): the hands at the bottom of the flight screen - shown in flight by
    // default, amber/AP on the autopilot and white/HAND by hand, its marks moved by transforms off sim.ctl, the gear cell
    // only on a retractable, and Graphics > interface > controls strip turning it off and back on
    {
      const AP = sandbox.window.FLYDIY_AP, G = sandbox.window.GFX, s = sandbox.window.FLIGHT_PROBE.sim();
      frames(12);
      const cs = els['ctlStrip'];
      if (!cs) throw new Error('#ctlStrip was never asked for (app.js ctlStrip, CONTROLS-STRIP)');
      if (cs.hidden) throw new Error('#ctlStrip is hidden in flight (CONTROLS-STRIP: on by default)');
      if (!cs.classList.contains('ap') || els['csTag'].textContent !== 'AP') throw new Error('#ctlStrip is not amber/AP on the autopilot (tag ' + JSON.stringify(els['csTag'].textContent) + ')');
      const tf = els['csDot'] && els['csDot'].style.transform;
      if (!/^translate\(-?\d+(\.\d)?px,-?\d+(\.\d)?px\)$/.test(tf || '')) throw new Error('the stick dot is not moved by its transform (' + JSON.stringify(tf) + ')');
      const thrT = els['csThrT'].textContent, want = Math.round(Math.max(0, Math.min(1, s.ctl.thr || 0)) * 100) + ' %';
      if (!/^\d+ %$/.test(thrT)) throw new Error('the strip\'s throttle reads ' + JSON.stringify(thrT));
      if (!/^scaleY\(/.test(els['csThr'].style.transform || '')) throw new Error('the throttle bar is not scaled by its transform');
      const retract = typeof (s.out && s.out.gear) === 'number';
      if (els['csGearC'].hidden === retract) throw new Error('the gear cell is ' + (retract ? 'hidden on a retractable' : 'shown on a fixed gear'));
      AP.set(false); frames(12);
      if (cs.classList.contains('ap') || !cs.classList.contains('hand') || els['csTag'].textContent !== 'HAND') throw new Error('#ctlStrip did not turn white/HAND by hand');
      AP.set(true); frames(12);
      if (!cs.classList.contains('ap')) throw new Error('#ctlStrip did not turn amber again when the autopilot took it back');
      if (!G || !G.GROUPS.some(g => g.k === 'ui' && g.rows.includes('ctlstrip'))) throw new Error('Graphics has no interface fold with the controls strip');
      G.set('ctlstrip', 'off'); frames(12);
      if (!cs.hidden) throw new Error('#ctlStrip still shown with Graphics > interface > controls strip off');
      G.set('ctlstrip', 'on'); frames(12);
      if (cs.hidden) throw new Error('#ctlStrip did not come back with the switch on');
      console.log('the controls strip (CONTROLS-STRIP): in flight by default, AP amber / HAND white, transforms only, throttle ' + thrT +
                  ' (ctl ' + want + '), gear cell ' + (retract ? 'shown (retractable)' : 'hidden (fixed gear)') + ', the interface switch off and on');
    }
  }

  // ---- THE RAILS (G760, the Jolene playtest §3): five items, folds, DEV behind a toggle, nothing lost --------
  // Walked through the rail's own census (FLYDIY_RAIL.census: the item built with every fold open, nothing saved):
  // every item builds without a section throwing, holds the sections it declares, and reaches the controls the
  // fourteen old items reached; every old item's name still opens its new home; every row the graphics menu
  // mounted as one flat list is reached through the rail; the test mode without physics holds the solver.
  // ONE GRAPHICS SCREEN (WS-297, c99a4d442, the user's ruling; hotfix 165; rows rewritten by REDS 13 Dec, A0's ask): the
  // narrow settings column is retired - the rail's GRAPHICS mounts no gfx.* folds and no option rows, only the door
  // ('graphics screen' > 'Open graphics settings', GFX.screen.open) and the rows the hosts still place there (the
  // measured line, the storage line; the map row, the meter and the log where a host has no folds). Every option is
  // reached ON THE SCREEN: each one on a page of GFX.screen.pages() (checked below; exactly one page = GATE GFX's row
  // 'the screen: every option on exactly one page'), and both rails' graphics item opens that screen.
  {
    const R = sandbox.window.FLYDIY_RAIL, G = sandbox.window.GFX;
    if (!R) throw new Error('FLYDIY_RAIL is not published (G760)');
    if (!G || !G.GROUPS) throw new Error('the graphics menu did not run, or has no GROUPS');
    const items = R.items();
    const main = items.filter(i => !i.dev);
    if (items.map(i => i.k).join() !== 'fly,view,sky,graphics,audio,dev') throw new Error('the rail is ' + items.map(i => i.k).join() + ', not FLY / VIEW / SKY & WORLD / GRAPHICS / SOUND / DEV');   // (SOUND: G1600)
    if (main.length < 4 || main.length > 6) throw new Error(main.length + ' main rail items (the user: "not much more than 4-6")');
    if (R.dev() !== false) throw new Error('DEV is on the rail by default (it is behind its toggle)');
    // every old item (the fourteen of FL_RAIL before G760, the WORLD flyout) and every new section has a home
    const OLD = ['camera', 'instruments', 'map', 'trace', 'air', 'start', 'patterns', 'engines', 'controls',
                 'night', 'clouds', 'weather', 'graphics', 'ground', 'world'];
    const NEW = ['route', 'screen', 'scenery', 'log', 'overlays'];
    for (const k of OLD.concat(NEW))
      if (!R.home(k) && !items.some(i => i.k === k)) throw new Error('the old rail item / section `' + k + '` has no home');
    // what each item must reach (a row or a pill each) - one or more per old item, and the moved rows
    const WANT = {
      fly: ['from', 'to', 'taxi out', 'draw on the map',   // G3070: FLY > drawn route, through route_lazy.js's door
            'taxi graph', 'glide slopes', 'engine', 'lever', 'thrust', 'sync levers', 'the pilot', 'map the controls…',
            // G3324: the personality row moved to DEV (PERSONA_ROWS below - the player's autopilot is the expert)
            ],
      view: ['field of view', 'level horizon', 'lead the turn', 'small',   // G3646: 'free' with DEV on only (below)
             'show', 'large', 'north up', 'the three', 'frame rate', 'fps meter', 'screenshot'],
      sky: ['outside air', 'density altitude', 'wind', 'gusts', 'time of day', 'world'],
      graphics: ['graphics screen', 'Open graphics settings'],   // WS-297: the door to the screen (its options: the screen's pages, below)
      audio: ['sound', 'master', 'engine', 'airframe', 'environment', 'music', 'interface', 'mute when unfocused', 'headset', 'music in flight'],   // G1600 (audio.js); G1722: the engine apart, 'aircraft' is the airframe
      dev: ['physics', 'enter the test mode', 'the world editor (F9)', 'the scenery editor', 'flight log', 'save log', 'previous session', 'the F8 panel'],
    };
    // the covering's pills show while #bSkin does (applySkinVis hides it with no model on the stand - this stub's case)
    const skinShown = els['bSkin'] && els['bSkin'].style.display !== 'none';
    if (skinShown) WANT.dev.push('the covering', 'covered', 'frame', 'overlay');
    // G2085 (PILOT-PERSONA) -> G3324 (the user, 19 Oct: the player's autopilot is ALWAYS the expert, the persona DEV's): the
    // personality row, every person, and the custom person's knobs (the census opens the fold) - reached with DEV on only
    const PERSONA_ROWS = ['personality', 'Expert', 'Club', 'Student', 'Bush', 'Ham-fist', 'Custom', 'custom pilot', 'start from', 'reaction', 'hands', 'grip',
                          'unsteadiness', 'over-rotation', 'flare height', 'decisions', 'bank', 'comfort g', 'field technique', 'slips', 'step hold'];   // G2460 (t66): + decisions
    const reached = { rows: [], pills: [] };
    for (const it of items) {
      const c = R.census(it.k);
      if (c.errors.length) throw new Error('the ' + it.k + ' rail: a section threw: ' + c.errors.join('; '));
      const secs = it.secs;   // (WS-297: graphics declares none - its folds left with the narrow column)
      if (c.sections.join() !== secs.join()) throw new Error('the ' + it.k + ' rail built sections ' + c.sections.join() + ', declared ' + secs.join());
      const have = new Set(c.rows.concat(c.pills));
      const miss = WANT[it.k].filter(x => !have.has(x));
      if (miss.length) throw new Error('the ' + it.k + ' rail does not reach: ' + miss.join(', '));
      reached.rows.push(...c.rows); reached.pills.push(...c.pills);
      console.log('rail ' + it.k + (it.dev ? ' (behind the dev toggle)' : '') + ': ' + c.sections.join(' / ') + ' - ' + c.rows.length + ' rows, ' + c.pills.length + ' pills' +
                  (it.k === 'dev' && !skinShown ? ' (the covering hidden with #bSkin: no model on the stand here)' : ''));
    }
    // G3324: with DEV off the player's FLY has no personality row and the autopilot handed is the expert; with DEV on the
    // whole person is there (every person and the custom person's knobs)
    {
      const c0 = R.census('fly'), h0 = new Set(c0.rows.concat(c0.pills));
      if (h0.has('personality')) throw new Error('the personality row is in the player FLY with DEV off (G3324: the player flies the expert)');
      const P = sandbox.window.FLYDIY_PERSONA;
      if (P && P.get().profile !== 'expert') throw new Error('DEV off: the autopilot handed is ' + JSON.stringify(P.get().profile) + ', not the expert (G3324)');
      // G3646 (GAME-MENUS; the user 25 Oct: the eye is chase / interior, the free camera DEV's): VIEW's 'free' pill with DEV on only
      const v0 = R.census('view');
      if (v0.pills.includes('free')) throw new Error('the free camera is in the player VIEW with DEV off (G3646: DEV only)');
      R.dev(true);
      const c1 = R.census('fly'), h1 = new Set(c1.rows.concat(c1.pills));
      const v1 = R.census('view');
      R.dev(false);
      if (!v1.pills.includes('free')) throw new Error('DEV on: VIEW does not reach the free camera (G3646)');
      reached.pills.push('free');
      const miss = PERSONA_ROWS.filter(x => !h1.has(x));
      if (miss.length) throw new Error('DEV on: FLY does not reach the persona: ' + miss.join(', '));
      reached.rows.push(...c1.rows); reached.pills.push(...c1.pills);
      console.log('the persona (G3324): DEV off - none, the expert flies; DEV on - ' + PERSONA_ROWS.length + ' rows and pills');
    }
    if (R.current() !== null) throw new Error('the census left a flyout open (' + R.current() + ')');
    // G3070 (ROUTE-LAZY): FLY > drawn route unfolded (the census opens every fold) is the drawing's first demand: its file
    // asked for, once (route_lazy.js asks in a microtask: let it)
    await new Promise(r => setImmediate(r));
    if (routeFetched.join() !== sandbox.window.FLYDIY_ROUTE_SRC) throw new Error('FLY > drawn route opened: the drawing\'s file asked for ' + routeFetched.length + ' times (' + routeFetched.join(', ') + '), once expected');
    console.log('FLY > drawn route opened: ' + routeFetched[0] + ' asked for once (its first demand)');
    if (R.dev() !== false) throw new Error('the census of DEV put DEV on the rail (a census saves nothing)');
    // NO GRAPHICS ROW LOST: the menu as the one flat list it was, counted, against the rows the rail reaches
    {
      const flat = { rows: [], pills: [] };
      const stubEl = () => ({ appendChild() {}, classList: { add() {} }, textContent: '', isConnected: false });
      G.mount(stubEl(), { row: (h, l) => { flat.rows.push(l); return stubEl(); },
                          pills: (h, list) => { for (const o of list) flat.pills.push(o.label); return stubEl(); }, note: () => stubEl() });
      const lostR = flat.rows.filter(r => !reached.rows.includes(r)), lostP = flat.pills.filter(p => !reached.pills.includes(p));
      if (lostR.length || lostP.length) throw new Error('graphics rows lost on the way to the rail: ' + lostR.concat(lostP).join(', '));
      console.log('graphics: ' + flat.rows.length + ' rows and ' + flat.pills.length + ' pills flat, every one reached through the rail (the door + the map, the meter, the log)');
    }
    // EVERY OPTION REACHABLE ON THE SCREEN (WS-297): the door opens GFX.screen; every option of the menu sits on one of its
    // pages ('water' stands for the water and its mirror, as GATE GFX reads it); exactly one page is GATE GFX's row
    {
      const SCR = G.screen;
      if (!SCR || typeof SCR.open !== 'function' || typeof SCR.pages !== 'function') throw new Error('GFX.screen (the one graphics screen, WS-297) is not published');
      const onPage = new Set([].concat(...SCR.pages().map(c => c.rows)).map(k => k === 'waterDetail' ? 'water' : k));
      const off = G.OPTIONS.map(o => o.k).filter(k => !onPage.has(k));
      if (off.length) throw new Error('graphics options on no page of the screen (unreachable): ' + off.join(', '));
      console.log('the graphics screen: ' + G.OPTIONS.length + ' options, every one on a page (' + SCR.pages().map(c => c.k).join(' ') + ')');
    }
    // AN OLD NAME OPENS ITS NEW HOME, its fold open (the day panel's door to the clouds, the refreshes)
    // (WX-MENU 23 Dec: the clouds' render look lives in DEV - the decks are the weather menu's rows)
    for (const [old, home] of [['clouds', 'dev'], ['camera', 'view'], ['engines', 'fly'], ['air', 'sky'], ['world', 'dev']]) {
      R.open(old);
      const sec = old === 'air' ? 'weather' : old;
      if (R.current() !== home || !R.shown().includes(sec)) throw new Error('open(' + old + ') opened ' + R.current() + ' with ' + R.shown().join(',') + ', not ' + home + ' > ' + sec);
      R.open(null);
    }
    if (R.dev() !== true) throw new Error('opening a DEV section by name did not show DEV');
    R.dev(false);
    // THE TEST MODE WITHOUT PHYSICS: held, the aeroplane still, DEV on the rail; left, the flight back
    {
      const P = sandbox.window.FLIGHT_PROBE, SC = sandbox.window.SCENERY;
      if (!SC) throw new Error('window.SCENERY is gone');
      R.open('scenery');
      if (R.current() !== 'dev' || !R.shown().includes('scenery')) throw new Error('the test mode section did not open');
      // the free camera keeps its own clock (performance.now), which this sandbox never had: lent for the test mode
      // only, so no other path of this gate starts timing itself
      const hadPerf = 'performance' in sandbox;
      if (!hadPerf) sandbox.performance = { now: () => Date.now() };
      SC.enter();
      if (!SC.on) throw new Error('SCENERY.enter() did not take');
      const c0 = P.sim().cgPos().slice();
      frames(60);
      const c1 = P.sim().cgPos();
      if (Math.hypot(c1[0] - c0[0], c1[1] - c0[1], c1[2] - c0[2]) > 1e-9) throw new Error('the solver stepped in the test mode');
      const c = R.census('dev');
      if (!c.pills.includes('leave the test mode')) throw new Error('the test mode offers no way out on DEV');
      SC.leave();
      if (SC.on) throw new Error('SCENERY.leave() did not take');
      frames(10);
      if (!hadPerf) delete sandbox.performance;
      R.open(null); R.dev(false);
      console.log('the test mode: entered from DEV, the solver held 60 frames, its way out offered, left');
    }
    // THE SHED'S RAIL mirrors it where it mounts the same panels: the clouds a fold of `night`, the graphics item opening
    // the one graphics screen as the flight rail's does (WS-297) (editor.js is not executed here - its table is read, as GATE VIEW reads it)
    {
      const ed = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'editor.js'), 'utf8');
      const at = ed.indexOf('const RAIL = ['), st = ed.indexOf('[', at);
      let d = 0, en = -1; for (let i = st; i < ed.length; i++) { if (ed[i] === '[') d++; else if (ed[i] === ']' && !--d) { en = i + 1; break; } }
      const ER = vm.runInNewContext('(' + ed.slice(st, en) + ')');
      if (ER.some(t => t.k === 'clouds')) throw new Error('the shed rail still has a clouds item (a fold of night since G760)');
      const toScreen = /if \(k === 'graphics' && (?:!flCensus && )?window\.GFX && window\.GFX\.screen\) \{[^}]*window\.GFX\.screen\.open\(\);/;
      if (!/ED_HOME = \{ clouds: 'night' \}/.test(ed) || !toScreen.test(ed))
        throw new Error('the shed rail does not route clouds to night, or its graphics item does not open the graphics screen');
      if (!toScreen.test(fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'app.js'), 'utf8'))) throw new Error('the flight rail\'s graphics item does not open the graphics screen');
      console.log('the shed rail: ' + ER.length + ' items (' + ER.map(t => t.k).join(' ') + '), the clouds a fold of night; both rails\' graphics open the one screen');
    }
    // THE KEYS ARE WHERE THEY WERE: F8 the developer panel, F9 the WORLD rail
    for (const [f, key] of [['dev_panel.js', 'F8'], ['world_rail.js', 'F9']])
      if (fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', f), 'utf8').indexOf("e.code !== '" + key + "'") < 0)
        throw new Error(f + ' lost its ' + key + ' key');
  }

  // ---- THE SEAM (G86), asserted on the built artifact's own markup --------
  // The two interfaces are two CONTAINERS, and the value of that is entirely
  // in nothing straddling them. Checked here rather than in a gate of its own
  // because this is where the UI is already exercised, and checked against the
  // ARTIFACT rather than against src/ because the artifact is what ships.
  {
    const body = html.slice(html.indexOf('<canvas id="c">'));
    const iUI = body.indexOf('<div id="ui">');
    const iWS = body.indexOf('<section id="wsUI"');
    if (iUI < 0 || iWS < 0) throw new Error('the two interface layers are not both there');
    if (iWS < iUI) throw new Error('#wsUI is not after #ui — the seam is inside out');
    // THE FLIGHT LAYER, REBASELINED (the flight-interface handoff). Four
    // surfaces and nothing in two of them: the top bar (#flTop — the brief
    // #flPlate, its folded line #flLine, the notice #flNotice and the verbs
    // #flActs), the look rail (#flRail + #flFly), the PFD (#pfd, with the
    // phase rail #rail inside it) and the summoned panels (#mmp, #telp,
    // #arrCard). #flStore holds the selects the plate is a view over, which
    // is the whole reason this redesign added no second source of truth.
    const flight = ['flStore', 'selAc', 'flTop', 'flPlate', 'flSlots',
                    'flLine', 'flNotice', 'flActs', 'bGo', 'bHangar2',
                    'flRail', 'flFly', 'pfd', 'rail', 'phName', 'phNext', 'track',
                    'telp', 'mmp',
                    // the ARRIVAL CARD — the flight's ending is flight chrome
                    // by definition, and its two buttons belong to the FLIGHT
                    // (the ways out of the SCREEN are the top row's verbs)
                    'arrCard', 'bLog', 'bWhy'];
    const workshop = ['edWrap', 'edView', 'edInfo',
                      'edTree', 'edRows', 'edRail', 'plaque', 'edBench',
                      'edShelf', 'edViewTabs', 'edTabShape', 'edTabFinish',
                      'edTabWear',                 // WEAR-TAB (2026-11-05): the third view
                      // 2026-08-31: the THIRD view (the design tiles), and
                      // the chrome re-cut around the FILE RIBBON — the shelf
                      // rides #edTopBar now, the look rail sits in #edBotBar,
                      // ROLL OUT is its own floating action, and the ribbon
                      // carries the build's name (#fbName) and the birth
                      // flow's door (#gNew).
                      'edTabDesign', 'edTopBar', 'edBotBar', 'edActs',
                      'edRoll', 'fbName', 'gNew',
                      // THE ABOUT LINE. `#credit` rode the flight bar until
                      // the flight rebaseline; it is a credit, not a HUD
                      // element, and CC-BY's requirement is VISIBLE
                      // attribution — so it lives in the information panel,
                      // which is on screen for as long as you are building.
                      // It is asserted on BOTH sides on purpose: that it is
                      // still in the artifact at all is the licence term.
                      'credit'];
    // ...AND WHAT WAS RETIRED STAYS RETIRED. Each of these was a SECOND door
    // to a room that already had one, which is the failure this screen keeps
    // having: `edVerbs` put the two actions in the opposite corner from the
    // rail, `edRunBench` scrolled to and pressed a button already on screen in
    // the information panel, and `edPropFoot` held two controls that act on
    // the selection at the far end of a scroll from the name of it. An id that
    // comes back is a door that came back.
    const retired = ['edVerbs', 'edRunBench', 'edPropFoot',
                     // G108: the shed is a tree ROOT, so its sheet, the sheet's
                     // body and the scrim that dimmed the view behind it all
                     // go. UI-MODEL section 2.4 reserves one sheet for the
                     // FLEET RACK and that chantier writes its own.
                     'edShed', 'shedBody', 'edScrim',
                     // 2026-08-31: SAVE lives on the file ribbon (#gSave, the
                     // shelf's one handler); a second save verb was a second
                     // thing that could disagree about what save means.
                     'edSave',
                     // G135: #edStand borrowed the game's aircraft select to
                     // ask WHICH AEROPLANE. The seven hand fiches are gate
                     // subjects and the select holds one hidden option now,
                     // so the section was dressing an empty box. The FLEET
                     // RACK answers that question next, over YOUR builds.
                     'edStand', 'shAc',
                     // THE FLIGHT REBASELINE'S OWN RETIREMENTS. `card` was the
                     // aircraft card and `brand` the game's name printed over
                     // its own render; `bottom` was one wrapping row of eight
                     // controls; `bTel` opened a panel the rail now summons;
                     // `hint` was permanent chrome for a sentence you read
                     // once (it is #flHint, shown on the first flight only);
                     // `grid` and `legend`'s twelve cells became three PFD
                     // readouts, six instrument toggles and two rows in `air`;
                     // `bAgain`/`bHangar` were the old card's ways out of the
                     // SCREEN, and the top row's verbs are that now.
                     'card', 'brand', 'bottom', 'bTel', 'hint', 'grid',
                     'bAgain', 'bHangar'];
    for (const id of flight) {
      const at = body.indexOf(`id="${id}"`);
      if (at < 0) throw new Error(`flight chrome missing: ${id}`);
      if (at > iWS) throw new Error(`${id} is FLIGHT chrome sitting inside the workshop layer`);
    }
    for (const id of workshop) {
      const at = body.indexOf(`id="${id}"`);
      if (at < 0) throw new Error(`workshop chrome missing: ${id}`);
      if (at < iWS) throw new Error(`${id} is WORKSHOP chrome sitting outside its layer`);
    }
    // ---- AND THE LAYER'S TAGS BALANCE ---------------------------------
    // A missing `</div>` does not throw, does not warn, and does not show up
    // in any gate that reads ids: the browser simply nests everything after it
    // inside the element that never closed. Measured, the hard way — one lost
    // close tag on #flFly put the map and the trace inside a hidden flyout,
    // and every id assertion above still passed. The parser is deliberately
    // crude (this is generated markup, not the web) and its only job is to say
    // that what opens, closes, in order.
    {
      const VOID = new Set(['br', 'hr', 'img', 'input', 'meta', 'link',
                            'path', 'option', 'source', 'use']);
      const layer = body.slice(iUI, iWS).replace(/<!--[\s\S]*?-->/g, '');
      const stack = [];
      const re = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)[^>]*?(\/?)>/g;
      let m;
      while ((m = re.exec(layer))) {
        const tag = m[2].toLowerCase();
        if (VOID.has(tag) || m[3]) continue;
        if (m[1]) {
          if (!stack.length || stack[stack.length - 1] !== tag)
            throw new Error(`#ui markup: </${tag}> closes ` +
              `${stack.length ? '<' + stack[stack.length - 1] + '>' : 'nothing'}`);
          stack.pop();
        } else stack.push(tag);
      }
      if (stack.length)
        throw new Error(`#ui markup: ${stack.length} unclosed tag(s), ` +
          `outermost <${stack[0]}> — everything after it is nested inside it`);
    }

    for (const id of retired)
      if (body.indexOf(`id="${id}"`) >= 0)
        throw new Error(`retired chrome is back: ${id} (G107 removed it — ` +
          'if it is wanted again, say why here rather than deleting this line)');
    // THE INTERIOR VIEW IS A CONTRACT BETWEEN TWO FILES, and neither half is
    // any use alone: the crew layer publishes where the pilot's eyes are, and
    // the camera reads it. Delete the publish and the preset silently frames
    // nothing; delete the read and the marker is computed for no one. Both
    // sides are asserted against the artifact, which is where they have to
    // meet.
    for (const [what, needle] of [
      ['the crew layer publishes the eye point', 'window.CAGE_CREW_EYE = {'],
      ['the camera reads it', 'const E = window.CAGE_CREW_EYE;'],
      ['the preset is gated on a pilot', "!window.CAGE_CREW_EYE"],
    ]) if (html.indexOf(needle) < 0)
      throw new Error(`the interior view is half-wired: ${what} — not found`);
    // THE COWL GETS OUT OF THE WAY is a contract across three files, and the
    // interesting failures are all in the parts that are NOT the ghost itself:
    // the layer has to read the dial, the rail has to keep offering it (or the
    // builder cannot take it back), and the join has to reset it (or a ghosted
    // cowl flies transparent). Asserted against the artifact, which is where
    // the three have to meet.
    //
    // EVERY NEEDLE IS CODE, NOT PROSE. The block's own comments name `cowl α`
    // and VIEW_STATE, so a check on those words would pass on the explanation
    // rather than the mechanism — the trap this arc fell into three times.
    // RE-PINNED (WS-147, the user 1 Dec: "These views should not enable or disable auto, always manual and stay
    // there"; A0: the engine's ghost becomes a manual "ghost cowl" toggle, default off): the ghost no longer fires on
    // selecting the engine in the livery view - it is the builder's own box beside the dial; the contract it keeps:
    // a stated value, the layer reading the dial, the rail offering the dial AND the box, the join resetting both for
    // flight, the dial's slider moved with the value, and a builder who moved the dial keeps it. And the automatic
    // trigger is GONE (a needle that must NOT be found).
    for (const [what, needle] of [
      ['the ghost has a stated value', 'const COWL_GHOST = 0.15;'],
      ['it is the builder\'s own toggle', 'id="cowlGhost"'],
      ['the cowl layer reads the dial', 'window.CAGE_VIEW.cowlA != null'],
      ['the rail offers the dial and the toggle', "'structure α', 'cowl α', 'ghost cowl'] }"],
      ['the join resets the dial for flight', "_vView('cowlA')"],
      ['the join unticks the toggle for flight', "_vChk('cowlGhost')"],
      ['the slider is moved with the value', 'if (ci) ci.value = VIEW.cowlA;'],
      ['a builder who moves it keeps it',
        'if (VIEW.cowlA === COWL_GHOST && VIEW.cowlGhostWas != null) VIEW.cowlA = VIEW.cowlGhostWas;'],
    ]) if (html.indexOf(needle) < 0)
      throw new Error(`the cowl ghost is half-wired: ${what} — not found`);
    if (html.indexOf("view === 'finish' && sel === 'engine'") >= 0)
      throw new Error('the cowl ghost fires by itself again (WS-147: a view changes only by its own control)');
    console.log(`the seam holds: ${flight.length} flight ids, ` +
      `${workshop.length} workshop ids, ${retired.length} retired`);
  }

  // ---- G1090: THE TOP BAR HOLDS ONE SIZE (the user, 2026-09-29: "the top bar with the readings keeps
  // resizing because of the explanation text of what the pilot is doing. It shouldn't resize. Size the box,
  // and have the text flow in its own dedicated area"). A stub DOM has no layout, so the proof is the CSS
  // CONTRACT, read off the artifact's own sheets: the plate (#pfd) has a declared width at each breakpoint and
  // size and clips; every row in it has a declared height; every readout a declared width, tabular figures
  // and a clip; the pilot's status line its own area (contained, two lines clamped), the plan line one clipped
  // line; and no text-driven state (held, an empty line) takes a line out of the flow - `display:none` on
  // one was a resize. Then the plate's box is COMPUTED from the contract for every text the pilot can put in
  // it (every phase label of both rails, the divergence card, the hand-flown line, the longest status and
  // plan lines, the widest numbers and unit labels) and must come out one size per layout. The rig
  // tools/hud_fit_shot.js measures the same in Chromium (440 x 143 desktop, 376 x 132 at 400 px wide).
  {
    const css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n')
      .replace(/\/\*[\s\S]*?\*\//g, '');
    // the rules, one level of @media: [{ media, sels: [...], decl: {prop: value} }]
    const rules = [];
    const eat = (txt, media) => {
      let i = 0;
      while (i < txt.length) {
        const o = txt.indexOf('{', i); if (o < 0) break;
        const head = txt.slice(i, o).trim();
        if (head.startsWith('@')) {
          let d = 1, j = o + 1; while (j < txt.length && d) { if (txt[j] === '{') d++; else if (txt[j] === '}') d--; j++; }
          if (/^@media/.test(head)) eat(txt.slice(o + 1, j - 1), head);
          i = j; continue;
        }
        const c = txt.indexOf('}', o);
        const decl = {};
        for (const d of txt.slice(o + 1, c).split(';')) { const k = d.indexOf(':'); if (k > 0) decl[d.slice(0, k).trim()] = d.slice(k + 1).trim(); }
        rules.push({ media, sels: head.split(',').map(x => x.trim().replace(/\s+/g, ' ')), decl });
        i = c + 1;
      }
    };
    eat(css, null);
    // the declarations a selector is written with (exactly), merged in sheet order; `media`: null = the base sheet,
    // 'phone' = the (max-width:760px) block
    const D = (sel, media) => {
      const out = {};
      for (const r of rules) if (r.sels.indexOf(sel) >= 0 && (media === 'phone' ? /max-width:\s*760px/.test(r.media || '') : !r.media)) Object.assign(out, r.decl);
      return out;
    };
    const px = v => { const m = /^(-?[\d.]+)px$/.exec(String(v || '').split(/\s+/)[0]); return m ? +m[1] : NaN; };
    const need = (what, ok) => { if (!ok) throw new Error('G1090 the top bar can resize: ' + what); };
    const fontPx = f => { const m = /(\d+(?:\.\d+)?)px\/(\d+(?:\.\d+)?)px/.exec(f || ''); return m ? [+m[1], +m[2]] : null; };
    // 1. the markup: the pilot's area is its own box, after the rail, holding the status and the plan lines
    const pb = html.slice(html.indexOf('<div id="pfd"'), html.indexOf('<div id="flActs"'));
    need('#phWhy is missing from the plate', /<div id="phWhy"><i id="phNext"><\/i><i id="phPlan"><\/i><\/div>/.test(pb));
    const railM = /<div id="rail"[\s\S]*?<\/button>\s*<\/div>/.exec(pb);
    need('the rail markup', !!railM);
    need('#phNext rides the rail again (its text would widen it)', railM[0].indexOf('phNext') < 0 && railM[0].indexOf('phPlan') < 0);
    need('#phWhy must follow #rail (the held rule is `#rail.held + #phWhy`)', pb.indexOf('id="phWhy"') > pb.indexOf('id="rail"'));
    // 2. the plate: a declared width per layout, a clip, border-box
    const P = D('#ui #pfd'), PS = D('#ui #pfd.small'), PP = Object.assign({}, D('#ui #pfd', 'phone'), D('#ui #pfd, #ui #pfd.small', 'phone'));
    const PPs = rules.filter(r => /max-width:\s*760px/.test(r.media || '') && r.sels.indexOf('#ui #pfd.small') >= 0).reduce((o, r) => Object.assign(o, r.decl), {});
    need('#ui #pfd has no declared width (' + P.width + ')', px(P.width) > 0);
    need('#ui #pfd does not clip', P.overflow === 'hidden');
    need('#ui #pfd is not border-box', P['box-sizing'] === 'border-box');
    need('#ui #pfd.small has no declared width (' + PS.width + ')', px(PS.width) > 0);
    need('on a phone the plate is not the screen\'s width', PP.width === 'auto' && PP['justify-self'] === 'stretch' && PP['min-width'] === '0');
    need('on a phone the small plate keeps a desktop width', PPs.width === 'auto');
    // 3. the readouts: fixed cells, tabular figures, clipped value and unit lines of fixed height
    const RD = D('#ui .rd'), RB = D('#ui .rd b'), RI = D('#ui .rd i');
    need('a readout has no fixed width', px(RD.width) > 0 && RD.flex === 'none' && RD.overflow === 'hidden');
    need('the readout figures are not tabular', /tabular-nums/.test(RB['font-variant-numeric'] || ''));
    need('a readout value can wrap or has no fixed height', RB['white-space'] === 'nowrap' && RB.overflow === 'hidden' && px(RB.height) > 0);
    need('a unit line can wrap or has no fixed height', RI['white-space'] === 'nowrap' && RI.overflow === 'hidden' && px(RI.height) > 0 && RI.display === 'block');
    for (const k of ['nrg', 'netto', 'thr']) need('the ' + k + ' cell has no width of its own', px(D('#ui .rd[data-i="' + k + '"]').width) > px(RD.width));
    const RDp = D('#ui .rd', 'phone'), RBp = D('#ui .rd b', 'phone');
    need('the phone readout has no fixed width / height', px(RDp.width) > 0 && px(RBp.height) > 0);
    const RDs = D('#ui #pfd.small .rd'), RBs = D('#ui #pfd.small .rd b'), RIs = D('#ui #pfd.small .rd i');
    need('the small readout has no fixed width / height', px(RDs.width) > 0 && px(RBs.height) > 0 && px(RIs.height) > 0);
    // 4. the rail: one line of fixed height; the phase name shrinks and clips, never pushes
    const RL = D('#rail'), PN = D('#phName');
    need('the rail has no fixed height or can wrap', px(RL.height) > 0 && RL['flex-wrap'] === 'nowrap' && RL['box-sizing'] === 'border-box');
    need('the rail\'s phase name can size a dragged plate (the rail needs contain:inline-size)', /inline-size/.test(RL.contain || ''));
    need('the phase name can push the rail', PN['min-width'] === '0' && PN.overflow === 'hidden' && PN['text-overflow'] === 'ellipsis' && PN['white-space'] === 'nowrap');
    need('the small rail has no fixed height', px(D('#ui #pfd.small #rail').height) > 0);
    // 5. the pilot's area: fixed, contained; the status clamps at two lines, the plan clips at one
    const WY = D('#phWhy'), NX = D('#phNext'), PL = D('#phPlan');
    need('#phWhy has no fixed height / clip / containment', px(WY.height) > 0 && WY.overflow === 'hidden' && /inline-size/.test(WY.contain || ''));
    need('#phNext does not clamp at two lines', NX['-webkit-line-clamp'] === '2' && NX.overflow === 'hidden' && px(NX.height) > 0);
    const fN = fontPx(NX.font), fP = fontPx(PL.font);
    need('#phNext\'s two lines do not fill its height exactly', fN && Math.abs(2 * fN[1] - px(NX.height)) < 0.01);
    need('#phPlan is not one clipped line', PL['white-space'] === 'nowrap' && PL.overflow === 'hidden' && PL['text-overflow'] === 'ellipsis' && fP && Math.abs(fP[1] - px(PL.height)) < 0.01);
    need('#phWhy does not hold its two lines + the plan line', px(WY.height) >= px(NX.height) + px(PL.height) + (px(PL['margin-top']) || 0));
    // 6. no text-driven state takes a line out: only the player's choices may hide the area - the small PFD, and in the
    // fl2 layout the autopilot's words folded (G3640s, the user: collapsed by default, a tap on the phase line unfolds them)
    for (const r of rules) for (const sl of r.sels) {
      if (!/#phNext|#phPlan|#phWhy|#phName|#rail\b|\.rd b|\.rd i/.test(sl)) continue;
      if (r.decl.display === 'none' && !/\.small|\[hidden\]|^body\.fl2:not\(\.fl2Ap\) #ui #phWhy$/.test(sl)) throw new Error('G1090 the top bar can resize: `' + sl + '` sets display:none on a text-driven state (use visibility)');
      if (/:empty/.test(sl)) throw new Error('G1090 the top bar can resize: `' + sl + '` styles a line by its emptiness');
    }
    need('the held status line must hide by visibility', D('#rail.held + #phWhy #phNext').visibility === 'hidden');
    // 7. the app writes no size onto the plate (flLayout moves the map and the trace, never the PFD)
    for (const id of ['pfd', 'pfdRow', 'rail', 'phWhy', 'phNext', 'phPlan', 'phName'])
      if (els[id] && els[id].style && (els[id].style.width || els[id].style.height || els[id].style.getPropertyValue('width')))
        throw new Error('G1090 the app sized #' + id + ' by hand (' + els[id].style.width + ' x ' + els[id].style.height + ')');
    // 8. THE BOX, COMPUTED FROM THE CONTRACT for every text the pilot can produce. Each text is written to the
    // element the app writes it to; that element's box is the contract's (a declared height, a clip, a width
    // inside the plate's), so the plate's box is the same sum whatever the text - asserted per text rather than
    // once, so a future rule that makes ONE of these elements content-sized fails here with the text that moved it.
    const phaseLabels = new Set(['HOLDING', 'GARAGE', 'LOAD TEST', 'SIM DIVERGED — RESET']);
    for (const m of coreBlock.matchAll(/^\s*(?:[A-Z]+: \['[^']*', '[^']*'\],?\s*)+$/gm)) for (const q of m[0].matchAll(/\['([^']*)'/g)) phaseLabels.add(q[1]);
    for (const m of appBlock.matchAll(/\['([A-Z]+)','([A-Z \-]+)'\]/g)) phaseLabels.add(m[2]);
    need('the phase labels were not found (' + phaseLabels.size + ')', phaseLabels.size >= 25);
    const longNext = 'holding short, engine at idle, waiting for the runway to be clear and the checks to be done — run-up 1150/1200 rpm · oil 71/60 °C ✓ · mags ok/ok ✓  [HDG ALT SPD]';
    const texts = [...[...phaseLabels].map(t => ['phName', t]), ['phNext', ''], ['phNext', 'by hand'], ['phNext', longNext], ['phNext', 'x'.repeat(400)],
      ['phPlan', ''], ['phPlan', 'to hold 350 m'], ['phPlan', 'to downwind abeam the threshold 1.2 km · target 305 m (287 agl) · descending −12.3 m/s (limit −5.0)'],
      ['r-ias', '999'], ['r-alt', '9999'], ['r-alt', '-12'], ['r-vs', '-12.3'], ['r-vs', '+12.3'], ['r-nrg', 'EMPTY'], ['r-nrg', '120.5'],
      ['ias-unit', 'km/h gs'], ['ias-unit', 'km/h ias'], ['r-nrgU', 'kWh charge · 1.2 h'], ['r-nrgU', 'L fuel · 45 min']];
    // the contract's box per layout: [width, height], every term a declared number (the text is not an input)
    const boxOf = (lay, id, t) => {
      const small = lay.endsWith('small'), phone = lay.startsWith('phone');
      const pad = small ? [8, 7] : phone ? [9, 9] : [11, 10];
      const w = phone ? 'screen' : px(small ? PS.width : P.width);
      const bH = small ? px(RBs.height) : phone ? px(RBp.height) : px(RB.height), iH = small ? px(RIs.height) : px(RI.height);
      const railH = small ? px(D('#ui #pfd.small #rail').height) : px(RL.height), railM = small ? 8 : px(RL['margin-top']);
      const why = small ? 0 : px(WY.height) + px(WY['margin-top']);
      // where the text lands, and that its box is the contract's (an id nobody styles would be content-sized)
      const host = id === 'phName' ? PN : id === 'phNext' ? NX : id === 'phPlan' ? PL : /^r-|unit/.test(id) ? (id === 'r-nrgU' || id === 'ias-unit' ? RI : RB) : null;
      need('#' + id + ' has no contract (' + JSON.stringify(t).slice(0, 40) + ')', !!host);
      return w + ' x ' + (pad[0] + pad[1] + 2 + bH + iH + railM + railH + why);
    };
    const lays = ['desktop', 'desktop small', 'phone', 'phone small'], seen = {};
    for (const lay of lays) { seen[lay] = new Set(); for (const [id, t] of texts) seen[lay].add(boxOf(lay, id, t)); }
    for (const lay of lays) need(lay + ' plate takes ' + seen[lay].size + ' sizes over ' + texts.length + ' texts: ' + [...seen[lay]].join(' | '), seen[lay].size === 1);
    console.log('G1090 the top bar holds one size over ' + texts.length + ' texts (' + phaseLabels.size + ' phase labels): ' +
      lays.map(l => l + ' ' + [...seen[l]][0]).join(', ') + '; the pilot\'s area ' + px(WY.height) + ' px, two lines clamped + the plan line');
  }

  if (rafCount < 100) throw new Error(`loop stalled (raf x${rafCount})`);
  console.log(`ran app block: raf x${rafCount}, handlers wired: ${Object.keys(handlers).sort().join(' ')}`);
  console.log('GATE UISMOKE: PASS');
} catch (e) {
  console.log(e.stack ? e.stack.split('\n').slice(0, 4).join('\n') : String(e));
  console.log('GATE ' + (PHONE ? 'UISMOKE-PHONE' : 'UISMOKE') + ': FAIL');
  process.exit(1);
}
})();
