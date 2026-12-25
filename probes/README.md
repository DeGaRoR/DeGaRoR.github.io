# probes: APSMOOTH jodel level HOME,HOME bisect

ap_smooth_probe.js --build builds/jodel_2026-09-20_corrected.json --order HOME,HOME --damage 0 --max 1200, each tree built with the
re-cut's _ap_smooth_lib.js (692242b3e).
- pt2 2bdec8b22 (ok): phases ... CROSSWIND@194.7 DOWNWIND@218.5 BASE@389.3; level leg 98 s judged, h rms 0.73 m.
- pt3 14cc5d5d1 (FAIL): "2 pivot: a turn of 105 deg that the wheels (9.2 m) cannot steer"; roll 125.5 s; CROSSWIND@224.4
  DOWNWIND@248.3 = BASE@248.3 (the downwind skipped); level 24 s, h rms 91.81 m, 23.87 s never captured.
- bisect_apsmooth_jodel.txt: one line per point. 14cc5d5d1 = c0efb2e30 (LINEUP G772 climb-out from the screen), left out of recut-2.
