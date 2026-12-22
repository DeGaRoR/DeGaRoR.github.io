const fs = require('fs'), path = require('path'), T = process.argv[2];
let s = fs.readFileSync(path.join(T, '_parts_check.js'), 'utf8');
const A = 'if (!rescued) dead.push(S);';
if (s.split(A).length !== 2) throw new Error('anchor');
s = s.replace(A, `if (!rescued) { dead.push(S); if (/^brk/.test(S)) {
  const St = Object.assign({}, PLANE, { brkHold: 1 }), rs = PANELROWS.get(S) || [], q = ownerOf(S);
  console.log('DBG', S, 'expert', expert, 'inDISC brkHold', DISC.has('brkHold'), 'reach brkHold', reach('brkHold', PLANE, expert),
    'rows', rs.length, 'reach@brkHold1', reach(S, St, expert), 'part', q && q.key, 'gate', q && q.gate,
    'partWhen@St', q && q.when ? (() => { try { return q.when(St); } catch (e) { return 'E ' + e.message; } })() : null,
    'shown', rs.map(r => { try { return rowShown(r, St, expert); } catch (e) { return 'E ' + e.message; } }).join(','),
    'whens', rs.map(r => ((r.opts && r.opts.when) ? 'w' : '-') + r.whens.length + (r.opts && r.opts.level ? r.opts.level : '')).join(','),
    'whenVals', rs.map(r => [r.opts && r.opts.when].concat(r.whens).filter(Boolean).map(f => { try { return String(!!f(St)); } catch (e) { return 'E ' + e.message; } }).join('/')).join(' | '),
    'GEN_BRAKES', typeof GEN_BRAKES, 'crewOn', PLANE.crewOn, 'gearOn', PLANE.gearOn, 'gearFloats', PLANE.gearFloats);
} }`);
fs.writeFileSync(path.join(T, '_parts_dbg.js'), s);
console.log('wrote', path.join(T, '_parts_dbg.js'));
