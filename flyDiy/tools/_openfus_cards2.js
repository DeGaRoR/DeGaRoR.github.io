// WS-035 stills (WIP, not for landing): the Tiger Moth and the Camel as they are, and with a short rounded screen
// (openScreenW 0.45, openScreenRound 0.6), into _openfus_cards/ for plane_shot.
const path = require('path'), fs = require('fs'), R = path.resolve(__dirname, '..'); process.chdir(R);
const OUT = path.join(R, '_openfus_cards'); fs.mkdirSync(OUT, { recursive: true });
for (const [rel, key] of [['builds/candidates/tigermoth_2026-10.json', 'moth'], ['builds/candidates/camel_2026-10.json', 'camel']]) {
  const doc = JSON.parse(fs.readFileSync(path.join(R, rel), 'utf8'));
  fs.writeFileSync(path.join(OUT, key + '_screen_today.json'), JSON.stringify(doc));
  const d = JSON.parse(JSON.stringify(doc)), s = d.spec || d;
  Object.assign(s.cage, { openScreen: 1, openScreenW: 0.45, openScreenRound: 0.6 });
  fs.writeFileSync(path.join(OUT, key + '_screen_short_round.json'), JSON.stringify(d));
}
console.log('cards written');
