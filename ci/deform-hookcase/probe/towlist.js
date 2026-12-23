// node monolist.js: every plane_lists card with a file (no private), gameSpec + genMigrateSpec + buildGen (no cage join): refs.mains count
const C = require(process.cwd() + '/tools/flight_core.js'), LB = require(process.cwd() + '/tools/_load_build.js'), fs = require('fs');
const rows = JSON.parse(fs.readFileSync('builds/lists/plane_lists.json', 'utf8')).planes.filter(p => p.file && !/private/i.test(p.file));
const ce = console.error, cw = console.warn; console.error = console.warn = () => {};
for (const r of rows) { if (!fs.existsSync(r.file)) continue; let s;
  try { s = C.genMigrateSpec(LB.gameSpec(JSON.parse(fs.readFileSync(r.file, 'utf8')))); const d = C.buildGen(s);
    const m = d.refs.mains || []; if (d.params && +d.params.towLineN > 0) process.stdout.write('TOW towLineN ' + d.params.towLineN + ' towHook ' + JSON.stringify(d.refs.towHook) + '  n=' + r.n + ' ' + r.file + ' | ' + r.name + ' | gear.towHook ' + (s.gear && s.gear.towHook) + '\n');
    else process.stdout.write('no n=' + r.n + '\n'); }
  catch (e) { process.stdout.write('ERR n=' + r.n + ' ' + r.file + ' ' + String(e.message).slice(0, 80) + '\n'); } }
