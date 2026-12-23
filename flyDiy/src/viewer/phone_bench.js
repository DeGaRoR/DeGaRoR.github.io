// phone_bench.js - THE ONE-TAP PHONE BENCH (* Garage · phone UI, 8 Dec 2026; the user via A0, 8 Dec 18:00: "On the phone,
// we have to check the performance for the resolution. On PC, never by default.")
//
// Since 4 Dec (4f176f1f8) every preset renders at scale 1, the phone included (its profile row: scale null = the preset's);
// it was 0.5. The box's GPU says nothing about a phone, so the PHONE measures itself: open
//   <site>/flyDiy/?profile=phone&testflight=1&phonebench=1
// and the test flight boots on the test field; once it flies (the sim's clock rising, no cover) the bench takes over for
// ~1.5 min: the frame cap off (FLYDIY_PACE 'off': a 30 cap would read 33 ms at every scale), the automatic scale off, then
// the render scale held at 1, 0.75, 0.5 and 1 again (the second 1: a phone that heats up slows down - the drift is read,
// not blamed on a scale), each a settle then a measure of the rendered frames' intervals (rAF) and the page's own work per
// frame (the loop hands it to FLYDIY_PACE.end each frame; the card's work column). Then the card shows the table and offers the log: Share (the phone's share sheet,
// a .json file) or Save (a download). Everything is put back as it was (the cap, the scale, the auto scale).
// The garage is NOT measured: the phone's garage is floored at scale 1 (aa_resolve setFloor, MOBILE-LOOP 5).
//   ?phonebench=quick - 4 s phases (the rig's GATE PHONEBENCH page row and a quick look); no flag - nothing at all.
// window.PHONE_BENCH = { state, result, stats, run } - stats() is pure (GATE PHONEBENCH runs it in node).
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : null;
  if (!W) return;
  const q = (W.location && W.location.search) || '';
  const m = /[?&]phonebench=(1|quick)(&|$)/.exec(q);
  // THE NUMBERS (pure): the intervals of one phase -> median, p90, p99, fps, the shares over 33 / 50 ms
  function stats(dts) {
    const a = (dts || []).filter(x => x > 0 && x < 1000).sort((x, y) => x - y), n = a.length;
    if (!n) return { n: 0 };
    const at = p => a[Math.min(n - 1, Math.floor(p * n))];
    const sum = a.reduce((s, x) => s + x, 0);
    const over = t => Math.round(1000 * a.filter(x => x > t).length / n) / 10;
    const r1 = x => Math.round(x * 10) / 10;
    return { n, medMs: r1(at(0.5)), p90Ms: r1(at(0.9)), p99Ms: r1(at(0.99)), fps: r1(1000 * n / sum), over33: over(33.4), over50: over(50) };
  }
  const API = W.PHONE_BENCH = { state: m ? 'waiting' : 'off', result: null, stats, run: null };
  if (!m) return;
  const QUICK = m[1] === 'quick';
  const PLAN = [1, 0.75, 0.5, 1];
  // (&pbms=<ms>: the measure's length, the settle a third of it - GATE PHONEBENCH's vm run)
  const PBMS = /[?&]pbms=(\d{2,6})(&|$)/.exec(q);
  const MEASURE = PBMS ? +PBMS[1] : (QUICK ? 4000 : 20000), SETTLE = PBMS ? Math.round(+PBMS[1] / 3) : (QUICK ? 1500 : 4000);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const raf = () => new Promise(r => W.requestAnimationFrame(r));
  const D = W.document;

  // the card, in the garage's look (editor.css's --ed-* tokens; the phone's 48 px targets)
  let card = null, line = null, body = null;
  // the card: over the flight's top buttons (they sat on its title at z 200), under profile.js's turn-your-phone hint (z max,
  // three lines at the top in portrait: the card starts under it); bug pill 9985, the card 9990
  function ui() {
    if (card) return;
    const st = D.createElement('style');
    st.textContent = '#phBench{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top, 0px) + 64px);z-index:9990;padding:12px 14px;border-radius:12px;' +
      'background:var(--ed-plate,#201d1a);color:var(--ed-ink,#efe8dc);border:1px solid var(--ed-border,rgba(255,248,236,.14));' +
      'font:400 13px/1.4 "IBM Plex Sans",system-ui,sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.45);max-height:calc(100dvh - 72px);overflow:auto}' +
      '#phBench b{font-weight:600}#phBench .k{font:600 9px/1 "IBM Plex Sans",sans-serif;letter-spacing:.2em;text-transform:uppercase;opacity:.6}' +
      '#phBench table{border-collapse:collapse;margin:8px 0;width:100%;font:500 12px/1.3 "IBM Plex Mono",monospace}' +
      '#phBench td,#phBench th{padding:3px 4px;text-align:right}#phBench th{font-weight:600;opacity:.7}' +
      '#phBench .row{display:flex;gap:8px;margin-top:8px}#phBench button{flex:1;min-height:48px;border-radius:10px;' +
      'border:1px solid var(--ed-btn-bd,rgba(255,255,255,.18));background:var(--ed-btn-bg,rgba(255,255,255,.06));color:inherit;font:500 14px/1 inherit}';
    D.head.appendChild(st);
    card = D.createElement('div'); card.id = 'phBench'; card.setAttribute('role', 'status');
    const k = D.createElement('div'); k.className = 'k'; k.textContent = 'Phone bench';
    line = D.createElement('div'); line.style.marginTop = '6px';
    body = D.createElement('div');
    card.appendChild(k); card.appendChild(line); card.appendChild(body);
    D.body.appendChild(card);
  }
  const say = t => { ui(); line.textContent = t; };

  // flying: no cover, the flight's mode, the sim's clock rising (page_rig's own test, RIG-PROCEDURE 2)
  const simT = () => { try { const s = W.FLIGHT_PROBE && W.FLIGHT_PROBE.sim && W.FLIGHT_PROBE.sim(); return s && typeof s.t === 'number' ? s.t : -1; } catch (e) { return -1; } };
  const flyingNow = () => { const b = D.body && D.body.classList; return !!(b && b.contains('mode-fly') && !b.contains('mode-ws') && !b.contains('rollShot') && (!W.BOOT || W.BOOT.state === 'gone')); };
  async function waitFlying() {
    for (;;) {
      if (flyingNow()) { const t0 = simT(); await sleep(PBMS ? 50 : 1500); if (flyingNow() && simT() > t0 && t0 >= 0) return; }
      else await sleep(1000);
    }
  }
  // one phase: the scale held, a settle, then every rendered frame's interval and the page's work for MEASURE ms
  async function phase(AA, PACE, k, i, n) {
    AA.setScale(k);
    say('Measuring ' + Math.round(k * 100) + ' % resolution (' + (i + 1) + ' of ' + n + ') - keep the phone still, no touch');
    await sleep(SETTLE);
    const dts = [], work = [], seen = [], t0 = performance.now();
    // the page's work per DRAWN frame: the loop hands it to PACE.end(workMs, ..., held) every frame, but the pace keeps it
    // (state().workMs) only in its 'auto' mode - with the cap off it reads 0. So the bench listens on end for its phase
    // (held frames skipped) and puts the pace's own end back; state().workMs stays the fallback
    const end0 = PACE && typeof PACE.end === 'function' ? PACE.end : null;
    if (end0) PACE.end = function (w, ph, st, now, ran, held) { if (!held && w > 0) seen.push(w); return end0.apply(this, arguments); };
    try {
      let last = await raf();
      while (performance.now() - t0 < MEASURE) {
        const t = await raf(); dts.push(t - last); last = t;
        try { const w = PACE && PACE.state ? PACE.state().workMs : null; if (w > 0) work.push(w); } catch (e) {}
      }
    } finally { if (end0) PACE.end = end0; }
    if (seen.length) { work.length = 0; work.push(...seen); }
    const r = AA.report ? AA.report() : {};
    return Object.assign({ scale: k, buf: r.buf || null, drawScale: r.drawScale != null ? r.drawScale : null }, stats(dts), { workMedMs: stats(work).medMs || null });
  }
  async function run() {
    API.state = 'waiting'; say('Waiting for the test flight to start...');
    await waitFlying();
    say('Flying: the bench starts in a few seconds - keep the phone still, no touch');
    await sleep(PBMS ? SETTLE : QUICK ? 1000 : 5000);   // the first seconds compile and stream
    const AA = W.FLYDIY_AA, PACE = W.FLYDIY_PACE;
    if (!AA || !AA.setScale) { API.state = 'failed'; say('No render scale here (the AA pass is off) - nothing measured'); return; }
    const was = { scale: AA.scale ? AA.scale() : 1, auto: AA.autoState ? AA.autoState().on : false, pace: PACE && PACE.state ? PACE.state().mode : null };
    API.state = 'running';
    const out = [];
    try {
      if (AA.autoScale) AA.autoScale(false);
      if (PACE && PACE.set) PACE.set('off');
      for (let i = 0; i < PLAN.length; i++) out.push(await phase(AA, PACE, PLAN[i], i, PLAN.length));
    } finally {   // put back the player's own
      try { AA.setScale(was.scale); if (was.auto && AA.autoScale) AA.autoScale(true); } catch (e) {}
      try { if (PACE && PACE.set && was.pace) PACE.set(was.pace); } catch (e) {}
    }
    let gpu = null;
    try { const g = W.FLYDIY_RENDERER && W.FLYDIY_RENDERER.getContext(), d = g && g.getExtension('WEBGL_debug_renderer_info'); gpu = d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : (g ? g.getParameter(g.RENDERER) : null); } catch (e) {}
    const P = W.PROFILE;
    API.result = { what: 'flydiy-phonebench', v: 1, date: new Date().toISOString(), build: W.FLYDIY_BUILD || null, quick: QUICK,
      // the device as welcome.js read it once (GATE GFX: no device test outside welcome.js; the bench only records it)
      ua: (W.WELCOME && W.WELCOME.env && W.WELCOME.env.ua) || '', screen: [W.screen && W.screen.width, W.screen && W.screen.height], dpr: W.devicePixelRatio || 1,
      inner: [W.innerWidth, W.innerHeight], gpu, profile: P ? P.name : null, preset: P && P.get ? P.get('preset') : null, was,
      phases: out };
    API.state = 'done';
    show(API.result);
  }
  function show(R) {
    ui();
    line.textContent = 'Done. Send this log back (Share or Save).';
    const t = D.createElement('table');
    const hd = D.createElement('tr'); ['res', 'fps', 'median', 'p90', '>33ms', 'work'].forEach(h => { const th = D.createElement('th'); th.textContent = h; hd.appendChild(th); }); t.appendChild(hd);
    for (const p of R.phases) {
      const tr = D.createElement('tr');
      [Math.round(p.scale * 100) + '%', p.fps, p.medMs + ' ms', p.p90Ms + ' ms', p.over33 + '%', p.workMedMs != null ? p.workMedMs + ' ms' : '-'].forEach(v => { const td = D.createElement('td'); td.textContent = String(v); tr.appendChild(td); });
      t.appendChild(tr);
    }
    body.textContent = ''; body.appendChild(t);
    const row = D.createElement('div'); row.className = 'row';
    const name = 'flydiy_phonebench_' + R.date.slice(0, 16).replace(/[:T]/g, '-') + '.json', txt = JSON.stringify(R, null, 1);
    const mk = (label, fn) => { const b = D.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = fn; row.appendChild(b); return b; };
    mk('Share', async () => {
      try {
        const f = typeof File === 'function' ? new File([txt], name, { type: 'application/json' }) : null;
        if (f && W.navigator.canShare && W.navigator.canShare({ files: [f] })) await W.navigator.share({ files: [f], title: 'flyDiy phone bench' });
        else if (W.navigator.share) await W.navigator.share({ title: 'flyDiy phone bench', text: txt });
        else save();
      } catch (e) { if (!(e && e.name === 'AbortError')) save(); }
    });
    const save = () => { const a = D.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = name; D.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };
    mk('Save', save);
    mk('Close', () => { card.remove(); card = null; });
    body.appendChild(row);
  }
  API.run = run;
  const go = () => { run().catch(e => { API.state = 'failed'; try { say('The bench stopped: ' + String(e && e.message || e).slice(0, 120)); } catch (e2) {} }); };
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', go); else go();
})();
