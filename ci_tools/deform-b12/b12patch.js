// b12 fix (app.js wreckCollapse): every skin record on the collapsed index, held or not, takes its "as built" index
// BEFORE the debris' triangles collapse, and keeps them gone (dead 5) with a mark the heal gives back.
// node b12patch.js <app.js>
const fs = require('fs'), p = process.argv[2];
let s = fs.readFileSync(p, 'latin1');
const A = `    const ix = g.index.array, saved = new (ix.constructor)(T.length * 3);
    T.forEach((t, j) => { saved[j*3] = ix[t*3]; saved[j*3+1] = ix[t*3+1]; saved[j*3+2] = ix[t*3+2]; ix[t*3+1] = ix[t*3+2] = ix[t*3]; });
    const marks = [];
    // a skin_break record on the same index keeps them gone through its next event (dead 5: the debris took them; any
    // dead >= 2 stays gone - DMG-WALL's convention) - the marks
    // kept, so a heal gives them back to it
    for (const R of BRK.recs) if (R.idx === ix && R.dead && R.idx0) { const was = T.map(t => R.dead[t]); for (const t of T) R.dead[t] = 5; marks.push([R, was]); }
`;
const B = `    const ix = g.index.array, saved = new (ix.constructor)(T.length * 3);
    // b12 (A0 27 Dec, the cowl that stays off after a crash): EVERY RECORD ON THIS INDEX TAKES ITS AS-BUILT INDEX BEFORE THE
    // DEBRIS' TRIANGLES COLLAPSE. A record takes idx0 at its first event with a break that touches it (skin_break.js event);
    // a cowl panel released first (crushed past TORN) collapsed its triangles in the shared index, and a record on that
    // bucket touched later took the HOLE as its "as built": every heal after (skin_break's idx.set(idx0), brkRestore) wrote
    // the hole back - the cowl gone on every flight after, the shed and Fly again alike. And a record healed (dead null)
    // and touched after a release drew the released triangles back on the aeroplane beside the flying panel. So every
    // record of the model on this index (held or let go: K.allRecs), idx0 from the index as it stands NOW, before the
    // collapse; a dead array if it has none; the marks as ever. window.FLYDIY_B12_OLD = true: the collapse as it was (the
    // gate's selftest)
    const marks = [];
    { const K = model && model.brk, RS = new Set(BRK.recs); if (K && K.allRecs) for (const R of K.allRecs) RS.add(R);
      for (const R of RS) { if (R.idx !== ix) continue;
        if (window.FLYDIY_B12_OLD === true) { if (R.dead && R.idx0 && BRK.recs.indexOf(R) >= 0) { const was = T.map(t => R.dead[t]); for (const t of T) R.dead[t] = 5; marks.push([R, was]); } continue; }
        if (!R.idx0) R.idx0 = ix.slice();
        if (!R.dead || R.dead.length !== R.nt) R.dead = new Uint8Array(R.nt);
        const was = T.map(t => R.dead[t]); for (const t of T) R.dead[t] = 5; marks.push([R, was]); } }
    T.forEach((t, j) => { saved[j*3] = ix[t*3]; saved[j*3+1] = ix[t*3+1]; saved[j*3+2] = ix[t*3+2]; ix[t*3+1] = ix[t*3+2] = ix[t*3]; });
    // (a skin_break record on the same index keeps them gone through its next event (dead 5: the debris took them; any
    // dead >= 2 stays gone - DMG-WALL's convention) - the marks kept, so a heal gives them back to it)
`;
const n = s.split(A).length - 1;
if (n !== 1) { console.error('anchor count ' + n); process.exit(1); }
s = s.replace(A, B);
fs.writeFileSync(p, s, 'latin1');
console.log('patched; CR ' + (s.match(/\r/g) || []).length);
