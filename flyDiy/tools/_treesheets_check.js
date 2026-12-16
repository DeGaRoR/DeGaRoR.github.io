#!/usr/bin/env node
// _treesheets_check.js - GATE TREESHEETS (World, A0's ask of 15 Dec 2026): THE FAR TREES' SHEETS ARE THE ONES A TREE CAN BE
// PLANTED WITH, ALL OF THEM, AND NO OTHER.
//
// Why: the user's 6 GB GTX 1660 stood at 4.4 GB, 790 MB of it the forest's two impostor arrays: 74 layers held, 61 used, and 23
// of those never drawn - 19 'stand' sheets (TREE_MIX.furnished is 1, the user's ruling: only full trees show) and the dead
// trees' one picture made three times. A sheet too few is worse than one too many: past the near bands that tree is not there.
//
//   THE RULES (node, seconds): imp_hold.js made / deal on the real pack, every biome mix and every planting of the island's record
//     T1 every series dealt to a tree has its sheet, at furnished 1 and with the developer slider below it (0.5, 0)
//     T2 the stand sheets are made when, and only when, the slider is below 1
//     T3 the slider moved and not applied: no tree takes a stand sheet its list was not made with
//     T4 the sheets the island's species need, counted: the living ones' two (full, dead) and the dead ones' ONE
//     T5 wired: render_world.js deals and makes by these rules, counts before it reserves (one exact grow; a dead tree's other
//        series draw its rungs' sheet: GATE IMPSHARE), a tree without a sheet is counted and said
//     T6 the species a mix names and this map plants none of, BY NAME with its reason (NOT_HERE): no planting of the record names it, and no
//        mix but the one its reason gives - one planted somewhere is a fault, not a species to leave out
//   THE PAGE (page_rig: the served index.html, flying; SKIP without Chrome)
//     P1 no planted tree asked for a sheet that was not made; the sheets made ARE the ones this map's trees can ask for, by name (its
//        catalogue narrowed by trees.js treeReachOf: T4 counts every mix's species, Metlakatla's maple among them), none held beyond them
//     P1b the species left without sheets are NOT_HERE's, those alone, and the live map (its premises stamped) reaches none of them
//     P2 every far card planted (the scene's merged meshes) names a layer whose sheet is made, of its own species
//     P3 the slider to 0.5: the stand sheets are made, trees take them, and still none is missing; back to 1
//     P4 no page exception
//   IN THREE SHARDS (run_gates `shards: 3, shardAlone: true`; A0 Assist 16 Dec): one page through all of it took 38 min on a cloud worker and the
//     battery cuts at 30. Each shard boots its own page and flies: P1 P1b P2 | the slider to 0.5, P3 | to 0.5 until stand trees are drawn and
//     back, P3b. The rules are seconds and run in each. Without --shard the three run one after the other.
//
//   node tools/_treesheets_check.js               -> GATE TREESHEETS: PASS|FAIL
//   node tools/_treesheets_check.js --no-browser  -> the rules alone
//   node tools/_treesheets_check.js --selftest    -> five broken rules must each turn their row red
//   node tools/_treesheets_check.js --dump <dir> [--q gfx=potato]   no verdict: the sheets' hashes by species and series, the
//        planted trees' hash round the aeroplane and two pictures (the hold, 120 m over the wood) - run on two builds and compare
//        (--compare <dirA> <dirB>)
'use strict';
const SHD = require('./_shard.js');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
let quiet = false; const rows = [], row = (id, ok, what) => { rows.push([id, !!ok, what]); if (!quiet) console.log('  ' + (ok ? 'ok   ' : 'FAIL ') + id + '  ' + what); };
const SER = ['rungs', 'stand', 'snag'];
const load = src => { const M = { exports: {} }; new Function('module', 'window', 'globalThis', src)(M, undefined, undefined); return M.exports; };
const HOLD = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'imp_hold.js'), 'utf8');
const RW = fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'render_world.js'), 'utf8');

