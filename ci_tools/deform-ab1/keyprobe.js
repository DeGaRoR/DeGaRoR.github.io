// cwd flyDiy (built): A0's row - a card without a keel keeps its certificate key AND its map: certStrip / genSizeSpecKey / procureFpP1 / benchFingerprint
// keys of each sized + validated card's game spec equal with tail.keel null and with it absent; keel cards listed apart
const path = require('path'), fs = require('fs'), R = process.cwd();
const C = require(path.join(R, 'tools/flight_core.js')), LB = require(path.join(R, 'tools/_load_build.js'));
const files = new Set();
for (const f of fs.readdirSync('builds')) if (f.endsWith('.json')) files.add('builds/' + f);
for (const d of ['candidates', 'player']) for (const f of fs.readdirSync('builds/' + d)) if (f.endsWith('.json')) files.add('builds/' + d + '/' + f);
const vm = require('vm'), mm = { exports: {} };
vm.runInNewContext(fs.readFileSync(path.join(R, 'src', 'viewer', 'bench.js'), 'utf8'),
  { module: mm, exports: mm.exports, console, Math, JSON, parseFloat, isFinite, Number, String, Array, Object,
    Uint8ClampedArray, Infinity, setTimeout, clearTimeout, setInterval, clearInterval, performance: { now: () => 0 }, Date, Symbol,
    genStolCageOff: C.genStolCageOff, certMajorOf: C.certMajorOf, certStrip: C.certStrip });   // (as GATE STOL loads it)
const BE = mm.exports;
let bad = 0, n = 0, keel = 0;
for (const f of files) {
  let s; try { s = LB.gameSpec(JSON.parse(fs.readFileSync(f, 'utf8'))); } catch (e) { continue; }
  if (!s || !s.tail) continue;
  if (s.tail.keel) { keel++; continue; }
  const a = JSON.parse(JSON.stringify(s)); a.tail.keel = null; const b = JSON.parse(JSON.stringify(s)); delete b.tail.keel;
  const k = x => C.certCanon(C.certStrip(x)) + '|' + C.genSizeSpecKey(x) + '|' + (C.procureFpP1 ? C.procureFpP1(x) : '') + '|' + BE.benchFingerprint(x, null);
  n++; if (k(a) !== k(b)) { bad++; console.log('MOVES', f); }
}
console.log(bad ? 'KEYPROBE FAIL ' + bad : 'KEYPROBE PASS: ' + n + ' keel-less cards keep their keys with tail.keel null (' + keel + ' keel cards apart)');
process.exit(bad ? 1 : 0);
