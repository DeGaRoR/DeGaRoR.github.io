// Review-only runner: tools/soft_still.js with (a) a device scale factor, (b) the suggested edits served IN PLACE of the
// repo's files (PATCH_DIR, the page must be dev.html), (c) one tree map's first request failed (ABORT=1). Repo untouched.
const fs = require('fs'), path = require('path');
const i = process.argv.indexOf('--dsf'); const DSF = i >= 0 ? +process.argv[i + 1] : 1; if (i >= 0) process.argv.splice(i, 2);
const PATCH = process.env.PATCH_DIR || '', ABORT = process.env.ABORT === '1';
const pw = (() => { for (const p of ['playwright', '/opt/node-tools/node_modules/playwright']) { try { return require(p); } catch (e) {} } })();
const L = pw.chromium.launch.bind(pw.chromium);
const say = s => console.log('[route] ' + s);
pw.chromium.launch = async o => {
  const b = await L(o); const np = b.newPage.bind(b);
  b.newPage = async opts => {
    const page = await np(opts && opts.viewport ? Object.assign({}, opts, { deviceScaleFactor: DSF }) : opts);
    if (PATCH) {
      const names = fs.readdirSync(PATCH).filter(f => /\.js$/.test(f)); const served = {};
      await page.route(u => /\/src\/viewer\/[^/]+\.js$/.test(u.pathname) && names.includes(path.basename(u.pathname)), r => {
        const f = path.basename(new URL(r.request().url()).pathname); served[f] = (served[f] || 0) + 1; if (served[f] === 1) say('patched ' + f);
        return r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(PATCH, f), 'utf8') });
      });
    }
    if (ABORT) {
      let victim = null, n = 0;
      await page.route(u => /\/media\/tex\/trees\/[^/]+_branch_[^/]+\.png$/.test(u.pathname), r => {
        const u = new URL(r.request().url()).pathname;
        if (!victim) victim = u;
        if (u === victim) { n++; say('tree map request ' + n + ' ' + path.basename(u) + (n === 1 ? ' -> FAILED on purpose' : ' -> let through')); if (n === 1) return r.abort('failed'); }
        return r.continue();
      });
    }
    return page;
  };
  return b;
};
const SS = require(path.resolve(__dirname, '../../../tools/soft_still.js'));
const o = SS.parse();
SS.still(o).then(R => { console.log('SOFT_STILL ' + JSON.stringify(R).slice(0, 4000)); process.exit(0); }, e => { console.log('SOFT_STILL_FAIL ' + (e && e.message)); process.exit(1); });
