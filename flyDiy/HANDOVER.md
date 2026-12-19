## HOTFIX 206: THE FOG, JUDGED "FIXED" BY THE USER (19 Dec 2026, A0 and A0 · Assist; WS-304; on hotfix 205)

- clouds.js, steps of CLOUDS.S.depthSel (?cldsel=0 = none): 1, WS-304, the mist's depth comes from the texel its colour leans on (the dashed outline of a hidden peak); 2, FOG-DISC, last frame's distance is brought to this frame's eye and axis, with its own metre (rpW1: the circle in the middle of the fog, moving or standing still); 3, FOG-UNDER, a second quad ('cloudUnder') with the opposite depth test lays the mist where something nearer stands now (the outlines of swaying trees, the strip of a fast turn). Default 3.
- The history's bounds come from the same surface's texels alone (the white line at the old screen's edge).
- The price: one more full-screen draw whenever mist or cloud is drawn. Its GPU time is not measured yet.
- GATE CLOUDGHOST: two rows follow the new depth read, three rows are new. tools/look1_temporal.js: sel 0 to 3.
