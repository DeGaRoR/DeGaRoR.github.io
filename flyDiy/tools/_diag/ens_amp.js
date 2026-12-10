// DEFORM DIAG (work branch, never to land): TREECRASH's ensembles at 0.1 mm and at 1 mm, the same seeds, and how many starts are whole
// before any contact (0.1 s in the air, no trunk). One JSON line a row (ROW ...), then "ENS DONE". Reads no reference, writes none.
'use strict';
const path = require('path'), fs = require('fs'), os = require('os'), L = require(path.join(__dirname, '..', '_treecrash_lib.js'));
(async () => {
  const certDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ensamp-'));
  const refF = path.join(__dirname, '..', 'fixtures', 'treecrash_ensemble_ref.json'), ref = JSON.parse(fs.readFileSync(refF, 'utf8'));
  for (const amp of [1e-4, 1e-3]) for (const k of ['cub', 'jodel', 'metal']) {
    const st = []; L.core();
    for (let seed = 1; seed < 16; seed++) { L.atTrunk(k, Object.assign({}, L.STANDARD.trunk0.o, { noTrunk: true, secs: 0.1, cert: true, perturb: { seed, amp } })); const D = L.lastRun.sim.damage(); st.push(D.broken.length + '/' + D.members); }
    console.log(`START amp ${amp * 1000} mm ${k}: broken/set by seed 1-15: ${st.join(' ')}`);
    for (const id of ['trunk0', 'trunk25']) {
      const E = await L.ensemble(k, id, { n: 16, jobs: 2, certDir, o: { amp } });
      const M = E.members.map(m => ({ seed: m.seed, hash: m.hash, broken: m.broken, pieces: m.pieces, work: +m.work.toFixed(1), mountOff: m.mountOff, cowlOff: m.cowlOff }));
      console.log(`${k}/${id} amp ${amp * 1000} mm: ` + L.ENS_FIELDS.map(f => { const s = E.stats[f]; return `${f} ${s.median} [${s.p10}-${s.p90}]`; }).join(', '));
      const R0 = ref.rows[k + '/' + id]; if (amp === 1e-3 && R0) console.log(`     the stored reference: ${M.filter((m, i) => R0.members[i] && m.hash === R0.members[i].hash).length} of 16 members the same bits`);
      console.log('ROW ' + JSON.stringify({ k, id, amp, M }));
    }
  }
  fs.rmSync(certDir, { recursive: true, force: true }); console.log('ENS DONE');
})().catch(e => { console.log('FATAL ' + e.stack); process.exit(1); });
