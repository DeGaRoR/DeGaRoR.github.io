'use strict';
// GATE RUNGATES (20 Dec 2026, A0 Assist): run_gates.js starts nothing unless it is asked for something it knows.
//
// --help, --list and a mistyped flag used to be ignored: the whole battery started, without a CPU token, beside someone's
// timed run. This gate never runs the real file: it runs a COPY whose build call is an exit with 77, so "got past the flags" is
// an exit code and not a battery. Wanted: --help and --list 0, a wrong call 2, a right one 77, a require() throws.
// NEGATIVE-VERIFIED in every run: the same copy without the flag check must let --help and a wrong flag through (77).
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const SRC = fs.readFileSync(path.join(__dirname, 'run_gates.js'), 'utf8');
let fails = 0;
const ok = (c, m, x) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FAIL  ') + m + (c || x == null ? '' : ' - ' + x)); };
const BUILD = "require('./build.js').build()";
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rungates_'));
try {
  const safe = t => t.split(BUILD).join('process.exit(77)').replace("if (!args.includes('--no-build')) ", '');
  ok(SRC.split(BUILD).length === 2 && SRC.includes("if (!args.includes('--no-build')) " + BUILD), 'the build call stands once, so the copy stops there');
  if (!fails) {
    const at = SRC.indexOf('const bad = args.filter('), stop = SRC.indexOf(BUILD);
    ok(at > 0 && at < stop, 'the flags are read before the build');
    const A = path.join(dir, 'a.js'), B = path.join(dir, 'b.js');
    fs.writeFileSync(A, safe(SRC));
    const open = SRC.replace(/const bad = args\.filter\([^\n]*\n/, 'const bad = [];\n').replace("if (args.includes('--help'))", 'if (false)');
    fs.writeFileSync(B, safe(open));
    const run = (f, ...a) => { const r = spawnSync(process.execPath, [f, ...a], { encoding: 'utf8', timeout: 20000 }); return { code: r.status, out: r.stdout || '', err: r.stderr || '' }; };
    const help = run(A, '--help'), list = run(A, '--list');
    ok(help.code === 0 && /--only=ID/.test(help.out), '--help prints the flags and starts nothing', help.code);
    const ids = list.out.split('\n').filter(Boolean).map(l => l.split(/\s+/)[0]), want = [...SRC.matchAll(/^\s*\{ id: '([^']+)'/gm)].map(m => m[1]);
    ok(list.code === 0 && ids.length > 400 && ids.join() === want.join(), '--list prints every gate (' + ids.length + ') and starts nothing', list.code + ', ' + ids.length + ' of ' + want.length);
    for (const a of [['--lst'], ['-h'], ['COVER'], ['--only'], ['--only='], ['--jobs=x'], ['--jobs=0'], ['--no-build', '--verbos']]) {
      const r = run(A, ...a); ok(r.code === 2 && /nothing was started/.test(r.err), 'refused: ' + a.join(' '), r.code); }
    for (const a of [[], ['--all'], ['--no-build', '--jobs=2', '--verbose', '--only=COVER,LAWN']]) {
      const r = run(A, ...a); ok(r.code === 77, 'taken: ' + (a.join(' ') || '(no flag)'), r.code + ' ' + r.err.slice(0, 120)); }
    const q = spawnSync(process.execPath, ['-e', 'try { require(' + JSON.stringify(A) + '); process.exit(5); } catch (e) { process.exit(/nothing was started/.test(e.message) ? 0 : 6); }'], { timeout: 20000 });
    ok(q.status === 0, 'require() of it throws and starts nothing', q.status);
    ok(run(B, '--help').code === 77 && run(B, '--lst').code === 77, 'the reader sees the old fault: without the check, --help and a wrong flag reach the build');
  }
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
console.log('GATE RUNGATES: ' + (fails ? 'FAIL (' + fails + ')' : 'PASS'));
process.exit(fails ? 1 : 0);
