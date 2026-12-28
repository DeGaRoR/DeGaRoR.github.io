// hp_lab_fly.js - WS-797 (Garage·phone, 28 Dec, A0's two readings): the Lab's first Fly on the HP, and the commit's parts.
// For Assist's harness (hp_live13's: live /lab/, one throwaway context, asRig). Page EXPRESSIONS are strings for
// Runtime.evaluate (returnByValue); summarize() runs in the harness (node), on the box, under the harness's own token.
//
// THE RUN, two visits in the one context:
//   VISIT 1 (cold): boot as hp_live13 (STEPS from hp_lab_steps.js at 'gone'). Then 3 s idle, FLY_CLICK once, and FLY_READ
//     every 500 ms until .moving is true or 180 s pass; log every answer whole, then FLY_READ once more at +10 s.
//     (FLY_CLICK installs the clock and clicks the garage's Go button, bGo, as a player does.)
//   VISIT 2 (warm, same context): navigate again. Poll `BOOT.current && BOOT.current.id` every 200 ms; when it first reads
//     'snapshot' -> CDP Profiler.enable, Profiler.setSamplingInterval({ interval: 500 }), Profiler.start; when it first reads
//     anything after 'spec' (or BOOT.state 'gone') -> Profiler.stop. Save the profile whole (.cpuprofile next to the log)
//     and log summarize(profile) (one line of JSON). Then STEPS at 'gone' as before (the profiler's cost shows in its ms).
//     No Fly on visit 2.
// What it answers: (1) the first Fly's seconds today, click -> the screen gone -> the flight's clock running;
// (2) what the ~11 s of 'snapshot' (and 'spec') is made of: the functions with the most time, self and total.
'use strict';
const FLY_CLICK = `(() => {
  const b = document.getElementById('bGo'); if (!b) return { err: 'no #bGo' };
  // (BOOT.log's t counts from boot.js's own start, BOOT.t0: the click in that clock)
  const T = window.__ws797 = { t0: performance.now() - ((window.BOOT && BOOT.t0) || 0), runs0: (window.BOOT && BOOT.log || []).filter(e => e.k === 'run').length, label: b.textContent.trim().slice(0, 60) };
  b.click(); return { clicked: true, label: T.label, t0: Math.round(T.t0) }; })()`;
const FLY_READ = `(() => {
  const T = window.__ws797; if (!T) return { err: 'FLY_CLICK first' };
  const B = window.BOOT || {}, L = B.log || [], now = performance.now() - (B.t0 || 0), s = (t => Math.round(t / 100) / 10);
  const runs = L.filter(e => e.k === 'run').slice(T.runs0);
  const after = L.filter(e => (e.t || 0) >= T.t0 - 5);
  const steps = []; const st = after.filter(e => e.k === 'step' || e.k === 'gone' || e.k === 'landing' || e.k === 'run');
  for (let i = 0; i < st.length; i++) { const e = st[i], n = st[i + 1]; steps.push({ k: e.k, id: e.id || e.set || null, at: s(e.t - T.t0), ms: n ? n.t - e.t : null }); }
  let simT = null; try { const P = window.FLIGHT_PROBE, m = P && P.sim && P.sim(); if (m) simT = m.t != null ? m.t : (m.time != null ? m.time : (m.simT != null ? m.simT : null)); } catch (x) {}
  if (simT != null) { if (T.sim0 == null) { T.sim0 = simT; T.simAt0 = now; } else if (T.moveAt == null && simT > T.sim0) T.moveAt = now; }
  const gone = after.filter(e => e.k === 'gone').pop();
  if (gone && T.goneAt == null) T.goneAt = gone.t;
  return { sinceClick: s(now - T.t0), state: B.state, step: B.current && B.current.id, runs: runs.map(r => r.set),
    screenGone: T.goneAt != null ? s(T.goneAt - T.t0) : null, simT, clockFirstSeen: T.simAt0 != null ? s(T.simAt0 - T.t0) : null,
    clockRunning: T.moveAt != null ? s(T.moveAt - T.t0) : null, moving: T.moveAt != null && T.goneAt != null, steps }; })()`;
