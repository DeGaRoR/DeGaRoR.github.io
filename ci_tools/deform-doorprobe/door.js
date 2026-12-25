// deform-doorprobe: is the cabin opening's own frame (seam 'opening': the doorposts, a side bay's diagonal, the
// windscreen - the solver's opening rule fu / (1.5-2)) sized like its neighbours? Per validated build: unsized vs sized
// (the card's map), each opening member's section ratio r = A_sized / A_unsized and its crash strength fu, beside its
// neighbours (members sharing a node, not opening, not fitting)
const path = require('path'), R = path.join(process.cwd(), 'flyDiy');
const L = require(path.join(R, 'tools/_treecrash_lib.js')), LB = require(path.join(R, 'tools/_load_build.js')), C = L.core();
const med = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
const f = (x, n = 3) => x == null ? '-' : (+x).toFixed(n);
for (const k of ['metal', 'cub', 'jodel']) {
  const spec = LB.loadValidated(k).spec, u = JSON.parse(JSON.stringify(spec)); delete u.sizing;
  const dS = C.buildGen(JSON.parse(JSON.stringify(spec))), dU = C.buildGen(u);
  console.log('\n== ' + k + ': sized ' + !!(dS.parts.sizing && dS.parts.sizing.applied) + ', members ' + dS.beams.length + ' / ' + dU.beams.length);
  if (dS.beams.length !== dU.beams.length) { console.log('  topology differs, skipped'); continue; }
  const simS = C.makeSim(Object.assign({}, dS, { params: Object.assign({}, dS.params, { damage: true }) }), null); simS.reset(0);
  const simU = C.makeSim(Object.assign({}, dU, { params: Object.assign({}, dU.params, { damage: true }) }), null); simU.reset(0);
  const B = dS.beams, r = B.map((b, i) => (+b.A > 0 && +dU.beams[i].A > 0) ? b.A / dU.beams[i].A : 1);
  const at = {}; B.forEach((b, i) => { (at[b.a] = at[b.a] || []).push(i); (at[b.b] = at[b.b] || []).push(i); });
  const op = B.map((b, i) => i).filter(i => B[i].seam === 'opening');
  const rows = [];
  for (const i of op) {
    const nb = [...new Set([...(at[B[i].a] || []), ...(at[B[i].b] || [])])].filter(j => j !== i && B[j].seam !== 'opening' && B[j].seam !== 'fitting');
    rows.push({ i, cls: B[i].cls, r: r[i], fuS: simS.beams[i].fu, fuU: simU.beams[i].fu, nbR: med(nb.map(j => r[j])), nbFuS: med(nb.map(j => simS.beams[j].fu)), nbUp: nb.filter(j => r[j] > 1 + 1e-9).length, nbN: nb.length });
  }
  const up = rows.filter(q => q.r > 1 + 1e-9).length;
  console.log('  opening members ' + rows.length + ', sized up ' + up + ' (median r ' + f(med(rows.map(q => q.r))) + '); their neighbours: median r ' + f(med(rows.map(q => q.nbR))) + ', sized up ' + rows.reduce((s, q) => s + q.nbUp, 0) + ' of ' + rows.reduce((s, q) => s + q.nbN, 0));
  console.log('  fu kN (sized): openings median ' + f(med(rows.map(q => q.fuS)) / 1e3, 2) + ' vs neighbours median ' + f(med(rows.map(q => q.nbFuS)) / 1e3, 2) + ' | unsized openings ' + f(med(rows.map(q => q.fuU)) / 1e3, 2));
  for (const q of rows) console.log('   m' + q.i + ' ' + (q.cls || '-') + '  r ' + f(q.r) + '  fu ' + f(q.fuU / 1e3, 2) + ' -> ' + f(q.fuS / 1e3, 2) + ' kN | neighbours ' + q.nbN + ': median r ' + f(q.nbR) + ', up ' + q.nbUp + ', median fu ' + f(q.nbFuS / 1e3, 2) + ' kN');
}
