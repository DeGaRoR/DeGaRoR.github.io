<!-- DRAFT for A0 Assist's landing. [FILL] = from rev40-b / rev40-m2, not known yet. Nothing here is a gate result unless it names its run. -->
## HOTFIX [FILL] ([FILL date]): JOLENE MAP REV 40, THE USER'S AFB (41) SAVE (WS-336)

Ready: claude/ready/mapreds-rev40-1 [FILL SHA] (World - map reds), merged with master [FILL SHA].

WHAT THE USER GETS
- A new strip, Deer's Bar (w24, 247.5 x 5 m, grass, unlit), with gravel roads to it: eight new roads, r63-r70, 29 km.
- Cabin Lake Meadow (w11) is an altiport: new profile, a stand and a way out, worn grass, a hut, a field shed, a lookout cab, boats.
- The Cabin Lake sea lane moved about 500 m; Hiking Strip (w8) is 390 x 15 m; The Ridge (w12) has a wider band.

HOW IT WAS MERGED
- Item by item on rev 39: the save was made on an older island (record 3874be80b), so what rev 39 removed stays removed.
  New ids that rev 39 already used are renumbered. tools/fixtures/scenery_ship_afb41.json says every difference; GATE SCENERYED row 15 checks it.
- The user's calls (13-15 Dec): w11's width stays 7 m (the save says 2 m); AFB (41)'s Cabin Lake Meadow set replaces rev 39's
  (s79, s80, a70 removed); w24 is named Deer's Bar; the field shed s82 stays where they put it.

CODE
- 25_airfield.js fleetSpots: a parking spot's flatness is now tested at every footprint's corners, as GATE TAXICLEAR 10 measures it
  (w11's bumpy apron had a bump inside the box). One count changes: w11 10 -> 9 spots.

GATE PINS THAT FOLLOW THE USER'S CONTENT (each by name, as measured)
- 33 runways: MAPBAKE, TAXICLEAR 10, CONTRACTS. Parking spots: STORAGE (w4 11, w1 4, w11 9, w24 1).
- MAPBAKE sizes: infra 86 -> 100 KB raw, 23 -> 27.5 KB gzipped; the projection 115 -> 130 KB (the eight roads).
- RWYLIGHTS: road r67 takes 8 of Hiking Strip's 28 lights, r64 7 of Deer's Bar's 22. RWYKIT: Deer's Bar is unlit.
- PAVEMENT 14: w11 is the first strip with its own rutBand 2 / bareSide 0.5.
- CONTACT road side: 13358 points of 1473168 against 8301 allowed (master 7639 of 1191054). +5719: 4923 on the user's seven new roads (r69 2435, r66, r67, r64, r65, r63, r70), ~96 % where the ground is broken beside them. NOT SEEN: every point lies outside the road's edge, on the border that fades from 35 % to nothing over 1.2 m; the border's opacity there is 6 % at the median (the shader's law, without its edge noise). The ground covers a wash that is hardly there; the road itself is never covered. Left red by name, not re-pinned [A0's word pending].
- PREMRASTER, PREMCOOK: red on master by the same rows and at the same level (p99 3.07 against 2.98 mm, 0.95 against 0.99 mm). Only the worst sampled point differs (134.7 against 96.4 mm on w6's bumps, which the raster cannot follow; 47.0 against 43.5 mm).

KNOWN RED, SHIPPED BY NAME, NOT RE-PINNED
- TAXICLEAR 11a, the Cessna 172 at w11: PILOT TURN-AROUND FIX PENDING (Pilot). The user's field shed s82 covers the strip's last 5.9 m,
  full width. The C172 turns with its CG 14.4 m from the end, so its wing goes up to 1.27 m into the shed by the gate's driven bound
  (3.09 m clear as drawn; it needs 3). It does not pass the strip's end. The Cub and the Jodel fit. The shed stays (the user).
  Pilot's rule: turn half-span + the driven widening + 7 m before the nearer of the end and the first solid on the strip.

GATES (cloud rev40-b, [FILL SHA], against master rev40-m2 c1d0e0def, by name)
- [FILL the table. A cut gate is NO VERDICT. If master has moved, re-check every red by name on the landing's master.]

SEEN IN TEST FLIGHTS, NOT GATES (rev40-a on 294c7b867, the Cub, cooked ground)
- w11: rejects its take-off in both winds flown (84 m and 74 m left).
- w24: one wind flies the whole circuit; with wind (3, 1.4) it turns 30 deg off for ground asking 22 %, settles back and ends on its back.

OPEN
- Stills: [FILL]. East Point (nv_strip) overrun END, 15.7 / 51.3 mm since rev 39, has no ALLOW until the user has seen it.
- Re-fly Pacific and Skyline after taxi4.
