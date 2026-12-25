// TEST PLANES (ARCHETYPES RETIRED, the user 24 Dec 2026: 'only new plane, or pick a plane from the default list'): the
// parametric planes the gates bake with designBake - tools only, never in the page bundle. T1: re-exports CAGE_DESIGN's
// table unchanged (every gate bit-for-bit); T2 moves the literal here.
//
//   const TPL = require('./_test_planes.js');
//   TPL.of(D).TEST_PLANES            the table of THAT design API (D = the CAGE_DESIGN instance the caller holds)
//   TPL.of(D).testPlane(key)         the row of that key, or null
//   TPL.of(D).testInactive(a)        why a row cannot be flown (D.archInactive), or null
//   TPL.of(D).testIcon(a)            a row's own icon (D.archIcon)
//   TPL.TEST_PLANES / testPlane / testInactive / testIcon   the same, bound to require('./_cage_design.js')
//
// WHY of(D): a tool holds ONE design instance and must keep it. Under node most tools require _cage_design.js after a
// panel loader (_bake_joined.js loadPanel, pilot_trace.js loadPanel, arch_fly.js's) has laid the window shim, so the
// module caches with the shim as its host; others run it in a vm context (_handle_check.js, drafting/dt_node.js) or read
// a page's own window (_naclag_check.js) - a different instance from require's. of(D) reads D at CALL time (a getter,
// never a copy), so every caller keeps the very array and functions it read before, a mock design API included
// (GATE DESIGN's breakers mutate their clone's table). This file requires NOTHING at load: requiring it before a panel
// loader cannot change the order _cage_design.js is first loaded in (its host is fixed at that moment).
'use strict';

function of(D) {
  return {
    get TEST_PLANES() { return D.ARCHETYPES; },
    testPlane: key => D.ARCHETYPES.find(a => a.key === key) || null,
    testInactive: a => D.archInactive(a),
    testIcon: a => D.archIcon(a),
  };
}

// the default instance: node's module cache (the very object every `require('./_cage_design.js')` returns - the
// design file publishes itself on the window SHIM, never on global, so global.CAGE_DESIGN is not read), else a page's.
// Resolved at every call, never cached here, so it follows the cache exactly as a plain require would.
const host = () => (typeof require === 'function' ? require('./_cage_design.js')
  : (typeof window !== 'undefined' ? window.CAGE_DESIGN : null));

module.exports = {
  of,
  get TEST_PLANES() { return host().ARCHETYPES; },
  testPlane: key => of(host()).testPlane(key),
  testInactive: a => host().archInactive(a),
  testIcon: a => host().archIcon(a),
};
