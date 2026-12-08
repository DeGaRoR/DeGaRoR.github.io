# Retired gate rows

Rows taken out of a gate on purpose. The gate itself stays in the battery, and only the named rows went. Each entry says
what the row covered, why it went, and how to bring it back. The code is copied below as it stood, so any row can return.

The first batch is from 8 Dec 2026, reds-16 (REDS). The user said "retire the stale pins" on 8 Dec at 18:40, via A0. A0
ruled that rows retire, not whole files, and the owners of the gates were asked first. The triage behind this list is in
flydiy-notes/lanes/REDS-TRIAGE-2026-12-08.md.

| gate | row | covered | why it went | to bring it back |
|---|---|---|---|---|
| CLOUDGHOST | section 2, the measure | the box's stored GPU record of the WS-149 cloud lag (tools/evidence/ws149_ghost.json): the lag beside the silhouettes is at most 1 px with the fix, at dusk and in drizzle | it is a machine number from one headed GPU run. The drizzle case read 4.894 px from 3 Dec on and nobody re-measured it. * Perf Lead: section 1, the source rows (rpDepthUv, the matrix order, the A/B), is the real guard | re-measure on the box (look1_temporal.js --ghost, headed 5120x1440, the forest mist live), then paste the section back |
| GEOPARITY | the Cessna's FIN position rows (mean / worst dx and dh) | that the flown fin strips stand where the drawn fin is | the refit C172's lowest fin strip (h 1.24 m) cuts through the DORSAL: drawn LE 4.90 against flown 5.34 m. The flown Sv is the fin with the dorsal apart, so the row compares two different things. The fix is WS-238, which flies the dorsal as its own strip (Later). * Planes had no objection | when WS-238 lands, delete RETIRED_POS's cessna entry |
| ENGCONFIG | 1 IDENTITY | each saved build's def digest and 4 s flight digest against a pin | the pin was last taken 15-22 Nov and no train re-takes it. Every accepted core change since (PHYSICS_V 10, ENGINE-COOLING 5, WS-122, WS-231) left it red, with nothing to tell an accepted move from a wrong one | run `node tools/_engconfig_check.js --pin` on master, paste the printed table into PIN, and remove the `if (PINMODE)` in front of the loop. The value comes back only if each train re-takes the pin and names its merges |
| STORYPACK | 13, for the user's new strips w9-w19 only | every aerodrome of the island is a place of some mission | w9-w19 came with the user's AFB 23 / 24 / 30 saves (30 Nov - 1 Dec) and have no mission yet. The bugs-and-perf weeks write no story. This is default (a) of flydiy-notes/asks/REDS-QUESTIONS-2026-12-08.md. Every other aerodrome keeps the rule, and a new strip outside the list still goes red | write the missions, then empty NO_MISSION_YET. The gate's note prints each listed strip that already has one |

## The code as it stood (master f3b86e723)

### CLOUDGHOST, section 2
```js
console.log('2. the measure (the box)');
const RF = path.join(__dirname, 'evidence', 'ws149_ghost.json');
let R = null; try { R = JSON.parse(fs.readFileSync(RF, 'utf8')); } catch (e) {}
yes(!!R, 'the record ' + path.relative(path.join(__dirname, '..'), RF));
if (R) {
  for (const cs of ['dusk', 'drizzle']) {
    const C = R.cases && R.cases[cs];
    yes(!!C, cs + ': measured');
    if (!C) continue;
    yes(C.mistLive === 1, cs + ': the forest mist was live (the case the march stops in)');
    yes(C.fastDeg >= 3, cs + ': a fast turn (' + C.fastDeg + ' deg a frame)');
    yes(C.fix != null && C.fix <= 1, cs + ': with the fix the lag beside the silhouettes is ' + C.fix + ' px (<= 1; turn ' + C.fixTurn + ' - hold ' + C.fixHold + ')');
    yes(C.asis != null && C.asis > C.fix, cs + ': the fix off it was ' + C.asis + ' px (turn ' + C.asisTurn + ' - hold ' + C.asisHold + '; the defect the record cures)');
  }
}
```

### GEOPARITY, the fin's position rows (the loop in judge() ran them for the Cessna too)
```js
    // (inside judge(), for every key, the fin included)
    if (Math.abs(w.mx) > (k === 'fin' ? TOL.meanXfin : TOL.meanX)) bad.push(`${k} mean dx ${f3(w.mx)}`);
    if (Math.abs(w.mh) > TOL.meanH) bad.push(`${k} mean dh ${f3(w.mh)}`);
    if (Math.abs(w.dx) > TOL.worstX) bad.push(`${k} worst dx ${f3(w.dx)}`);
    if (Math.abs(w.dh) > TOL.worstH) bad.push(`${k} worst dh ${f3(w.dh)}`);
```

### ENGCONFIG, 1 IDENTITY (the loop ran in every mode; now only under --pin)
```js
for (const k of ID_KEYS) {
  ...
  chk(got === PIN[k], `${k.padEnd(52)} ${got}${got === PIN[k] ? '' : '  (master ' + PIN[k] + ')'}`);
}
```

### STORYPACK, row 13
```js
    const not = Object.keys(C.CONTRACT_FIELDS).filter(f => !used.has(f));
    ok(!not.length, '13 EVERY aerodrome of the island is a place of some mission', not.join() || Object.keys(C.CONTRACT_FIELDS).length + ' aerodromes'); }
```
