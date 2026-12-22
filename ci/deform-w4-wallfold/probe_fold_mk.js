// builds probe_fold.js from the card's tools/_dmg_wall_study.js: verbatim but the end-of-case sum also adds R.folded (skin_break.js
// wallFold's count of wall triangles it removed) per scheme, and its study line prints it
const fs = require('fs'); let s = fs.readFileSync(process.argv[2], 'utf8');
const A = 'm.followed += R.followed || 0;';
if (s.split(A).length !== 2) throw 'anchor';
s = s.replace(A, A + ' m.folded = (m.folded || 0) + (R.folded || 0); m.foldRecs = (m.foldRecs || 0) + (R.folded ? 1 : 0);');
s = s.replace("' followed ' + s.followed +", "' followed ' + s.followed + ' FOLDED ' + (s.folded || 0) + ' (records ' + (s.foldRecs || 0) + ')' +");
if (!s.includes('FOLDED')) throw 'print';
fs.writeFileSync(process.argv[3], s);
