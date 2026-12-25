#!/usr/bin/env node
// hb_fit.js - DOES EVERY CHAPTER OF THE BUILDER'S HANDBOOK FIT THE LOADING SCREEN? (BUILDERS-HANDBOOK-1, 2026-12-16)
//
//   node tools/handbook/hb_fit.js [--only=09A,10A] [--sizes=desktop,phone,side] [--step=0.25] [--shots=<dir>]
//     -> one line per chapter and screen size, "HB FIT: PASS|FAIL"
//
// The game's own loading screen, not a preview: the #boot markup of src/viewer/body.html, the game's style.css and
// phone.css, handbook/handbook_page.css + handbook.css (HANDBOOK-6: the file's sheet, here from source), boot.js and the handbook's files in build.js's MANIFEST.viewer.handbook order, on
// a page of its own (a temporary file, <base> at flyDiy/, so media/handbook/ resolves as on the site). Each chapter
// is opened by hand (BOOT.hb.open) and its loop is stepped every --step s; at every sample, every piece of text (the
// eyebrow, the title, the legend, the hand icon, the stamps, the verdicts, the notes, the loading panel, the picker)
// must not touch another, nor a plane, nor leave the screen. A plane is tested by its OUTLINE (strips.json, beside
// this file: mkstrips.py makes it from a picture's alpha), placed inside the plane's own transforms.
// Sizes: desktop (5, no profile class), phone (5 held upright, html.phone), side (3 held sideways, html.phone - the
// phone's way in the game, phone.css WS-097). --shots: a still of each chapter at a third of its loop, per size.
// Needs Playwright's Chromium (the box and the cloud sessions have it); GATE HANDBOOK runs it with --gate.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..', '..');
const ARGS = process.argv.slice(2);
const arg = (k, d) => { const a = ARGS.find(s => s.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const SIZES = {
  desktop: [[1440, 900], [1920, 1080], [1280, 720], [1024, 768], [960, 600]],
  phone: [[390, 844], [360, 740], [412, 915], [375, 667], [360, 640]],
  side: [[844, 390], [740, 360], [915, 412]],
};
const STRIPS = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'strips.json'), 'utf8')); } catch (e) { return {}; } })();

