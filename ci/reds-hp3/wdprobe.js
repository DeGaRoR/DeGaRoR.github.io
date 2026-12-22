// REDS (never to land): preloaded by NODE_OPTIONS=--require. Logs every debris release (the watcher's number in this
// process, W.t to the bit, W.acc, c.id, pose.x, the seed) to $WDLOG, one JSON line each, for DMGWRECK's 60-vs-12 row.
const Module = require('module'), fs = require('fs'), LOG = process.env.WDLOG; const orig = Module._load; const seen = new WeakMap(); let nW = 0;
const hash = (...xs) => { let h = 2166136261; for (const x of xs) { h ^= (Math.round(x * 1000) | 0); h = Math.imul(h, 16777619); } return h >>> 0; };
Module._load = function (req, parent, isMain) {
  const m = orig.apply(this, arguments);
  if (/wreck_debris(\.js)?$/.test(req) && m && m.release && !m.__probed) {
    m.__probed = true; const rel = m.release;
    if (process.env.WDNOSOLID === "1") { const st = m.step; m.step = function (W, dt, env) { return st.call(this, W, dt, Object.assign({}, env, { solid: null })); }; }
    m.release = function (W, c, pose) {
      if (!seen.has(W)) seen.set(W, ++nW);
      if (LOG) fs.appendFileSync(LOG, JSON.stringify({ pid: process.pid, w: seen.get(W), t: W.t, tBits: Buffer.from(new Float64Array([W.t]).buffer).toString('hex'), acc: W.acc, ms: Math.round(W.t * 1000), id: c.id, kind: c.kind, x0: pose.x[0], x2: pose.x[2], seed: hash(c.id, W.t, pose.x[0], pose.x[2]) }) + '\n');
      return rel.apply(this, arguments);
    };
  }
  return m;
};
