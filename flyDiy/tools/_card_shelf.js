// _card_shelf.js - THE GARAGE'S FILE DOOR, RUNNING FOR REAL, for the card gates (CARDFUZZ, CARDFUTURE, CARDNAME; CARD
// CONTRACT phase 1, A0 22 Dec). src/viewer/garage.js booted in a vm with every core export as a global (the page has them
// so), a localStorage that behaves like one, a DOM stub, a FileReader, and alert / confirm / prompt that record. The
// import is driven through the very door the player uses: the file input's change event -> readFile -> (cardRead) ->
// loadSpec. No editor behind it (CAGE_UI absent: loadSpec builds the spec alone - the doors, not the layers, are tested).
//
//   const S = require('./_card_shelf.js').shelf({ seed, api, noCard, confirm })
//   S.importText(text, fileName)  -> { alerts }            the import door
//   S.save(name?)                 -> { alerts, confirms }  the ribbon's Save (prompt answers `name`)
//   S.store / S.slot(name) / S.wip() / S.note() (the banner's lines or null) / S.spec() / S.name() (the stand's slot, off the autosave)
//   noCard: true boots the door WITHOUT the card contract (the core's card reader withheld) - the gates' selftests:
//   every check must go red on the door as it was before.
//   coreInVm: true runs the core's own text INSIDE the vm (its functions are then the vm's globals) and sabotage(ctx) may
//   replace one of them - e.g. a buildGen that throws: a generator bug met by a file, the door's trial build tested for real.
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const C = require('./flight_core.js');
let CORE_SCRIPT = null;
const SRC = fs.readFileSync(path.join(__dirname, '..', 'src', 'viewer', 'garage.js'), 'utf8');

function mkEl(tag) {
  const e = { tagName: tag || 'div', style: {}, value: '', disabled: false, textContent: '', innerHTML: '', children: [], files: null, hidden: false,
              attrs: {}, setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return this.attrs[k]; },
              addEventListener(k, f) { (this.on || (this.on = {}))[k] = f; }, removeEventListener() {},
              appendChild(c) { this.children.push(c); return c; }, removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; },
              querySelector: () => mkEl(), querySelectorAll: () => [], classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
              remove() {}, click() { if (this.on && this.on.click) this.on.click({ preventDefault() {}, stopPropagation() {} }); }, focus() {} };
  return e;
}
function mkStore() {
  const m = new Map();
  return { get length() { return m.size; }, key: i => Array.from(m.keys())[i], getItem: k => (m.has(k) ? m.get(k) : null),
           setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); }, _map: m };
}
function shelf(opts) {
  const o = opts || {};
  const els = {}, store = mkStore(), alerts = [], confirms = [], exports = [];
  if (o.seed) for (const [k, v] of o.seed) store.setItem(k, v);
  els.edFleet = mkEl();
  const body = mkEl('body');
  const gbox = { console: { log() {}, warn() {}, error() {}, info() {} }, Math, JSON, Date, Object, Array, String, Number, Boolean, Error, RangeError, Map, Set, isFinite, isNaN, parseFloat, parseInt };
  if (o.coreInVm) {
    vm.createContext(gbox);
    (CORE_SCRIPT || (CORE_SCRIPT = new vm.Script(fs.readFileSync(path.join(__dirname, 'flight_core.js'), 'utf8'), { filename: 'flight_core.js' }))).runInContext(gbox);
    if (o.sabotage) o.sabotage(gbox);
  // (WS-464: the reader's half withheld - the door as it was; the ONE WRITER, phase 2's, every save goes through)
  } else for (const k of Object.keys(C)) if (!(o.noCard && /^card(Parse|LimitsWhy|VersionOf|SpecOf|Clean|Unknown|Read|NeedsNote|NeedsAsk|Note|ImportName)$/.test(k))) gbox[k] = C[k];
  Object.assign(gbox, {
    document: { getElementById: id => (els[id] || (els[id] = mkEl())), createElement: t => mkEl(t), body, documentElement: mkEl() },
    alert: m => { alerts.push(String(m)); },
    confirm: m => { confirms.push(String(m)); return typeof o.confirm === 'function' ? o.confirm(m) : !!o.confirm; },
    prompt: () => (gbox.__name || 'My aeroplane'),
    Blob: function (parts) { this.text = String((parts && parts[0]) || ''); exports.push(this.text); }, File: function (parts, name) { this.text = String((parts && parts[0]) || ''); this.name = name; },
    URL: { createObjectURL: () => '', revokeObjectURL() {} },
    setTimeout: fn => { if (typeof fn === 'function') fn(); return 0; }, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    FileReader: function () { this.readAsText = f => { this.result = f && f.text != null ? f.text : ''; if (this.onload) this.onload(); }; },
  });
  gbox.window = { localStorage: store, requestAnimationFrame: f => f(), addEventListener() {}, removeEventListener() {} };
  if (!o.coreInVm) vm.createContext(gbox);
  vm.runInContext(o.src || SRC, gbox, { filename: 'garage.js' });   // (src: a doctored garage.js - GATE CARDESC's selftest)
  let applied = null;
  gbox.garageInit(Object.assign({ defaults: () => JSON.parse(JSON.stringify(C.GEN_DEFAULT)), apply(s) { applied = s; }, resolved: () => null, isGen: () => true, inGarage: () => true }, o.api || {}));
  const G = gbox.window.GARAGE_SPEC;
  const fileIn = els.gFile || (els.gFile = mkEl('input'));
  return {
    store, G, els,
    importText(text, fileName) {
      const a0 = alerts.length;
      fileIn.files = [{ name: fileName || 'imported.json', text }];
      if (!fileIn.on || !fileIn.on.change) throw new Error('_card_shelf: the import input has no change handler');
      fileIn.on.change();
      return { alerts: alerts.slice(a0) };
    },
    save(name) {
      const a0 = alerts.length, c0 = confirms.length;
      gbox.__name = name || 'My aeroplane';
      const b = els.gSave; if (!b || !b.on || !b.on.click) throw new Error('_card_shelf: no Save button handler');
      b.on.click();
      return { alerts: alerts.slice(a0), confirms: confirms.slice(c0) };
    },
    slot: n => store.getItem('flydiy.build.' + n),
    wip: () => store.getItem('flydiy.wip'),
    noteEl: () => (body.children || []).find(c => c && c.id === 'gImpNote') || null,
    note: () => { const n = (body.children || []).find(c => c && c.id === 'gImpNote'); return n && !n.hidden ? (n.lines || []) : null; },
    slots: () => [...store._map.keys()].filter(k => k.indexOf('flydiy.build.') === 0).map(k => k.slice(13)),
    spec: () => (G && G.get ? G.get() : null),
    name: () => { try { return JSON.parse(store.getItem('flydiy.wip')).name; } catch (e) { return null; } },   // (the autosave carries the stand's slot name)
    applied: () => applied, alerts, confirms, exports,   // (exports: the text of every file the page wrote - WS-464)
  };
}
module.exports = { shelf, mkStore };