// the handbook's files, as the build inlines them (one source: build.js's own list)
function hbFiles() {
  const b = fs.readFileSync(path.join(ROOT, 'tools', 'build.js'), 'utf8');
  const m = /\n\s*handbook:\s*\[([^\]]*)\]/.exec(b);
  if (!m) throw new Error('hb_fit: no handbook: [...] in tools/build.js');
  return m[1].match(/'[^']+'/g).map(s => s.slice(1, -1));
}
function mockPage() {
  const body = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'body.html'), 'utf8');
  const i0 = body.indexOf('<div id="boot"'), i1 = body.indexOf('<!--__BOOT_SLOT__-->');
  if (i0 < 0 || i1 < 0) throw new Error('hb_fit: no #boot / BOOT slot in body.html');
  const boot = body.slice(i0, i1).replace(/__GAME_NAME__/g, 'Wingsmith').replace('<!--__SHOTS_SLOT__-->', '');
  const base = 'file://' + ROOT.split(path.sep).join('/') + '/';
  const css = ['src/viewer/style.css', 'src/viewer/phone.css', 'src/viewer/handbook/handbook_page.css', 'src/viewer/handbook/handbook.css']   // HANDBOOK-6: the page's and the file's (here from source).map(f => `<link rel="stylesheet" href="${f}">`).join('\n');
  const js = ['src/viewer/boot.js', ...hbFiles().map(f => 'src/viewer/' + f)].map(f => `<script src="${f}"></script>`).join('\n');
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<base href="${base}">\n${css}\n<script>if (/phone=1/.test(location.hash)) document.documentElement.classList.add('phone');</script></head><body>
${boot}\n${js}
<script>(function () { const q = new URLSearchParams(location.hash.slice(1)); const id = q.get('ch');
  const i = BOOT.hb.pages.findIndex(p => p.id === id); if (i >= 0) BOOT.hb.open(i, false);
  BOOT.phase('garage', 'opening the shed'); })();</script></body></html>`;
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hbfit-')), 'boot_mock.html');
  fs.writeFileSync(f, html);
  return f;
}

// the overlap test of one sample, in the page (the kit's own overlap rules; + the loading panel and the picker)
function sample(t) {
  document.getAnimations().forEach(a => { a.pause(); a.currentTime = t * 1000; });
  const vis = e => { let o = 1; for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.display === 'none' || cs.visibility === 'hidden') return false; o *= +cs.opacity; } return o > 0.05; };
  const R = (e, name) => { const r = e.getBoundingClientRect(); return { name, l: r.left, t: r.top, r: r.right, b: r.bottom }; };
  const stg = document.querySelector('#bootHb .hb-stage').getBoundingClientRect();
  const clip = q => ({ ...q, l: Math.max(q.l, stg.left), t: Math.max(q.t, stg.top), r: Math.min(q.r, stg.right), b: Math.min(q.b, stg.bottom) });
  const text = [];
  for (const e of document.querySelectorAll('#bootHb .hb-eyebrow, #bootHb .hb h1, #bootHb .hb-legend, #bootPanel, #bootHbPick')) if (vis(e)) text.push(R(e, e.id || e.className || e.tagName));
  for (const e of document.querySelectorAll('#bootHb .hb-sec h2, #bootHb .hb-sec span, #bootHb .hb-hands .hb-hand')) if (vis(e)) text.push(R(e, e.parentElement.id + ' ' + e.className + e.tagName));
  for (const a of document.querySelectorAll('#bootHb .hb-step')) if (vis(a)) for (const e of a.querySelectorAll('.hb-tag, .hb-verdict b, .hb-verdict span, .hb-mk, .hb-x-in, .hb-inset, .hb-snote b, .hb-secA text, .hb-zlab b'))
    if (vis(e)) text.push(R(e, a.id + ' ' + (e.tagName === 'text' ? 'svg:' + e.textContent : e.closest('.hb-snote') ? 'note:' + e.textContent : e.closest('.hb-zlab') ? 'zlab:' + e.textContent : (e.className || e.tagName))));
  const art = [];
  for (const a of document.querySelectorAll('#bootHb .hb-step')) if (vis(a)) for (const e of a.querySelectorAll('.hb-pitch img, .hb-vl, .hb-gust svg, .hb-rwy, .hb-secA path[stroke-width="4"]'))
    if (vis(e) && !(e.matches && e.matches('.hb-sl:not(.p0)'))) { const q = clip(R(e, a.id + ' ' + (e.className.baseVal ?? (e.className || e.tagName))));
      const ins = e.matches && e.matches('.hb-tp') && /^inset\(([^)]*)\)/.exec(getComputedStyle(e).clipPath);   // a sliced piece: only its clipped band is drawn
      if (ins) { const r0 = e.getBoundingClientRect(), v = ins[1].trim().split(/\s+/).map(parseFloat), [ct, cr, cb, cl] = v.length === 4 ? v : v.length === 2 ? [v[0], v[1], v[0], v[1]] : [v[0], v[0], v[0], v[0]];
        const w = r0.width, h = r0.height; Object.assign(q, clip({ name: q.name, l: r0.left + w * cl / 100, r: r0.right - w * cr / 100, t: r0.top + h * ct / 100, b: r0.bottom - h * cb / 100 })); }
      if (!(q.r > q.l && q.b > q.t)) continue;
      const sb = e.dataset && e.dataset.strips && e.parentElement.querySelector('.hb-strips[data-of="' + e.dataset.strips + '"]');
      if (sb) { const cs = getComputedStyle(e); sb.style.transform = cs.transform; sb.style.transformOrigin = cs.transformOrigin; }
      if (!sb) { art.push(q); continue; }
      const sky = e.closest('.hb-sky.earth, .hb-sc-xwind .hb-sky'), skyB = sky ? sky.getBoundingClientRect().bottom : 1e9;   // a clipping sky hides what is below it
      const dig = e.closest('.hb-dig'), digB = dig ? (() => { const r = dig.getBoundingClientRect(), m = /inset\([^)]*\s([\d.]+)%\s[^)]*\)/.exec(dig.style.clipPath); return m ? r.bottom - r.height * parseFloat(m[1]) / 100 : 1e9; })() : 1e9;   // the ground cuts what sank
      const pts = [...sb.children].map(m => { const r = m.getBoundingClientRect(); return [r.left, Math.min(r.top, skyB, digB)]; });
      for (let k = 0; k < pts.length; k += 4) art.push({ name: q.name, poly: pts.slice(k, k + 4), l: q.l, t: q.t, r: q.r, b: Math.min(q.b, digB) }); }
  const boxOv = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2;
  const sat = (rc, poly) => {   // separating axes: the rectangle (shrunk by 2 px) against a convex quad
    const R4 = [[rc.l + 2, rc.t + 2], [rc.r - 2, rc.t + 2], [rc.r - 2, rc.b - 2], [rc.l + 2, rc.b - 2]];
    const axes = [[1, 0], [0, 1]]; for (let k = 0; k < 4; k++) { const A = poly[k], B = poly[(k + 1) % 4]; axes.push([A[1] - B[1], B[0] - A[0]]); }
    for (const [ax, ay] of axes) { const pr = P => P.map(([x, y]) => x * ax + y * ay); const a1 = pr(R4), b1 = pr(poly);
      if (Math.max(...a1) < Math.min(...b1) || Math.max(...b1) < Math.min(...a1)) return false; }
    return true; };
  const ov = (a, b) => b.poly ? boxOv(a, b) && sat(a, b.poly) : boxOv(a, b);
  const out = [];
  for (let i = 0; i < text.length; i++) {
    const a = text[i];
    if (a.l < -1 || a.t < -1 || a.r > innerWidth + 1 || a.b > innerHeight + 1) out.push('off-screen: ' + a.name);
    for (let j = i + 1; j < text.length; j++) if (ov(a, text[j]) && !(a.name === text[j].name && /(note|svg|zlab):/.test(a.name))) out.push(a.name + ' x ' + text[j].name);
    for (const q of art) if (ov(a, q)) out.push(a.name + ' x ' + q.name);
  }
  return out;
}
function addStrips(S) {
  for (const img of document.querySelectorAll('#bootHb .hb-pitch > img:not(.hb-tp):not(.hb-sl), #bootHb .hb-pitch > img.hb-sl.p0, #bootHb .hb-zly > img')) {
    const key = Object.keys(S).find(k => (img.getAttribute('src') || '').endsWith('/' + k)); if (!key) continue;
    const box = document.createElement('div'); box.className = 'hb-strips'; box.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:' + img.offsetHeight + 'px;pointer-events:none';
    S[key].forEach(([x0, x1, y0, y1]) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].forEach(([x, y]) => { const m = document.createElement('i'); m.style.cssText = `position:absolute;left:${x}%;top:${y}%;width:0;height:0`; box.appendChild(m); }));
    box.dataset.of = key; img.dataset.strips = key; img.parentElement.appendChild(box);
  }
}

(async () => {
  let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('HB FIT: SKIP (no Playwright here)'); process.exit(ARGS.includes('--gate') ? 0 : 2); }
  const file = mockPage();
  global.window = global;   // the chapters' ids and loop lengths, read in node
  for (const f of hbFiles()) if (/\/page\d/.test(f)) require(path.join(ROOT, 'src', 'viewer', f));
  const only = arg('only', '').split(',').filter(Boolean);
  const pages = window.HANDBOOK_PAGES.filter(p => !only.length || only.includes(p.id));
  const sizes = arg('sizes', 'desktop,phone,side').split(',').flatMap(k => (SIZES[k] || []).map(v => [k, v]));
  const STEP = +arg('step', 0.25), SHOTS = arg('shots', null);
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const b = await chromium.launch(); let bad = 0;
  for (const pg of pages) {
    const T = pg.steps.reduce((a, s) => a + s.dur, 0);
    for (const [kind, [w, h]] of sizes) {
      const p = await b.newPage({ viewport: { width: w, height: h } });
      const errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.goto('file://' + file + '#ch=' + pg.id + (kind === 'desktop' ? '' : '&phone=1'));
      await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150);
      await p.waitForFunction(id => window.BOOT && BOOT.hb && BOOT.hb.current() === id, pg.id, { timeout: 8000 }).catch(() => {});   // the chapter shows when its pictures are in (HANDBOOK-2)
      const up = await p.evaluate(() => (window.BOOT && BOOT.hb && BOOT.hb.current()) || null);
      const hits = new Map();
      if (errs.length || up !== pg.id) { hits.set('not shown: ' + (errs.join('; ') || 'current ' + up), [0]); }
      else {
        await p.evaluate(addStrips, STRIPS);
        for (let t = 0; t < T; t += STEP) for (const k of await p.evaluate(sample, t)) { if (!hits.has(k)) hits.set(k, []); hits.get(k).push(+t.toFixed(2)); }
        if (SHOTS) { await p.evaluate(t => document.getAnimations().forEach(a => { a.pause(); a.currentTime = t * 1000; }), T / 3);
          await p.screenshot({ path: path.join(SHOTS, `${pg.id}_${kind}_${w}x${h}.png`) }); }
      }
      console.log(`${pg.id} ${kind} ${w}x${h}: ${hits.size ? 'OVERLAPS' : 'clean'}`);
      for (const [k, ts] of hits) { bad++; console.log(`   ${k}  @ ${ts[0]}..${ts[ts.length - 1]} s (${ts.length} samples)`); }
      await p.close();
    }
  }
  await b.close();
  console.log(`HB FIT: ${bad ? 'FAIL' : 'PASS'} (${pages.length} chapters x ${sizes.length} sizes)`);
  process.exit(bad ? 1 : 0);
})();
