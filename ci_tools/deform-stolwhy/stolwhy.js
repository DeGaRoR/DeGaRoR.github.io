// [CLOUD] DEFORM deform-stolwhy stolwhy.js (never a gate): GATE STOL section 1's five wing-engine rows (da62 twinBush p38 trimotor
// fourEngine) on the core given, with STOL's OWN fingerprints (tools/_stol_fp.js fpDef / fpFly / fpDraw) - and fpFly's 4 s flown
// again step by step (no world: free flight from rest, thr 0.7, flap 1 at 1 s, da 0.3 / de -0.2 at 2 s), the damage model as built (ON
// by default) and off: per step the hash, the yields; the first yield's member, time, height and climb rate. A0 28 Dec: does MOUNT-2
// fly them differently, and does a member yield IN FLIGHT in the base?     node stolwhy.js <core.js> <out.json>   (cwd flyDiy/)
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const C = require(path.resolve(process.argv[2])), FP = require(path.resolve('tools/_stol_fp.js'));
const FIX = JSON.parse(zlib.gunzipSync(fs.readFileSync('tools/fixtures/stol_baseline.json.gz')));
const h = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 16), clone = o => JSON.parse(JSON.stringify(o));
const out = {};
for (const k of ['da62', 'twinBush', 'p38', 'trimotor', 'fourEngine']) {
  const def = C.buildGen(clone(FIX.cards[k].spec));
  const tag = i => (def.nodes[i] && def.nodes[i].tag) || i, lump = def.parts && def.parts.dmg && def.parts.dmg.lump ? def.parts.dmg.lump.slice() : [];
  const fly = dmg => {
    const df = dmg === null ? def : Object.assign({}, def, { params: Object.assign({}, def.params, { damage: dmg }) });
    const sim = C.makeSim(df, null); sim.reset(0); sim.ctl.thr = 0.7;
    const H = [], Y = []; let first = null, vyP = null;
    const cgv = () => { let cy = 0, vy = 0, M = 0; for (let n = 0; n < sim.n; n++) { const m = df.nodes[n].m || 0; cy += sim.p[n*3+1] * m; vy += sim.v[n*3+1] * m; M += m; } return [cy / M, vy / M]; };
    for (let i = 0; i < 240; i++) {
      if (i === 60) sim.ctl.flap = 1;
      if (i === 120) { sim.ctl.da = 0.3; sim.ctl.de = -0.2; }
      sim.step(1 / 60);
      H.push(h(Array.from(sim.p).join(',')));
      const [cgY, cgVy] = cgv(), nz = vyP === null ? null : ((cgVy - vyP) * 60 + 9.81) / 9.81; vyP = cgVy;   // (the load factor: the CG's vertical acceleration over g, plus 1)
      const D = sim.damage ? sim.damage() : null, y = D ? D.yields || 0 : 0; Y.push(y);
      if (y > 0 && !first && D.firstYield) { const fy = D.firstYield, b = sim.beams[fy.beam], o = sim.out || {};
        first = { step: i + 1, t: +(+fy.t).toFixed(3), m: tag(b.a) + '-' + tag(b.b), bi: fy.beam, cls: fy.cls, cgY: +cgY.toFixed(3), vy: +cgVy.toFixed(3), V: o.V != null ? +(+o.V).toFixed(2) : null,
          nzCG: nz === null ? null : +nz.toFixed(3), nzOut: ['nz', 'g', 'gLoad', 'n'].map(q => o[q]).find(x => typeof x === 'number') ?? null, aoa: typeof o.aoa === 'number' ? +(o.aoa * 57.2958).toFixed(2) : null }; }
    }
    const D = sim.damage ? sim.damage() : null;
    return { fly: H[239], H, Y, yields: D ? D.yields || 0 : 0, breaks: D ? D.breaks || 0 : 0, first,
      yielded: sim.beams ? sim.beams.map((b, bi) => b.yielded ? tag(b.a) + '-' + tag(b.b) + '#' + bi : null).filter(Boolean).slice(0, 24) : null };
  };
  const asBuilt = fly(null), off = fly(false);
  out[k] = { fp: { def: FP.fpDef(def), fly: FP.fpFly(C, def), draw: FP.fpDraw(C, def) }, fix: { def: FIX.cards[k].def, fly: FIX.cards[k].fly, draw: FIX.cards[k].draw },
    nodes: def.nodes.length, beams: def.beams.length, lump, asBuilt, off };
}
fs.writeFileSync(process.argv[3], JSON.stringify(out));
console.log('ok ' + Object.keys(out).join(' '));
