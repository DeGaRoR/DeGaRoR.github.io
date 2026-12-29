'use strict';
// GATE WORKSHOP (WS-457, Perf Lead, 22 Dec 2026): THE WORKSHOP'S TEST FLIGHT HOLDS NOTHING OF THE FULL WORLD.
// The user, 22 Dec, on the Workshop's test flight: "the camera still 'sees' a hangar hitbox, and avoids that zone. That's also
// proof that a hangar 'ghost' remains loaded". The chase camera's one obstacle (app.js keepOutOfShed, through flShedBox) is
// worldShedBox(): HOME's hangar from the site table and the save, never from anything drawn - so the eye was clipped against an
// invisible box on the test field, and the reveal chose its side by it. This gate holds, without a browser:
//   1. worldShedBox (extracted from app.js, run on stubs): none where render_field.js draws the world (FIELD_VIEW.on), HOME's
//      box everywhere else, as before;
//   2. its callers all go through it (the roll-out's flShedBox, the reveal's eyes): no other reader of the site's hangar box
//      in the camera's code;
//   3. WS-458 WORKSHOP_HIDE (profile.js): every menu row, camera and graphics page the Workshop can show is kept or hidden in
//      one table, the hidden screen controls exist, and the menu, the camera page, the graphics screen and the style read it;
//   4. the test field's ground is added to the scene in code (a comment swallowed it once: WS-456's first commit).
// usage: node tools/_workshop_check.js
const fs = require('fs'), path = require('path');
const app = fs.readFileSync(path.join(__dirname, '../src/viewer/app.js'), 'utf8');
let bad = 0;
const ok = (c, what, more) => { console.log((c ? '  ok   ' : '  FAIL ') + what + (more ? '  (' + more + ')' : '')); if (!c) bad++; };

