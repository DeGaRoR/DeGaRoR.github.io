// genph.js SHA LABEL -> fullph/reds-fullph-<part>.txt from the fullb2 halves (same shard split), ref + names swapped
const fs = require('fs'), [SHA, LABEL] = process.argv.slice(2);
if (!/^[0-9a-f]{40}$/.test(SHA || '')) { console.error('full SHA needed'); process.exit(2); }
fs.mkdirSync('fullph', { recursive: true });
for (const p of ['1a','1b','2a','2b','3a','3b','4a','4b','5a','5b']) {
  let s = fs.readFileSync('reds-fullb2-' + p + '.txt', 'utf8');
  s = s.replace(/3d854a84c27e3d19210c3d96f2d6763cb9284177/g, SHA).replace(/reds-fullb2-/g, 'reds-fullph-').replace(/\(claude\/a0-brutus-2[^)]*\)/g, '(' + LABEL + ')').replace(/brutus-2/g, LABEL);
  fs.writeFileSync('fullph/reds-fullph-' + p + '.txt', s);
}
console.log('fullph lists for', SHA, LABEL);
