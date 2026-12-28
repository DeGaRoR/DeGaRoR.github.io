// node cmp.js <base.json> <new.json>: per card every beam field that differs (def), every cap that differs (sim), k / c / L0 equal?
const fs = require('fs'), [bf, nf] = process.argv.slice(2), B = JSON.parse(fs.readFileSync(bf, 'utf8')), N = JSON.parse(fs.readFileSync(nf, 'utf8'));
for (const k of Object.keys(B)) { const b = B[k], n = N[k];
  console.log('== ' + k + ': beams ' + b.beams.length + ' -> ' + n.beams.length + ', lump ' + b.lump.length + ' -> ' + n.lump.length);
  const fields = {}; let kcl = 0; const capsMoved = [];
  for (let i = 0; i < Math.max(b.beams.length, n.beams.length); i++) { const x = b.beams[i] || {}, y = n.beams[i] || {};
    for (const f of new Set([...Object.keys(x), ...Object.keys(y)])) if (JSON.stringify(x[f]) !== JSON.stringify(y[f])) { (fields[f] = fields[f] || []).push(x._m + ' ' + JSON.stringify(x[f]) + ' -> ' + JSON.stringify(y[f])); }
    const cx = b.caps[i] || {}, cy = n.caps[i] || {};
    if (cx.k !== cy.k || cx.c !== cy.c || cx.L0 !== cy.L0) kcl++;
    if (cx.fy0 !== cy.fy0 || cx.fc0 !== cy.fc0) capsMoved.push(cx.m + ' fy0 ' + (+cx.fy0).toPrecision(4) + ' -> ' + (+cy.fy0).toPrecision(4) + ', fc0 ' + (+cx.fc0).toPrecision(4) + ' -> ' + (+cy.fc0).toPrecision(4)); }
  for (const f of Object.keys(fields)) console.log('  def field ' + f + ': ' + fields[f].length + ' beams - ' + fields[f].slice(0, 30).join(' | '));
  console.log('  sim k / c / L0 differ on ' + kcl + ' beams (must be 0)');
  console.log('  caps moved on ' + capsMoved.length + ' beams: ' + capsMoved.join(' | '));
  console.log('  nodes JSON ' + b.nodesSame + ' -> ' + n.nodesSame + ', strips JSON ' + b.strips + ' -> ' + n.strips); }
