// deform-w4-power (2): are the tail nodes on a hinge? Prints, for the metal card (L.defOf('metal')), every def key or string that
// names a hinge / elevator / joint, each tail node's members (the other end, the member's sec / cls), and whether the solver's
// substep() calls any pass with 'hinge' in its name. Usage: node hinge.js <flyDiy/tools dir> <built flight_core.js>
const [, , TD, CORE] = process.argv; const L = require(TD + '/_treecrash_lib.js'), d = L.defOf('metal'), fs = require('fs');
const s = JSON.stringify(d), re = /"([^"]*(hinge|elev|joint)[^"]*)":?([^,}]{0,40})/gi; let x; const hits = new Set();
while ((x = re.exec(s))) hits.add(x[1] + (x[3] ? ' = ' + x[3] : '')); console.log('def keys/strings naming hinge|elev|joint: ' + [...hits].join('; '));
console.log('def top-level keys: ' + Object.keys(d).join(' '));
for (const i of [88, 92, 96, 72, 80, 76, 84, 71]) { const bs = d.beams.filter(b => b.a === i || b.b === i);
  console.log(`${d.nodes[i].tag}#${i}: ${bs.length} members: ` + bs.map(b => { const o = b.a === i ? b.b : b.a; return `${d.nodes[o].tag}#${o} (sec ${b.sec}, cls ${b.cls})`; }).join(', ')); }
const c = fs.readFileSync(CORE, 'utf8'), a = c.indexOf('  function substep(dt) {'), body = c.slice(a, c.indexOf('\n  function ', a + 10));
console.log("substep() lines naming 'hinge': " + (body.split('\n').filter(l => /hinge/i.test(l)).length));
