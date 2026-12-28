#!/usr/bin/env node
// GATE DMGWRECKBIND (WS-734, A0 28 Dec: "the binding stays bit-identical is just the kind of thing that comes back unseen") -
// the wreck's cures after the first break keep what they promise, on the page in node (tools/_page_node.js, the physics worker,
// the DMGPAGEW crash: 4 m up at 30 m/s into a trunk 40 m ahead, throttle shut). Three heavy jobs, run as the two WS-734 tools
// (each its own process: a page a process):
//   1. THE BINDING, the user's Cub - tools/wreckbind_check.js with the binding on the page (?bindw=0) and on its own thread
//      (--bindw=1, C4: skin_break.js bindInherit in a Blob worker): in each, the inherited binding made again over the game's
//      own list with the closest-cover search as it was (OPT.shell false) and as C3 makes it (the shell's cells alone) - the
//      same bits (sameBits); the worker's run took its answer (got >= 1) and never fell back (fell 0); and the binding the
//      game kept, at the picture it was done, is the same bits on the page and on the worker (gameHash equal);
//   2. THE BINDING, the DC-3 (builds/candidates/dc3_2026-10.json: 122 drawers, the big wreck) - the same two runs, the same three;
//   3. THE QUEUE PICTURES, the user's Cub - tools/wreckq_check.js (cure A, ?wreckq default): at 1 s, 5 s and 11 s from the
//      first break, each moment taken PAUSED (the game's Pause: one state, the queue pictures running on it), the drawn
//      positions a queue picture keeps against the same state posed whole (keptVsWhole), never further apart than two whole
//      poses of that state are (wholeVsWhole, ~0) + 0.05 mm, every mesh the same size, the pause held, all three moments
//      reached, queue pictures in at least one moment's pause. (The first run, 28 Dec, compared three pictures of a
//      tumbling wreck: each gap was a picture of its motion, 245-266 mm - no verdict on the queue either way.)
// Sharded (tools/_shard.js): the three jobs dealt round-robin, every shard calling take() in the same order.
//   node tools/_dmg_wreckbind_check.js [--shard=i/N] [--root=<flyDiy>]
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const SH = require('./_shard.js');
const argv = process.argv.slice(2), arg = (k, d) => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const ROOT = arg('root', path.join(__dirname, '..')), T = path.join(ROOT, 'tools');
const CUB = 'builds/cub_2026-09-20_corrected.json', DC3 = 'builds/candidates/dc3_2026-10.json';
let checks = 0, fails = 0;
const yes = (c, what) => { checks++; if (!c) fails++; console.log('  ' + (c ? 'ok  ' : 'FAIL') + ' ' + what); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wreckbind-'));
// one tool run: its own process, its JSON out (the tool writes it even on a failure: { fatal } or errors)
function tool(file, args, name) {
  const out = path.join(tmp, name + '.json'), t0 = Date.now();
  const r = cp.spawnSync(process.execPath, [path.join(T, file), '--root=' + ROOT, '--out=' + out].concat(args), { encoding: 'utf8', maxBuffer: 64 << 20 });
  let J = null; try { J = JSON.parse(fs.readFileSync(out, 'utf8')); } catch (e) { J = { fatal: 'no JSON: ' + e.message, stderr: String(r.stderr || '').slice(-600) }; }
  console.log('  (' + name + ': ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s, exit ' + r.status + ')');
  return J;
}
function binding(card, tag) {
  const A = tool('wreckbind_check.js', ['--card=' + card, '--bindw=0'], tag + '-page'), B = tool('wreckbind_check.js', ['--card=' + card, '--bindw=1'], tag + '-worker');
  for (const [J, w] of [[A, 'on the page'], [B, 'on its own thread']]) {
    yes(!J.fatal && J.done === true && !(J.errors || []).length, tag + ', the binding ' + w + ': the crash flown, the wall\'s binding done (' + (J.frames != null ? J.frames + ' pictures' : '') + '), no page error'
      + (J.fatal ? ' - ' + String(J.fatal).slice(0, 300) : (J.errors || []).length ? ' - ' + JSON.stringify(J.errors.slice(0, 3)).slice(0, 300) : ''));
    yes(!!(J.verdict && J.verdict.sameBits), tag + ', ' + w + ': C3\'s shell scan = the cube scan, bit for bit (' + (J.runs ? J.runs.map(r => (r.shell ? 'shell ' : 'cube ') + r.hash).join(', ') : 'no runs') + ')');
  }
  const st = B.bindw && B.bindw.stats;
  yes(!!(st && st.got >= 1 && st.fell === 0 && !st.failed), tag + ': C4\'s worker answered (got ' + (st ? st.got : '?') + ', fell ' + (st ? st.fell : '?') + (st && st.why ? ', ' + st.why : '') + ')');
  yes(A.gameHash != null && A.gameHash === B.gameHash, tag + ': the binding the game kept is the same bits on the page and on the worker (' + A.gameHash + ' / ' + B.gameHash + ')');
}
(async () => {
  console.log('== GATE DMGWRECKBIND: the wreck\'s binding and queue pictures (WS-734)' + SH.tag + ' ==');
  if (SH.take()) binding(CUB, 'the Cub');
  if (SH.take()) binding(DC3, 'the DC-3');
  if (SH.take()) {
    const Q = tool('wreckq_check.js', [], 'cub-queue');
    yes(!Q.fatal && !(Q.errors || []).length && (Q.moments || []).length === 3, 'the Cub\'s queue pictures: the crash flown, the three moments reached, no page error'
      + (Q.fatal ? ' - ' + String(Q.fatal).slice(0, 300) : ' (' + (Q.moments || []).map(m => m.name).join(', ') + ')'));
    if ((Q.moments || []).length !== 3) console.log('    (the run: first break at ' + Q.firstT + ' s, ended at ' + Q.simEnd + ' s of sim after ' + Q.pictures + ' pictures, ' + Q.wallS + ' s wall)');
    for (const m of Q.moments || []) {
      yes(m.held === true, 'at ' + m.name + ': the pause held the state (the sim\'s clock still across A, B and C)');
      yes(m.keptVsWhole.sizeDiff === 0 && m.wholeVsWhole.sizeDiff === 0 && m.keptVsWhole.mm <= m.wholeVsWhole.mm + 0.05,
        'at ' + m.name + ': what a queue picture keeps is a whole pose (' + m.keptVsWhole.mm + ' mm against ' + m.wholeVsWhole.mm + ' mm between two whole poses of the same state, + 0.05; '
        + m.keptVsWhole.meshes + ' meshes; ' + m.queued + ' queue pictures, ' + m.kept + ' kept)');
    }
    // a moment with no queue picture in its pause proved nothing about the queue: at least one must have had them
    const qd = (Q.moments || []).filter(m => m.queued > 0).map(m => m.name);
    yes(qd.length >= 1, 'the queue was exercised: queue pictures in the pause at ' + (qd.length ? qd.join(', ') : 'NO moment'));
  }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {}
  console.log('  ' + (checks - fails) + '/' + checks + ' checks');
  console.log('GATE DMGWRECKBIND: ' + (fails ? 'FAIL' : 'PASS'));
  process.exit(fails ? 1 : 0);
})();
