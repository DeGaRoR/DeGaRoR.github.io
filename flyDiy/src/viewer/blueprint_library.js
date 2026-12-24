// blueprint_library.js — THE BLUEPRINT LIBRARY (G573.2, the user: "Start a blueprint
// library, like we have one for 3d planes, add this one and we'll delete it
// before release, but it will help refining the chinook").
//
// The reference plane's 3D models are a declared table (refplane.js
// REF_PRESETS) over baked payloads; this is the same idea for its second
// source. An entry is a SHEET (an image under media/blueprints/, content-hashed
// like everything the media cache serves) and the DESK STATE that lines it up:
// the scale, the cuts, each view's orientation, extent and ground line —
// exactly what BLUEPRINT.state() holds after a person has worked the sheet at
// the desk, so picking an entry is the end of the five steps, not the start.
// Display state only, under the same ONE ROOT rule as blueprint.js.
//
// `release: false` MARKS AN ENTRY THAT MUST NOT SHIP: a sheet whose licence
// nobody has established, kept because it helps a chantier. GATE BLUEPRINT
// lists every such entry on each run. Before a release: delete the row AND its
// image, and the CREDITS.md line.
//
// HOW TO ADD ONE: work the sheet at the desk (or through BLUEPRINT.api), copy
// JSON.stringify(BLUEPRINT.state()) — scale, views, rig.attitude — into a row,
// put the image in media/blueprints/<key>.<first 8 hex of its sha256>.<ext>.
(function () {
'use strict';
var BLUEPRINT_LIBRARY = [
  // (EMPTY since 24 Dec 2026: the Birdman Chinook 2S sheet, the only row, was retired with the 3D-model fitting tools - the
  // user 24 Dec, "... and the Chinook blueprints"; its row and image are in archive/2026-12-24-retired/blueprints/. The
  // library and its picker stay: a sheet with a known licence is one row here.)
];
if (typeof module !== 'undefined' && module.exports) module.exports = { BLUEPRINT_LIBRARY: BLUEPRINT_LIBRARY };
else window.BLUEPRINT_LIBRARY = BLUEPRINT_LIBRARY;
})();