// summarize(profile): self and total time per function (name @ file:line) over the whole recording, ms; the top 30 by self,
// the top 40 by total (a recursive function's total counts each frame of it: read totals as an upper bound)
function summarize(P) {
  if (!P || !Array.isArray(P.nodes) || !Array.isArray(P.samples)) return { err: 'no profile' };
  const byId = new Map(); for (const n of P.nodes) byId.set(n.id, n);
  const self = new Map(); let total = 0;
  for (let i = 0; i < P.samples.length; i++) { const d = (P.timeDeltas && P.timeDeltas[i]) || 0; total += d; self.set(P.samples[i], (self.get(P.samples[i]) || 0) + d); }
  const tot = new Map(); const walk = id => { const n = byId.get(id); let t = self.get(id) || 0; for (const c of (n.children || [])) t += walk(c); tot.set(id, t); return t; };
  const childOf = new Set(); for (const n of P.nodes) for (const c of (n.children || [])) childOf.add(c);
  for (const n of P.nodes) if (!childOf.has(n.id)) walk(n.id);
  const key = n => { const c = n.callFrame || {}; const f = (c.url || '').split('/').pop().split('?')[0]; return (c.functionName || '(anon)') + ' @ ' + (f || c.url || '?') + ':' + ((c.lineNumber | 0) + 1); };
  const aggS = new Map(), aggT = new Map();
  for (const n of P.nodes) { const k = key(n); aggS.set(k, (aggS.get(k) || 0) + (self.get(n.id) || 0)); aggT.set(k, (aggT.get(k) || 0) + (tot.get(n.id) || 0)); }
  const top = (m, k) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, k).map(([f, us]) => [f, Math.round(us / 1000)]);
  return { recordedMs: Math.round(total / 1000), idleMs: Math.round(([...aggS.entries()].filter(([k]) => /^\(idle\)/.test(k)).reduce((a, [, v]) => a + v, 0)) / 1000),
    gcMs: Math.round(([...aggS.entries()].filter(([k]) => /^\(garbage collector\)/.test(k)).reduce((a, [, v]) => a + v, 0)) / 1000),
    topSelf: top(aggS, 30), topTotal: top(aggT, 40) };
}
const FLY_CLICK2 = `(() => {
  const b = document.getElementById('bGo'); if (!b) return { err: 'no #bGo' };
  const T = window.__ws797 = { t0: performance.now() - ((window.BOOT && BOOT.t0) || 0), runs0: (window.BOOT && BOOT.log || []).filter(e => e.k === 'run').length, label: b.textContent.trim().slice(0, 60) };
  b.click();
  // TOW-LAUNCH: a float or hull build asks "Start from" first (#edLaunch) - answer it as a player would, on the water
  const L = document.getElementById('edLaunch'), shown = !!(L && !L.hidden), w = shown && L.querySelector('[data-k="water"]');
  if (w) w.click();
  const dlg = [...document.querySelectorAll('[role=dialog]')].filter(d => !d.hidden && d.offsetParent !== null).map(d => d.id || d.getAttribute('aria-label') || d.className).slice(0, 6);
  return { clicked: true, label: T.label, launchAsked: shown, answered: !!w, dialogs: dlg, t0: Math.round(T.t0) }; })()`;
// callers(profile, names): for each function name in `names`, its total time split by the CHAIN ABOVE IT (the 5 nearest
// named ancestors, recursion folded), ms, the top 8 chains; and TASKS: the recording cut in 500-ms buckets, each bucket's
// busiest task entry (the frame under (root), with the first 3 named frames below it), so the order of the work shows.
//   node -e "const M=require('D:/Dev/_tmp/garage-phone/boot/hp_lab_fly.js'),P=JSON.parse(require('fs').readFileSync('D:/Dev/_tmp/a0-assist/hp_live14_visit2.cpuprofile','utf8'));
//            console.log(JSON.stringify(M.callers(P,['build','buildSteps','post','snapshotAt','runLayer','getProgramInfoLog','next'])))"
function callers(P, names) {
  const byId = new Map(), parent = new Map(); for (const n of P.nodes) byId.set(n.id, n);
  for (const n of P.nodes) for (const c of (n.children || [])) parent.set(c, n.id);
  const nm = n => { const c = n.callFrame || {}; return (c.functionName || '(anon)') + '@' + ((c.url || '').split('/').pop().split('?')[0] || '?') + ':' + ((c.lineNumber | 0) + 1); };
  const self = new Map(); for (let i = 0; i < P.samples.length; i++) self.set(P.samples[i], (self.get(P.samples[i]) || 0) + ((P.timeDeltas && P.timeDeltas[i]) || 0));
  const tot = new Map(); const walk = id => { const n = byId.get(id); let t = self.get(id) || 0; for (const c of (n.children || [])) t += walk(c); tot.set(id, t); return t; };
  for (const n of P.nodes) if (!parent.has(n.id)) walk(n.id);
  const chainOf = id => { const out = []; let p = parent.get(id); while (p != null && out.length < 5) { const s = nm(byId.get(p)); if (!/^\(anon\)@\?/.test(s) && out[out.length - 1] !== s) out.push(s); p = parent.get(p); } return out.join(' < '); };
  const res = {};
  for (const want of names) {
    const m = new Map();
    for (const n of P.nodes) { if ((n.callFrame || {}).functionName !== want) continue;
      // fold recursion: count a node only if no ancestor is the same function
      let rec = false; for (let p = parent.get(n.id); p != null; p = parent.get(p)) if ((byId.get(p).callFrame || {}).functionName === want) { rec = true; break; }
      if (rec) continue;
      const k = nm(n) + '  <=  ' + chainOf(n.id); m.set(k, (m.get(k) || 0) + (tot.get(n.id) || 0)); }
    res[want] = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, us]) => [k, Math.round(us / 1000)]);
  }
  // the timeline: each sample's task = the chain from the root's child down 4 named frames
  const taskOf = new Map(); const tk = id => { if (taskOf.has(id)) return taskOf.get(id); const path = []; for (let p = id; p != null; p = parent.get(p)) path.push(p);
    path.reverse(); const named = path.slice(1).map(i => nm(byId.get(i))).filter(s => !/^\(root\)/.test(s)).slice(0, 4).join(' > ') || nm(byId.get(id)); taskOf.set(id, named); return named; };
  const buckets = []; let t = 0, b = null;
  for (let i = 0; i < P.samples.length; i++) { t += (P.timeDeltas && P.timeDeltas[i]) || 0; const k = Math.floor(t / 500000);
    if (!b || b.k !== k) { b = { k, m: new Map() }; buckets.push(b); } const s = tk(P.samples[i]); b.m.set(s, (b.m.get(s) || 0) + ((P.timeDeltas && P.timeDeltas[i]) || 0)); }
  res.tasks = buckets.map(x => { const top = [...x.m.entries()].sort((a, c) => c[1] - a[1]).slice(0, 2); return [x.k * 0.5, top.map(([s, us]) => Math.round(us / 1000) + 'ms ' + s.slice(0, 160))]; });
  return res;
}
module.exports = { FLY_CLICK, FLY_CLICK2, FLY_READ, summarize, callers };
