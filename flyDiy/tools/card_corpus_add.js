#!/usr/bin/env node
// card_corpus_add.js - ADD plane files to THE CARD CORPUS (CARD CONTRACT C3, A0 22 Dec): tools/fixtures/card_corpus/, the
// frozen set every future version of the game must still load (GATE CARDCORPUS). The folder only GROWS: a file is added
// with its bytes as they are, its source and a sha256; nothing here removes, renames or rewrites one (the gate fails if a
// listed file goes missing or changes). Its fingerprint is pinned by `node tools/_cardcorpus_check.js --pin-new`.
//
//   node tools/card_corpus_add.js <source> [<source> ...] [--why "text"]
//     <source>  a file in the tree (flyDiy-relative), or <rev>:<flyDiy-relative path> read from git (a deleted vintage)
//   Files are stored as <name>.card (not .json: the corpus is evidence, not a plane of the lists - GATE PLANELISTS reads
//   *.json plane files). A file whose bytes are already in the corpus is skipped (same sha256).
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const DIR = path.join(__dirname, 'fixtures', 'card_corpus');
const MAN = path.join(DIR, 'manifest.json');
const args = process.argv.slice(2);
const wi = args.indexOf('--why'); const why = wi >= 0 ? args.splice(wi, 2)[1] : '';
if (!args.length) { console.error('usage: node tools/card_corpus_add.js <file | rev:path> ... [--why "text"]'); process.exit(2); }
fs.mkdirSync(DIR, { recursive: true });
const man = fs.existsSync(MAN) ? JSON.parse(fs.readFileSync(MAN, 'utf8')) : { what: 'flydiy-card-corpus', v: 1, rule: 'append only: never remove, rename or rewrite an entry or its file (GATE CARDCORPUS)', files: [] };
const head = (() => { try { return cp.execFileSync('git', ['rev-parse', '--short=9', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch (e) { return 'tree'; } })();
const shas = new Set(man.files.map(f => f.sha256)), names = new Set(man.files.map(f => f.file));
let added = 0;
for (const src of args) {
  let buf, from;
  const m = /^([0-9a-f]{6,40}\^?|HEAD[~^0-9]*):(.+)$/.exec(src);
  if (m) { buf = cp.execFileSync('git', ['show', m[1] + ':flyDiy/' + m[2]], { cwd: ROOT, maxBuffer: 1 << 28 }); from = m[1] + ':' + m[2]; }
  else { buf = fs.readFileSync(path.join(ROOT, src)); from = head + ':' + src.replace(/\\/g, '/'); }
  const sha = crypto.createHash('sha256').update(buf).digest('hex');
  if (shas.has(sha)) { console.log('  same bytes already in: ' + src); continue; }
  let j; try { j = JSON.parse(buf.toString('utf8')); } catch (e) { console.log('  not JSON, skipped: ' + src); continue; }
  const s = j && (j.spec || j);
  if (!s || typeof s !== 'object' || Array.isArray(s) || !Array.isArray(s.wings)) { console.log('  not a plane file, skipped: ' + src); continue; }
  let base = path.basename(m ? m[2] : src).replace(/\.json$/i, '').replace(/[^\w.() -]+/g, '_').replace(/\s+/g, '_');
  let name = base + '.card', i = 2;
  while (names.has(name)) name = base + '_' + i++ + '.card';
  fs.writeFileSync(path.join(DIR, name), buf);
  const stated = (s && typeof s.v === 'number') ? s.v : (typeof j.v === 'number' ? j.v : null);
  man.files.push({ file: name, from, sha256: sha, stated, added: new Date().toISOString().slice(0, 10), ...(why ? { why } : {}) });
  shas.add(sha); names.add(name); added++;
  console.log('  added ' + name + '  (' + from + ', v ' + stated + ')');
}
fs.writeFileSync(MAN, JSON.stringify(man, null, 1) + '\n');
console.log(added + ' file(s) added; the corpus holds ' + man.files.length + '. Pin them: node tools/_cardcorpus_check.js --pin-new');