// the species of the pack's mixes this map plants none of, and why: the mixes that name it, all on ground this map has not got
const NOT_HERE = { maple: { mixes: ['borders'], why: "this map plants none: the mix 'borders' alone names it, the streets of Metlakatla (code 15), which the game cuts" } };
// the species the island plants: { collection: { living, subjects }, dead shares it can be dealt with }
function island() {
  const W = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'src', 'viewer', 'trees_pack.js'), 'utf8') + '\n;if (typeof TREE_PACK !== "undefined") window.TREE_PACK = TREE_PACK;')(W);
  const P = W.TREE_PACK, T = new Map(); for (const c of P.collections) if (c.subjects && c.subjects.length && (!c.kind || c.kind === 'tree' || c.kind === 'dead')) T.set(c.name, c);
  const mixes = Object.entries(P.biomes.mixes).map(([n, m]) => ['mix ' + n, m.species || {}]);
  const rec = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'fixtures', 'island_jolene.json'), 'utf8'));
  (function walk(o, p) { if (!o || typeof o !== 'object') return; for (const k in o) { if (k === 'veg' && o[k] && o[k].species) mixes.push(['record ' + p, o[k].species]); walk(o[k], p + '.' + k); } })(rec.layers, '');
  const deals = [], used = new Set();
  for (const [n, sp] of mixes) for (const k in sp) if (T.has(k) && sp[k].proportion !== 0) { used.add(k); const c = T.get(k); deals.push([n, c, sp[k].dead !== undefined ? +sp[k].dead : (c.place && c.place.dead) || 0]); }
  // and the whole pool, where no mix names the ground, or with ?mixdead=0: the collection's own share
  for (const k of used) deals.push(['the pool', T.get(k), (T.get(k).place && T.get(k).place.dead) || 0]);
  const named = {}; for (const [n, sp] of mixes) for (const k in sp) if (sp[k].proportion !== 0) (named[k] = named[k] || new Set()).add(n);
  (function walk(o, p) { if (!o || typeof o !== 'object') return; for (const k in o) { const v = o[k], at = p + '.' + k; if (typeof v === 'string' && T.has(v.split('|')[0]) && !/\.name$/.test(at)) (named[v.split('|')[0]] = named[v.split('|')[0]] || new Set()).add('record ' + at); walk(v, at); } })(rec.layers, '');
  return { named, deals, mixes: mixes.length, cols: [...used].map(k => T.get(k)) };
}
const R = []; for (let i = 0; i < 4000; i++) R.push(i / 4000); R.push(1 - 2 ** -32, 1 - 2 ** -53);
function rules(H, I) {
  let trees = 0; const miss = new Set();
  for (const f of [1, 0.5, 0]) for (const [n, c, dead] of I.deals) for (const r of R) { trees++; const s = SER[H.deal(r, dead, f, H.made('stand', f))]; if (!s || !H.made(s, f)) miss.add(n + ': ' + c.name + ' ' + s + ' at furnished ' + f); }
  row('T1', !miss.size && I.deals.length > 40, trees + ' trees dealt over ' + I.mixes + ' mixes and plantings (' + I.deals.length + ' species in them): ' + (miss.size ? miss.size + ' kinds without a sheet, first ' + [...miss][0] : 'every one has its sheet'));
  const at = f => SER.map(s => +H.made(s, f)).join(''); let st = 0; for (const r of R) if (H.deal(r, 0.05, 0.5, true) === 1) st++;
  row('T2', at(1) === '101' && at(0.95) === '111' && at(0) === '111' && st > 1000, 'made (full, stand, dead) at furnished 1: ' + at(1) + ', 0.95: ' + at(0.95) + ', 0: ' + at(0) + '; at 0.5 ' + st + ' of ' + R.length + ' trees are stand trees');
  let stale = 0; for (const f of [0, 0.5, 0.99]) for (const r of R) if (H.deal(r, 0.05, f, false) === 1) stale++;
  row('T3', !stale, 'the slider moved without its replant: ' + stale + ' trees asking for a stand sheet never made');
  const parts = new Set(); for (const c of I.cols) for (const s of c.subjects) for (const q of SER) if (H.made(q, 1)) parts.add(c.name + '|' + s.name + '|' + (q !== 'rungs' && s[q] && s[q].length ? q : 'rungs'));
  const liv = I.cols.filter(c => c.kind !== 'dead').reduce((n, c) => n + c.subjects.length, 0), dd = I.cols.filter(c => c.kind === 'dead').reduce((n, c) => n + c.subjects.length, 0);
  row('T4', parts.size === 2 * liv + dd && parts.size >= 30, liv + ' living models and ' + dd + ' dead ones: ' + parts.size + ' sheets at the most, every mix reached (' + Math.round(parts.size * 32 / 3) + ' MB at 1024, the pair)');
  const out = Object.keys(NOT_HERE).map(k => [k, [...(I.named[k] || [])].filter(n => !NOT_HERE[k].mixes.includes(n.replace(/^mix /, '')))]), planted = out.filter(o => o[1].length);
  row('T6', !planted.length && out.every(([k]) => I.named[k]), planted.length ? 'PLANTED, yet left without sheets: ' + planted.map(o => o[0] + ' by ' + o[1].slice(0, 3).join(', ')).join('; ') : out.map(([k]) => k + ' - ' + NOT_HERE[k].why).join('; '));
  return parts.size;
}
function wired() {
  const has = [['the deal', /const seriesOf = \(r, dead, stand\) => IH\.deal\(r, dead, TREE_MIX\.furnished, stand\);/], ['both lists say whether they have stands', /stand: standsMade\(\),[\s\S]*stand: standsMade\(\),/],
    ['every deal passes it', null], ['the count leaves out what is never dealt', /for \(const S of H\.series\) \{ if \(S\.made === false\) continue;[\s\S]{0,400}IMPA\.grow\(want, true\);/], ['the woodland reserves first', /if \(PROTO\) IMPA\.room\(PROTO\);[\s\S]{0,200}const GROUPS = PROTO/], ['the fill reserves first', /IMPA\.room\(real\);\s*\n\s*for \(const H of real\)/],
    ['exact means exact', /const cap = \(exact && IMP_SHARE\) \? need : Math\.min\(IMPA_MAX/], ['a list knows which sheets it has', /parts: B0\.parts, scaleY: B0\.scaleY \|\| 1, made: IH\.made\(ser, TREE_MIX\.furnished\) \}/], ['no sheet for a series never dealt (woodland)', /if \(P && !P\.series\[si\]\.made\) \{ out\.push\(null\); return; \}/],
    ['(fill)', /if \(!S\.made\) return;[\s\S]{0,200}bakeImpostorAtlas\(S\.parts, \{ key: H\.key/], ['a missing sheet counted (woodland)', /sheetNeed\(P\.key, si, c, layerOf\(impM\[si\]\)\)/], ['(fill)', /sheetNeed\(SH\.key, si, cnt\[si\], l\)/],
    ['the slider makes the fill\'s shapes again', /SHAPE\.list\[0\]\.stand !== standsMade\(\)\) \{ if \(setShapes\(\)\) evictAll\(\); \}/]];
  const calls = [...RW.matchAll(/\bseriesOf\(([^\n;]*?)\)(?= : 0;|; cnt)/g)].map(m => m[1]), bad = has.filter(([n, re]) => re ? !re.test(RW) : !(calls.length === 3 && calls.every(c => /, (P|SH)\.stand$/.test(c)))).map(h => h[0]);
  row('T5', !bad.length, 'render_world.js: ' + (bad.length ? 'NOT ' + bad.join('; ') : 'made, dealt, reserved and counted by these rules (' + calls.length + ' deals)'));
}

// ---- the page
const HASH = "const H32 = a => { let h = 2166136261 >>> 0; for (let i = 0; i < a.length; i++) { h ^= a[i]; h = Math.imul(h, 16777619) >>> 0; } return h.toString(16); };";
const STAT = "(() => { const T = window.TREE_FILL; return T && T.sheetStat ? T.sheetStat() : null; })()";
// the sheets this map's trees can ask for: every tree of the narrowed catalogue (trees.js treeList, GATE TREES' reach row), the pack's own series
const WANTED = f => `(() => { const out = []; for (const e of treeList()) for (const q of ['rungs', 'stand', 'snag']) if (IMP_HOLD.made(q, ${f}) && (q === 'rungs' || (e.sub[q] && e.sub[q].length))) out.push(e.key + ' ' + q); return out.sort(); })()`;
// every merged far-card mesh in the world's scene: its instances by row, and the rows (IMP-SHARE: a dead tree's snag is a row on its rungs' sheet,
// [3] true: no sheet of its own)
const CARDS = `(() => { let top = FLIGHT_PROBE.craft(); while (top.parent) top = top.parent; const by = {}; let meshes = 0, trees = 0;
  top.traverse(o => { const A = o.isInstancedMesh && o.geometry && o.geometry.attributes.aLayer; if (!A) return; meshes++; for (let i = 0; i < o.count; i++) { const l = A.array[i]; by[l] = (by[l] || 0) + 1; trees++; } });
  return { meshes, trees, by, made: TREE_FILL.impShare().list.map(s => [s.row, s.key, s.series, s.shares !== null && s.shares !== undefined]) }; })()`;
async function start(name, size) { const P = require('./page_rig.js');
  return P.start({ needGpu: false, soft: true, q: opt('q', 'gfx=potato'), cap: +opt('cap', 3500), boot: 900, size: opt('size', size || '960x540'), name, log: t => console.log('  .    ' + String(t).slice(0, 200)) }); }
async function settle(rig) {   // the sheets judged, the near cells planted: the same count of trees five times running
  let last = -1, same = 0; for (let i = 0; i < 300 && same < 5; i++) { await rig.frames(3); const c = await rig.J(CARDS), st = await rig.J("(() => { const a = WORLD.treeAtlases().filter(a => a && a.layer >= 0); return a.length && a.every(x => x.check); })()"); if (c.trees === last && c.trees > 0 && st) same++; else same = 0; last = c.trees; } }
async function page(most, I, job) {   // job (the header): 'one' P1 P1b P2, 'half' P3, 'back' P3b - each with its own page and its own P4
  const t0 = Date.now(), at = () => ' [' + Math.round((Date.now() - t0) / 1000) + ' s]';
  let rig; try { rig = await start('treesheets-' + job, '480x270'); } catch (e) { if (/no Chrome found/.test(String(e && e.message))) { console.log('  SKIP the page: ' + e.message); return; } row('P0', false, job + ', the boot: ' + String(e && e.message || e).slice(0, 300)); return; }
  try {
    await rig.fly();
    const look = async f => { const s = await rig.J(STAT), c = await rig.J(CARDS), want = await rig.J(WANTED(f)), got = c.made.filter(m => !m[3]).map(m => m[1] + ' ' + m[2]), lack = want.filter(k => !got.includes(k)), over = got.filter(k => !want.includes(k)), made = new Map(c.made.map(m => [String(m[0]), m])), off = Object.keys(c.by).filter(l => !made.has(l)), by = [0, 0, 0]; for (const l in c.by) if (made.has(l)) by[SER.indexOf(made.get(l)[2])] += c.by[l]; return { s, c, off, by, same: want.length > 0 && !lack.length && !over.length && got.length === want.length && s.used === want.length && s.held === want.length,
      said: s.used + ' sheets made of ' + s.held + ' held at ' + s.px + ' px, ' + want.length + ' wanted' + (lack.length ? '; NOT made: ' + lack.join(', ') : '') + (over.length ? '; made for nothing: ' + over.join(', ') : '') }; };
    const slide = f => rig.ev('(() => { TREE_MIX.furnished = ' + f + '; TREE_MIX.apply(); return 1; })()');
    if (job === 'one') {
    await settle(rig); const a = await look(1);
    row('P1', a.s && !a.s.missing.length && a.same && a.s.used <= most && !a.s.stand, 'flying: ' + a.said + '; planted trees without one: ' + (JSON.stringify(a.s.missing) || '?') + at());
    const lv = await rig.J(`(() => { const r = treeReachOf(FLIGHT_PROBE.world()), l = new Set(treeList().map(e => e.col.name)); return { reach: r && r.filter(n => ${JSON.stringify(I.cols.map(c => c.name))}.includes(n)), list: [...l] }; })()`);
    const out = I.cols.map(c => c.name).filter(n => !lv.list.includes(n)).sort(), bad = out.filter(n => !NOT_HERE[n]).concat(Object.keys(NOT_HERE).filter(n => !out.includes(n)).map(n => n + ' (here after all)')), hit = (lv.reach || out).filter(n => out.includes(n));
    row('P1b', !bad.length && !hit.length, 'without sheets: ' + (out.map(n => n + ' - ' + (NOT_HERE[n] ? NOT_HERE[n].why : 'NO REASON GIVEN')).join('; ') || 'none') + (bad.length ? '; NOT as said: ' + bad.join(', ') : '') + (hit.length ? '; PLANTED on the live map: ' + hit.join(', ') : ''));
    row('P2', a.c.trees > 5000 && !a.off.length && !a.by[1] && a.by[2] > 0, a.c.trees + ' far cards in ' + a.c.meshes + ' meshes: full ' + a.by[0] + ', stand ' + a.by[1] + ', dead ' + a.by[2] + '; on a layer never made: ' + (a.off.map(l => l + ' x' + a.c.by[l]).join(', ') || 'none'));
    } else if (job === 'half') {   // the slider moved as soon as it flies
    const n1 = (await rig.J(WANTED(1))).length; await slide(0.5); await settle(rig);
    const b = await look(0.5);
    row('P3', b.s.stand && b.same && b.s.used > n1 && !b.s.missing.length && !b.off.length && b.by[1] > 0.2 * b.c.trees, 'the slider at 0.5: ' + b.said + '; full ' + b.by[0] + ', stand ' + b.by[1] + ', dead ' + b.by[2] + '; without a sheet: ' + JSON.stringify(b.s.missing) + ' ' + b.off.join(',') + at());
    } else {   // to 0.5 until stand trees are drawn, and back
    await slide(0.5); let st = 0; for (let i = 0; i < 400 && !st; i++) { await rig.frames(3); st = (await look(0.5)).by[1]; }
    await slide(1); await settle(rig);
    const c = await look(1); row('P3b', st > 0 && !c.s.stand && !c.by[1] && !c.s.missing.length && !c.off.length && c.c.trees > 5000, '0.5 until ' + st + ' stand trees were drawn, and back at 1: full ' + c.by[0] + ', stand ' + c.by[1] + ', dead ' + c.by[2] + ', without a sheet ' + c.s.missing.length + at());
    }
    const exc = rig.errors.filter(t => /^EXC /.test(t)); row('P4', !exc.length, job + ', page exceptions: ' + (exc.length ? exc.length + ', first ' + exc[0].slice(0, 240) : 'none'));
  } catch (e) { row('P0', false, 'the page run threw: ' + String(e && e.stack || e).slice(0, 400)); } finally { try { await rig.close(); } catch (e) {} }
}
async function dump(dir) {
  fs.mkdirSync(dir, { recursive: true }); const rig = await start('treesheets-dump');
  try {
    await rig.fly(); await rig.pause(); await settle(rig); const out = { q: opt('q', 'gfx=potato'), stat: await rig.J(STAT), sheets: {} };
    for (const s of await rig.J('TREE_FILL.sheets()')) { const h = await rig.J(`(() => { ${HASH} return ['col', 'nrm'].map(w => H32(TREE_FILL.sheetRead(${s.layer}, w))); })()`); out.sheets[s.key + ' ' + s.series] = { h, cy: s.cy, diam: s.diam, tint: s.tint }; }
    const A = (await rig.anchor()).at, views = [['hold', A, 2.2, -0.02], ['over', [A[0], A[1] + 120, A[2]], 2.2, -0.35]];
    out.at = A; out.census = await rig.J(`(() => { const L = TREE_FILL.census(${A[0] - 1500}, ${A[2] - 1500}, ${A[0] + 1500}, ${A[2] + 1500}); ${HASH} const s = L.map(t => [t.key, t.ser === 1 ? 'STAND' : t.ser, t.x.toFixed(3), t.y.toFixed(3), t.z.toFixed(3), t.yaw.toFixed(4), t.s.toFixed(4), t.sy.toFixed(4)].join()).sort(); return { trees: L.length, h: H32(new TextEncoder().encode(s.join('|'))) }; })()`);
    for (const [n, p, yaw, pitch] of views) { await rig.eye(p[0], p[1] + (n === 'hold' ? 4 : 0), p[2], yaw, pitch); await settle(rig); for (const k of ['a', 'b']) { const g = await rig.grab({ settle: 20, craft: false }); fs.writeFileSync(path.join(dir, n + '_' + k + '.png'), g); out[n + '_' + k] = g.info; } }
    fs.writeFileSync(path.join(dir, 'dump.json'), JSON.stringify(out, null, 1)); console.log('DUMP ' + dir + ': ' + Object.keys(out.sheets).length + ' sheets, ' + out.census.trees + ' trees ' + out.census.h + ', 2 views x 2');
  } finally { try { await rig.close(); } catch (e) {} }
}
// an 8-bit RGB(A) PNG's pixels (page_rig's own pictures)
function png(f) { const b = fs.readFileSync(f), z = require('zlib'); let o = 8, w = 0, h = 0, ct = 0; const D = []; while (o < b.length) { const n = b.readUInt32BE(o), t = b.toString('latin1', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + n); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; } else if (t === 'IDAT') D.push(d); o += 12 + n; }
  const c = ct === 6 ? 4 : 3, r = z.inflateSync(Buffer.concat(D)), st = w * c, p = Buffer.alloc(st * h); for (let y = 0; y < h; y++) { const ft = r[y * (st + 1)]; for (let x = 0; x < st; x++) { const a = x >= c ? p[y * st + x - c] : 0, u = y ? p[(y - 1) * st + x] : 0, q = x >= c && y ? p[(y - 1) * st + x - c] : 0; let v = r[y * (st + 1) + 1 + x];
    if (ft === 1) v += a; else if (ft === 2) v += u; else if (ft === 3) v += (a + u) >> 1; else if (ft === 4) { const e = a + u - q, pa = Math.abs(e - a), pb = Math.abs(e - u), pc = Math.abs(e - q); v += pa <= pb && pa <= pc ? a : pb <= pc ? u : q; } p[y * st + x] = v & 255; } } return { w, h, c, p }; }
const diff = (f, g) => { const A = png(f), B = png(g); if (A.w !== B.w || A.h !== B.h) return 'sizes differ'; let n = 0, big = 0, max = 0, sum = 0; for (let i = 0; i < A.w * A.h; i++) { let d = 0; for (let k = 0; k < 3; k++) d = Math.max(d, Math.abs(A.p[i * A.c + k] - B.p[i * B.c + k])); if (d) n++; if (d > 8) big++; max = Math.max(max, d); sum += d; } const t = A.w * A.h; return (100 * n / t).toFixed(3) + ' % of pixels differ, ' + (100 * big / t).toFixed(3) + ' % by more than 8, the most ' + max + ', mean ' + (sum / t).toFixed(4); };
function compare(a, b) {
  const A = JSON.parse(fs.readFileSync(path.join(a, 'dump.json'), 'utf8')), B = JSON.parse(fs.readFileSync(path.join(b, 'dump.json'), 'utf8')), k = Object.keys(B.sheets), bad = k.filter(x => JSON.stringify(A.sheets[x]) !== JSON.stringify(B.sheets[x]));
  console.log('SHEETS ' + Object.keys(A.sheets).length + ' -> ' + k.length + '; of those kept, different: ' + (bad.join(', ') || 'none')); console.log('TREES ' + JSON.stringify(A.census) + ' -> ' + JSON.stringify(B.census) + (JSON.stringify(A.census) === JSON.stringify(B.census) ? ' THE SAME' : ' DIFFERENT'));
  for (const v of ['hold', 'over']) { console.log('VIEW ' + v + ' A/B: ' + diff(path.join(a, v + '_a.png'), path.join(b, v + '_a.png'))); console.log('     ' + v + ' A twice: ' + diff(path.join(a, v + '_a.png'), path.join(a, v + '_b.png')) + ' | B twice: ' + diff(path.join(b, v + '_a.png'), path.join(b, v + '_b.png'))); }
}
(async () => {
  if (argv.includes('--compare')) { const i = argv.indexOf('--compare'); compare(argv[i + 1], argv[i + 2]); return; }
  if (argv.includes('--dump')) { try { await dump(opt('dump')); } catch (e) { console.log('DUMP FAILED ' + String(e && e.stack || e).slice(0, 600)); process.exit(1); } process.exit(0); }
  const I = island();
  if (argv.includes('--selftest')) {
    const F = { 'the dead sheets not made': [/ser !== 'stand' \|\| furnished < 1/, "ser === 'rungs'", 'T1'], 'stands made always': [/ser !== 'stand' \|\| furnished < 1/, 'true', 'T2'], 'stands never made': [/ser !== 'stand' \|\| furnished < 1/, "ser !== 'stand'", 'T2'], 'a list without stands deals them': [/\(!st \|\| /, '(', 'T3'] };
    // and a species left out that the record plants (pine_lampi, two woods of the AFB) must turn T6 red
    const mp = NOT_HERE.maple; NOT_HERE['pine_lampi.glb'] = mp; quiet = true; rules(load(HOLD), I); quiet = false; delete NOT_HERE['pine_lampi.glb']; const t6 = rows.some(r => r[0] === 'T6' && !r[1]); rows.length = 0; console.log('  ' + (t6 ? 'ok   ' : 'FAIL ') + 'a planted species left without sheets: ' + (t6 ? 'red T6' : 'nothing red'));
    let ok = t6; for (const f in F) { const s = HOLD.replace(F[f][0], F[f][1]); rows.length = 0; quiet = true; if (s !== HOLD) rules(load(s), I); quiet = false; const red = rows.filter(r => !r[1]).map(r => r[0]), hit = red.includes(F[f][2]); if (!hit) ok = false; console.log('  ' + (hit ? 'ok   ' : 'FAIL ') + f + ': red ' + (red.join(' ') || 'nothing') + ' (wanted ' + F[f][2] + ')'); }
    console.log('GATE TREESHEETS-SELFTEST: ' + (ok ? 'PASS' : 'FAIL')); process.exit(ok ? 0 : 1);
  }
  console.log('GATE TREESHEETS - the far trees\' sheets: every one a tree can be planted with, and no other');
  const want = rules(load(HOLD), I); wired(); if (!argv.includes('--no-browser')) for (const job of ['one', 'half', 'back']) if (SHD.take()) await page(want, I, job);
  const bad = rows.filter(r => !r[1]); console.log('GATE TREESHEETS: ' + (bad.length ? 'FAIL' : 'PASS')); process.exit(bad.length ? 1 : 0);
})();
