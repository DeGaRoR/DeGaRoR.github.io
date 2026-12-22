// pp_hook.js - a PROBE hook (deform-w4-ppread). Loaded with NODE_OPTIONS="--require <abs>/pp_hook.js" into every node
// process. Wherever the core DEFINES `const POWERPLANTS = {` (00_registry.js, concatenated into tools/flight_core.js or
// any bundle), the text is changed IN MEMORY to call __ppHook(POWERPLANTS) on the line that closes the literal (same
// line, so no line number moves). __ppHook replaces every row's prop with a Proxy that counts reads of Tstatic / kV2
// by (row, field, caller file:line) and keeps a short stack. Counts go to $PP_LOG_DIR/<pid>.json (rewritten every 2 s
// and at exit). Covers require()/Module._compile and vm contexts (createContext / runInNewContext / Script); a process
// whose POWERPLANTS was never reached writes {wrapped: 0}.
'use strict';
const fs = require('fs'), path = require('path'), Module = require('module'), vm = require('vm');
const DIR = process.env.PP_LOG_DIR; if (!DIR) return;
const SELF = __filename;
const S = { pid: process.pid, argv: process.argv.slice(1), tag: process.env.PP_TAG || null, wrapped: 0, wrapWhere: [], reads: {}, transformed: [] };
const MARK = '\nconst POWERPLANTS = {';
function transform(code, where) {
  if (typeof code !== 'string') return code;
  const i = code.indexOf(MARK); if (i < 0) return code;
  const j = code.indexOf('\n};', i + MARK.length); if (j < 0) return code;
  S.transformed.push(String(where));
  return code.slice(0, j + 3) + ' (typeof __ppHook === "function" ? __ppHook : globalThis.__ppHook)(POWERPLANTS, ' + JSON.stringify(String(where)) + ');' + code.slice(j + 3);
}
function caller() {
  const lines = String(new Error().stack).split('\n').slice(1).map(l => l.trim());
  const fr = [];
  for (const l of lines) {
    if (l.includes(SELF)) continue;
    const m = l.match(/\(?((?:[A-Za-z]:)?[^()\s]+?):(\d+):(\d+)\)?$/); if (!m) continue;
    const fn = (l.match(/^at (?:async )?([^\s(]+) \(/) || [])[1] || '';
    fr.push({ file: m[1], line: +m[2], fn });
    if (fr.length >= 5) break;
  }
  return fr;
}
function hook(PP, where) {
  if (!PP || PP.__ppWrapped) return;
  try { Object.defineProperty(PP, '__ppWrapped', { value: true, enumerable: false }); } catch (e) {}
  S.wrapped++; S.wrapWhere.push(String(where));
  for (const k of Object.keys(PP)) {
    const row = PP[k]; if (!row || !row.prop || typeof row.prop !== 'object') continue;
    const tgt = row.prop;
    row.prop = new Proxy(tgt, { get(t, f, r) {
      if (f === 'Tstatic' || f === 'kV2') {
        const fr = caller(), c = fr[0] || { file: '?', line: 0, fn: '' };
        const key = k + '|' + f + '|' + c.file + ':' + c.line;
        const e = S.reads[key] || (S.reads[key] = { row: k, field: f, caller: c.file + ':' + c.line, fn: c.fn, n: 0, stack: fr.map(x => x.file + ':' + x.line + (x.fn ? ' ' + x.fn : '')) });
        e.n++;
      }
      return Reflect.get(t, f, r);
    } });
  }
}
globalThis.__ppHook = hook; Object.defineProperty(globalThis, "__ppState", { value: S, enumerable: false });
const oc = Module.prototype._compile;
Module.prototype._compile = function (content, filename) { return oc.call(this, transform(content, filename), filename); };
const put = ctx => { try { if (ctx && typeof ctx === 'object' && !Object.prototype.hasOwnProperty.call(ctx, '__ppHook')) Object.defineProperty(ctx, '__ppHook', { value: hook, enumerable: false, configurable: true, writable: true }); } catch (e) {} return ctx; };
const oCC = vm.createContext; vm.createContext = function (ctx, ...a) { if (ctx === undefined) ctx = {}; put(ctx); return oCC.call(this, ctx, ...a); };
const fname = o => (o && typeof o === 'object' ? o.filename : typeof o === 'string' ? o : null) || 'vm';
const oRIC = vm.runInContext; vm.runInContext = function (code, ctx, o) { put(ctx); return oRIC.call(this, transform(code, fname(o)), ctx, o); };
const oRINC = vm.runInNewContext; vm.runInNewContext = function (code, ctx, o) { if (ctx === undefined) ctx = {}; put(ctx); return oRINC.call(this, transform(code, fname(o)), ctx, o); };
const oRITC = vm.runInThisContext; vm.runInThisContext = function (code, o) { return oRITC.call(this, transform(code, fname(o)), o); };
const OS = vm.Script;
class PScript extends OS { constructor(code, o) { super(transform(code, fname(o)), o); }
  runInContext(ctx, o) { put(ctx); return super.runInContext(ctx, o); }
  runInNewContext(ctx, o) { if (ctx === undefined) ctx = {}; put(ctx); return super.runInNewContext(ctx, o); } }
vm.Script = PScript;
const out = path.join(DIR, process.pid + '.json');
const flush = () => { try { fs.writeFileSync(out, JSON.stringify(S)); } catch (e) {} };
setInterval(flush, 2000).unref();
process.on('exit', flush);
flush();