// ---- 1. worldShedBox on stubs ----
{
  const m = /\n  function worldShedBox\(\) \{\n[\s\S]*?\n  \}\n/.exec(app);
  ok(!!m, '1. worldShedBox found in app.js');
  if (m) {
    const run = fieldOn => new Function('FIELD_VIEW', 'world', 'siteOf', 'siteHangarBox', 'playerShedDims', 'playerLoad', m[0] + '\nreturn worldShedBox();')(
      { on: w => fieldOn && !!(w && w.flat) }, { flat: fieldOn },
      () => ({ hangar: { x: 10, z: 20, HW: 9, HD: 12, EAVE: 5 } }), b => ({ x0: b.x - b.HW, x1: b.x + b.HW, z0: b.z - b.HD, z1: b.z + b.HD }),
      () => ({ HW: 9, HD: 12, EAVE: 5 }), () => ({}));
    const field = run(true), island = run(false);
    ok(field === null, '1a on the test field (render_field.js draws the world: no hangar) the camera has no shed box', JSON.stringify(field));
    ok(!!island && island.x0 === 1 && island.z1 === 32 && island.y1 === 7.6, '1b everywhere else HOME\'s hangar box as before (its ridge EAVE + 2.6)', JSON.stringify(island));
  }
}
// ---- 2. the callers ----
const readers = (app.match(/siteHangarBox\(/g) || []).length, calls = (app.match(/worldShedBox\(\)/g) || []).length;
ok(/flShedBox = worldShedBox\(\);/.test(app) && /keepOutOfShed/.test(app),
   '2a the roll-out sets the camera\'s box from worldShedBox (keepOutOfShed reads only that)');
ok(readers === 1, '2b worldShedBox is the camera code\'s one reader of the site\'s hangar box (siteHangarBox calls in app.js: ' + readers + ')', calls + ' callers');

// ---- 3. WORKSHOP_HIDE (WS-458): every control the Workshop can show is placed - kept (works there) or hidden ----
const V = p => fs.readFileSync(path.join(__dirname, '../src/viewer', p), 'utf8');
const prof = V('profile.js'), gfx = V('gfx_settings.js'), body = V('body.html');
const vm = require('vm');
const mkWin = () => { const els = []; const doc = { documentElement: { classList: { toggle() {} }, appendChild: e => els.push(e) }, head: null,
  createElement: () => ({}), getElementById: id => els.find(e => e.id === id) || null, addEventListener() {}, body: null };
  return { W: { document: doc, location: { search: '' }, addEventListener() {}, sessionStorage: null, localStorage: null, matchMedia: () => ({ matches: false }), screen: {} }, els }; };
let PR = null, styleTxt = '';
try { const { W, els } = mkWin(); W.window = W; vm.runInNewContext(prof, W); PR = W.PROFILE; PR.land = () => {}; PR.set('desktop', 't');
  const deskHides = PR.wsHide('menu', 'map'); PR.set('phone', 't'); styleTxt = (els.find(e => e.id === 'wsHide') || {}).textContent || '';
  ok(!deskHides && PR.wsHide('menu', 'map') && PR.wsHide('cam', 'tower') && !PR.wsHide('cam', 'cockpit') && !PR.wsHide('menu', 'resume'), '3a profile.js WORKSHOP: hides only in the Workshop (the phone profile), nothing on the full game'); }
catch (e) { ok(false, '3a profile.js runs on stubs', e.message); }
const T = PR && PR.WORKSHOP;
const placed = (kind, keys, what) => {
  const L = T && T[kind]; if (!L) return ok(false, '3 ' + kind + ': no list in WORKSHOP');
  const both = L.hide.filter(k => L.keep.indexOf(k) >= 0), none = keys.filter(k => L.hide.indexOf(k) < 0 && L.keep.indexOf(k) < 0), gone = L.hide.concat(L.keep).filter(k => keys.indexOf(k) < 0);
  ok(!both.length && !none.length, what + ': every one placed, kept or hidden (' + keys.length + ')', (none.length ? 'NOT PLACED: ' + none.join(' ') : '') + (both.length ? ' BOTH: ' + both.join(' ') : ''));
  ok(!gone.length, what + ': the table names nothing that is gone', gone.join(' '));
};
{ // the menu: GM_ROWS, every FLYDIY_MENU.add({ k }) in the viewer, the garage's MENU_PAGES
  const keys = new Set(); const gm = /const GM_ROWS = \[([\s\S]*?)\n  \];/.exec(app);
  if (gm) for (const m of gm[1].matchAll(/\['([A-Za-z]+)', \(\) =>/g)) keys.add(m[1]);
  for (const p of fs.readdirSync(path.join(__dirname, '../src/viewer')).filter(n => /\.js$/.test(n))) for (const m of V(p).matchAll(/\.add\(\{ k: '([A-Za-z]+)'/g)) keys.add(m[1]);
  const mp = /const MENU_PAGES = \[([\s\S]*?)\];/.exec(V('editor.js')); if (mp) for (const m of mp[1].matchAll(/\['(g[A-Za-z]+)', '/g)) keys.add(m[1]);
  ok(keys.size > 20, '3b the menu\'s rows found (' + keys.size + ')');
  placed('menu', [...keys], '3c the menu');
}
{ const fc = /const FL_CAM = \[([\s\S]*?)\];/.exec(app); placed('cam', fc ? [...fc[1].matchAll(/k: '(\w+)'/g)].map(m => m[1]) : [], '3d the camera page'); }
{ const sc = /const SCREEN = \[([\s\S]*?)\];\n/.exec(gfx); const pages = sc ? [...sc[1].matchAll(/\{ k: '(\w+)',\s+label:/g)].map(m => m[1]) : [];
  placed('gfxPage', pages, '3e the graphics pages');
  const rows = sc ? [...sc[1].matchAll(/'(\w+)'/g)].map(m => m[1]) : []; const bad = T ? T.gfxRow.hide.filter(r => rows.indexOf(r) < 0) : ['?'];
  ok(!bad.length, '3f the hidden graphics rows are rows of the screen', bad.join(' ')); }
{ const js = [app, V('editor.js'), V('hangar_switch.js')].join('\n'); const miss = [];
  for (const [sel] of (T ? T.dom : [])) { const id = /^#(\w+)$/.exec(sel), dq = /data-(q|i)="(\w+)"/.exec(sel);
    const there = id ? (body.indexOf('id="' + id[1] + '"') >= 0 || js.indexOf("'" + id[1] + "'") >= 0) : dq ? (body.indexOf('data-' + dq[1] + '="' + dq[2] + '"') >= 0 || js.indexOf("k: '" + dq[2] + "'") >= 0) : false;
    if (!there) miss.push(sel); }
  ok(T && T.dom.length >= 10 && !miss.length, '3g the hidden screen controls all exist (a rename would leave one showing)', miss.join(' '));
  ok(T && T.dom.every(d => styleTxt.indexOf('html.phone ' + d[0]) >= 0) && /display: none !important/.test(styleTxt), '3h the Workshop\'s style hides every one of them, under html.phone'); }
ok(/return P && P\.wsHide \? out\.filter\(o => !P\.wsHide\('menu', o\.k\)\) : out;/.test(app), '3i the menu reads the table (gmRows)');
ok(/\.filter\(c => !\(window\.PROFILE && window\.PROFILE\.wsHide && window\.PROFILE\.wsHide\('cam', c\.k\)\)\)/.test(app), '3j the camera page reads the table');
ok(/P\.wsHide\('gfxPage', c\.k\)/.test(gfx) && /P\.wsHide\('gfxRow', r\)/.test(gfx), '3k the graphics screen reads the table (pages)');
ok(/if \(name === 'phone' && P\.wsStyle\) P\.wsStyle\(\);/.test(prof), '3l the phone profile lays the style');

// ---- 4. the test field's ground is in the scene (A0 22 Dec, after WS-456's comment swallowed root.add(ground): the ground was never drawn) ----
{ const rf = V('render_field.js'); let code = '', i = 0, q = null;
  while (i < rf.length) { const c = rf[i], d = rf[i + 1];
    if (q) { code += c; if (c === '\\') { code += d || ''; i += 2; continue; } if (c === q) q = null; i++; continue; }
    if (c === '/' && d === '/') { while (i < rf.length && rf[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { i = rf.indexOf('*/', i + 2); i = i < 0 ? rf.length : i + 2; continue; }
    if (c === "'" || c === '"' || c === '\x60') q = c; code += c; i++; }
  ok(/ground\.name = 'field:ground';/.test(code) && /root\.add\(ground\)/.test(code), '4a render_field.js names the ground and adds it to the scene - in code, not in a comment');
  ok(/root\.add\(strip\)/.test(code) && /root\.add\(sky\)/.test(code), '4b ...and the runway and the sky');

  // ---- 5. WS-828 (a player's note 29 Dec, iPhone 16e: "flickering of the water lane"): the water lane's dark band is a FRAME round the water,
  // never a whole quad under it (the two at one height in one draw, the sheet writing depth: the band won in moving patches). The page's own
  // builders (quad, ring, from the code above with its comments out) run on stubs: the band's inner corners are the water's own, bit for bit, no
  // band triangle lies inside the water, and the band's area is the frame's (outer minus inner) ----
  const Q5 = 'const quad = (l, w, k) =>', a5 = code.indexOf(Q5), e5 = code.indexOf('quad(hl - 3, hw - 3, 1.0);', a5), one5 = a5 > 0 && code.indexOf(Q5, a5 + 1) < 0;   // (the WATER's builder: boxAt has a quad of its own above - REDS 29 Dec)
  ok(one5 && e5 > a5 && /else ring\(hl \+ 1\.5, hw \+ 1\.5, hl - 3, hw - 3, 0\.62\);/.test(code) && /if \(BAND_OLD\) quad\(hl \+ 1\.5, hw \+ 1\.5, 0\.62\);/.test(code)
    && (code.match(/quad\(hl \+ 1\.5, hw \+ 1\.5, 0\.62\)/g) || []).length === 1, '5a render_field.js draws the water lane\'s band as a ring (the whole quad under the water only on ?labband=0) - in code');
  let g5 = null;
  try { const body = code.slice(a5, e5 + 'quad(hl - 3, hw - 3, 1.0);'.length);
    g5 = new Function('sea', 'location', 'const c = Math.cos(sea.hdg), sn = Math.sin(sea.hdg), hl = sea.len / 2 + 20, hw = sea.wid / 2 + 6, REP = 30, P = [], C = [], U = [], N3 = [], I = [];\n'
      + body + '\nreturn { P, I, c, sn, hl, hw };')({ x: 1234.5, z: -876.25, hdg: 0.37, len: 400, wid: 60 }, { search: '' }); } catch (e) { g5 = { err: String(e && e.message || e) }; }
  if (!one5 || e5 < a5) ok(false, '5b the water lane builders found once (the anchor)', 'at ' + a5 + ', end ' + e5);
  else if (!g5 || g5.err) ok(false, '5b the band and water builders run on stubs', g5 && g5.err);
  else { const { P, I, c, sn, hl, hw } = g5, nV = P.length / 3, w0 = nV - 4, sea = { x: 1234.5, z: -876.25 };
    const same = [0, 1, 2, 3].every(k => P[(4 + k) * 3] === P[(w0 + k) * 3] && P[(4 + k) * 3 + 1] === P[(w0 + k) * 3 + 1] && P[(4 + k) * 3 + 2] === P[(w0 + k) * 3 + 2]);
    const loc = v => { const dx = P[v * 3] - sea.x, dz = P[v * 3 + 2] - sea.z; return [dx * c + dz * sn, -dx * sn + dz * c]; };
    let inside = 0, area = 0, flip = 0; const tri = I.length / 3 - 2;   // the band's triangles (the water's two are last)
    const sgn = t => { const [p, q, r] = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]].map(loc); return Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1])); };
    const wS = sgn(tri);   // the water's own winding: every band triangle faces the same way (one side culled = the band gone)
    for (let t = 0; t < tri; t++) { const [p, q, r] = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]].map(loc);
      const cu = (p[0] + q[0] + r[0]) / 3, cv = (p[1] + q[1] + r[1]) / 3; if (Math.abs(cu) < hl - 3 && Math.abs(cv) < hw - 3) inside++;
      if (sgn(t) !== wS) flip++;
      area += Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1])) / 2; }
    const want = 4 * (hl + 1.5) * (hw + 1.5) - 4 * (hl - 3) * (hw - 3);
    ok(nV === 12 && tri === 8 && same, '5b the band is a ring of 8 triangles whose 4 inner corners ARE the water quad\'s corners (bit-equal: no crack, no overlap)', 'verts ' + nV + ', band tris ' + tri + ', same ' + same);
    ok(inside === 0 && Math.abs(area - want) < 1e-3 * want, '5c no band triangle lies inside the water, and the band covers the frame alone (outer minus inner)', 'inside ' + inside + ', area ' + area.toFixed(2) + ' want ' + want.toFixed(2));
    ok(flip === 0 && wS !== 0, '5d every band triangle faces the way the water\'s do (none culled)', 'flipped ' + flip + ', water winding ' + wS); } }

console.log('GATE WORKSHOP: ' + (bad ? 'FAIL (' + bad + ')' : 'PASS'));
process.exit(bad ? 1 : 0);
