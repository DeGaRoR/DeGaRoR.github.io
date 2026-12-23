// node hk_cmp.js <base.json> <card.json>: hook-case governance and the cap changes, card vs base
const fs = require('fs'); const A = JSON.parse(fs.readFileSync(process.argv[2])), B = JSON.parse(fs.readFileSync(process.argv[3]));
const HK = /^(hook|winch)/;
console.log('base: cert v ' + A.certV + ', ' + A.ms + ' ms (ms ' + JSON.stringify(A.msCert) + '), ' + A.names.length + ' cases; card: v ' + B.certV + ', ' + B.ms + ' ms (ms ' + JSON.stringify(B.msCert) + '), ' + B.names.length + ' cases');
console.log('cases only on the card: ' + B.names.filter(n => !A.names.includes(n)).join(', '));
console.log('cases only on the base: ' + (A.names.filter(n => !B.names.includes(n)).join(', ') || 'none'));
console.log('limit g base ' + A.limit + ' card ' + B.limit + '; ult ' + A.ult + ' / ' + B.ult + '; unconv base ' + JSON.stringify(A.unconv) + ' card ' + JSON.stringify(B.unconv));
if (A.nb !== B.nb) { console.log('BEAM COUNT DIFFERS ' + A.nb + ' vs ' + B.nb); }
const govT = B.beams.filter(b => b.byT && HK.test(b.byT)), govC = B.beams.filter(b => b.byC && HK.test(b.byC)), gov = B.beams.filter(b => (b.byT && HK.test(b.byT)) || (b.byC && HK.test(b.byC)));
const cnt = {}; for (const b of gov) for (const n of [b.byT, b.byC]) if (n && HK.test(n)) cnt[n] = (cnt[n] || 0) + 1;
console.log('members a hook case governs on the card: ' + gov.length + ' (tension ' + govT.length + ', compression ' + govC.length + '); by case ' + JSON.stringify(cnt));
const ch = B.beams.map((b, i) => { const a = A.beams[i]; const dT = b.Ft - a.Ft, dC = b.Fc - a.Fc; return { i, b, a, d: Math.max(Math.abs(dT), Math.abs(dC)), rT: a.Ft > 0 ? b.Ft / a.Ft : null, rC: a.Fc > 0 ? b.Fc / a.Fc : null }; }).filter(x => x.d > 1e-6).sort((x, y) => y.d - x.d);
console.log('beams whose cap changed: ' + ch.length + ' of ' + B.nb + '; of them governed by a hook case on the card: ' + ch.filter(x => (x.b.byT && HK.test(x.b.byT)) || (x.b.byC && HK.test(x.b.byC))).length);
const f = v => (v / 1000).toFixed(2) + 'k';
console.log('the 10 largest cap changes (N): index tags cls seam | cap t/c base -> card | governing t/c base -> card');
for (const x of ch.slice(0, 10)) console.log('  ' + x.i + ' ' + x.b.tags + ' ' + x.b.cls + ' ' + (x.b.seam || '-') + ' | t ' + f(x.a.Ft) + ' -> ' + f(x.b.Ft) + ', c ' + f(x.a.Fc) + ' -> ' + f(x.b.Fc) + ' | ' + x.a.byT + '/' + x.a.byC + ' -> ' + x.b.byT + '/' + x.b.byC);
for (const i of [46]) { const a = A.beams[i], b = B.beams[i]; console.log('beam ' + i + ' ' + b.tags + ' cls ' + b.cls + ' seam ' + (b.seam || '-') + ': base t ' + f(a.Ft) + ' (' + a.byT + ') c ' + f(a.Fc) + ' (' + a.byC + ') -> card t ' + f(b.Ft) + ' (' + b.byT + ') c ' + f(b.Fc) + ' (' + b.byC + ')'); }
console.log('hook nodes base ' + A.hookNodes.join(' ') + ' | card ' + B.hookNodes.join(' ') + '; weak ' + B.weakN + ' N (towLineN ' + B.towLineN + ' x weakK ' + B.weakK + '), x1.3 aerotow = ' + (1.3 * B.weakN) + ' N, x1.2 winch = ' + (1.2 * B.weakN) + ' N, spread over ' + B.hookNodes.length + ' nodes');
console.log('the members a hook case governs on the card (all ' + gov.length + '), cap t/c base -> card:');
for (const b of gov) { const a = A.beams[b.i]; console.log('  ' + b.i + ' ' + b.tags + ' ' + b.cls + ' ' + (b.seam || '-') + ' | t ' + f(a.Ft) + ' -> ' + f(b.Ft) + ', c ' + f(a.Fc) + ' -> ' + f(b.Fc) + ' | ' + a.byT + '/' + a.byC + ' -> ' + b.byT + '/' + b.byC); }
const rise = x => Math.max(x.b.Ft - x.a.Ft, x.b.Fc - x.a.Fc); const up = ch.filter(x => rise(x) > 1e-6).sort((x, y) => rise(y) - rise(x));
console.log('beams with a cap (t or c) that ROSE: ' + up.length + '; the 10 largest rises (by the rising side):');
for (const x of up.slice(0, 10)) console.log('  ' + x.i + ' ' + x.b.tags + ' ' + x.b.cls + ' ' + (x.b.seam || '-') + ' | t ' + f(x.a.Ft) + ' -> ' + f(x.b.Ft) + ', c ' + f(x.a.Fc) + ' -> ' + f(x.b.Fc) + ' | ' + x.a.byT + '/' + x.a.byC + ' -> ' + x.b.byT + '/' + x.b.byC);
