// WS-009 stills (WIP, not for landing): writes the Tiger Moth and the Mini-Max with the keel 8 cm deeper, once as the
// master's editor writes it (the bare key) and once through cageRefRide, into _openfus_cards/ for plane_shot.
//   node tools/_openfus_cards.js
const path = require('path'), fs = require('fs'), R = path.resolve(__dirname, '..'); process.chdir(R);
const BJ = require('./_bake_joined.js'), LB = require('./_load_build.js'); BJ.loadPanel(); const C2 = global.window.CAGE2;
const OUT = path.join(R, '_openfus_cards'); fs.mkdirSync(OUT, { recursive: true });
for (const [rel, key] of [['builds/candidates/tigermoth_2026-10.json', 'moth'], ['builds/player/minimax_2026-12-04.json', 'minimax']]) {
  const doc = JSON.parse(fs.readFileSync(path.join(R, rel), 'utf8')), s0 = doc.spec || doc;
  const P0 = C2.cageFromSpec(LB.gameSpecFull({ v: s0.v, birth: 1, spec: s0 }).spec);
  for (const mode of ['master', 'fix']) {
    const P = Object.assign({}, P0), v = +P0.keelY - 0.08;
    if (mode === 'fix') C2.cageRefRide(P, 'keelY', v); else P.keelY = v;
    const d = JSON.parse(JSON.stringify(doc)), s = d.spec || d, ch = [];
    for (const k in P) if (P[k] !== P0[k]) { s.cage[k] = P[k]; ch.push(k + ' ' + (+P0[k]).toFixed(3) + '->' + (+P[k]).toFixed(3)); }
    if (d.name) d.name += ' ' + mode; if (s.name) s.name += ' ' + mode;
    fs.writeFileSync(path.join(OUT, key + '_keel8_' + mode + '.json'), JSON.stringify(d));
    console.log(key, mode, ch.join(', '));
  }
}
