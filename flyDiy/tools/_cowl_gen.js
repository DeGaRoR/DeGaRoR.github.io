// COWL & PROPELLER GENERATOR — ported from the standalone tool
// (Downloads/cowl-generator-v19.html, "v3 — one continuous surface, apertures
// cut into it"). The GENERATOR is here; the scene, the panel and the CDN
// three.js stayed behind in the page.
//
// Lifted verbatim — parameters, presets, maths, the trimmed surface, lips,
// chin scoop, aft termination, nose cone and blades — so the shape this
// produces is the shape that was tuned in the browser, not a reimplementation
// of it. Vendored three.js (r128, the pinned one) replaces the CDN copy.
//
// THREE is used only INSIDE the builders, never at load, so this file can be
// required in node for anything that is only arithmetic — which is how
// cowlFitEngine below is checked.
//
// FRAME: firewall at z = 0, cowl running FORWARD in +z to the spinner. That is
// the tool's own convention and it matches the cage's (nose at +z).
'use strict';

const TAU=Math.PI*2, DEG=Math.PI/180, M2IN=39.3701;

/* ============================ PARAMETERS ============================ */
const P={
  // body — straight/tapered barrel, firewall at z = 0
  cowlLen:0.365, aftW:0.425, aftH:0.3, taperW:0.82, taperH:0.78,
  // THE FIREWALL LIP — the aft edge, which is the piece of the cowl you look
  // straight at from the cockpit. Real dimensions: a 4 mm fold, a 3 mm lap
  // over the fuselage skin, 25 mm of inner return.
  // THE LAP IS OFF BY DEFAULT: a cowl that stands proud of the fuselage needs
  // clearance the joint may not have — on the cage's own nose the skin round
  // the firewall reaches FORWARD of the flat cap the cowl is fitted to and
  // overhangs it by a couple of millimetres, and a 3 mm lap into that is two
  // surfaces fighting. Turn it up on a cowl stood off the face.
  fwLipOn:1, fwLipR:0.004, fwLipRise:0, fwLipIn:0.025,
  // section control points: width, plus independent top and bottom apex + squareness
  sqAftTop:0.82, sqAftBot:0.82, sqFrontTop:0.54, sqFrontBot:0.48,
  // CABIN-CRAFT (2026-11-02, the user: "the 'back cowl' is constrained to a square section. The profile of the cabin
  // here is not really square, it tightens at the top"): THE FIREWALL SECTION'S WIDTH BY LEVEL. `aftW` is the width at
  // the widest line (the waist); `wAftTop` / `wAftBot` are the width at the top line and at the bottom line, as a
  // fraction of it - the sides run straight from the waist to each line, so a cabin narrower at the roof than at the
  // sill is drawable. Carried to the barrel end, where the section is the barrel's own again (1). 1 / 1 is the
  // rounded rectangle every cowl had: the factor is exactly 1 there, so every point is the bit it was.
  wAftTop:1, wAftBot:1,
  // FASTENERS, PARTING LINE, OIL DOOR (G94). 110 mm is the camloc pitch a
  // light aeroplane is actually built to; 16 mm is the head across the flats.
  fastOn:1, fastPitch:0.11, fastD:0.016,
  partOn:1, partY:0.0, partW:0.0022,
  // PROPER-COWLS: 1 = the split held LEVEL at the firewall's height, its groove a constant width (partW in metres).
  // THE DEFAULT, saved builds included (the user, 8 Nov: "yes" to every cowl's split level); 0 = the section's parameter
  partLevel:1,
  // ...and 1 = the groove +-partW METRES on a parameter split too (partLevel 0); 0 = +-partW of the parameter, as every
  // saved build drew it before PROPER-COWLS (absent at 0 in the garage: a saved draw never moves)
  partArc:1,
  oilOn:1, oilZ:0.42, oilW:0.13, oilL:0.16, oilSq:1,
  deckH:1, deckSweep:0, waist:0, waistF:null, waistSweep:0, keelH:0.95, keelSweep:0.55,
  // lid
  lidRise:0.06, faceRise:0.018, faceRing:0, lidLen:0.125, lidMode:1, lidR:0.17, lidGap:0.009,
  lidRound:0.53, lidSqTop:0.62, lidSqBot:0.6, lidShoulder:0.45,
  // apertures cut into the surface
  detail:1.0,
  seamOn:1, seamType:1, seamPos:0.745, seamWidth:0.005, seamDepth:0.0022,
  apMode:3, apW:0.112, apH:0.106, apSq:0.47, apOffX:0, apOffY:0, apLift:0,
  pairX:0.2, pairY:0.012, pairW:0.08, pairH:0.048, pairSq:0.625,
  // lip
  lipMode:0, lipThick:0.009, lipProtrude:0.5, lipInset:0.028, lipDepth:0.055,
  lipRound:0.55, ductLen:0.12, ductFlare:0,
  // nose cone + shaft, stationed relative to the lid end
  noseOff:-0.04, spinR:0.101, spinLen:0.25, spinRound:0.6,
  shaftR:0.045, shaftLen:0.3, bladeStation:0.42,
  // lobes / cut
  lobeN:2, lobeAmp:0.022, lobeAz:0, lobeSig:34.0, lobeT:0.45, lobeTSig:0.3,
  cutSpan:0, cutAz:270.0,
  // PROPER-COWLS (2026-11-08): the cooling air's and the exhaust's way out at the bottom of the aft edge (the user:
  // "very often there is a cut in the cowl at the bottom aft part, so that the exhaust can go through ... they make
  // the cowl a bit bigger at the bottom, so that there is a gap there"). All off (0) by default: every cowl drawn
  // before them is drawn to the bit.
  exitGap:0, exitSpan:140, exitLen:0.45, exitHold:0, keelShoulder:null, keelRound:null, keelLevel:0, deckLevel:0, deckFall:0, deckShoulder:null, deckRound:null, scoopFollow:0, scoopDepth:null, scoopHold:0, scoopWFit:0, scoopTaperH:1, scoopTaperW:1, exRampH:0.04, exCut:0, exCutSpan:50, exCutLen:0.12, exCutAz:270,
  // PROPER-COWLS: the side gills (the Carbon Cub's): off by default
  // PROPER-COWLS: a radial's helmets as the engine draws them - how many (0 = lobeN) and every other one's station (a
  // two-row radial's rear row; null = lobeT)
  lobeCount:0, lobeT2:null,
  // PROPER-COWLS: streamlined helmets (lobeStream 1): full over the head, a short rise from lobeNose, a long taper to
  // lobeTail
  lobeStream:0, lobeNose:0.94, lobeTail:0.04,
  // PROPER-COWLS: the nose ring's own half-width / reach up / reach down (null = lidRadius)
  lidRW:null, lidRTop:null, lidRBot:null,
  // PROPER-COWLS: the head cylinders, merged into the skin (cylOn 0 = none)
  cylOn:0, cylAz:0, cylOff:0.3, cylR:0.12, cylZ0:0.1, cylZ1:0.4, cylNose:0.1, cylTail:0.15, cylRin:0, cylOffIn:null, cylBlend:0.025, cylOgive:0, cylProfile:0, cylFront:0.7, cylInlet:0, cylVert:1, cylSq:0.5, cylLipT:null, cylDuctLen:null, cylDuctEnd:null, cylDuctBack:null,
  // WS-522: the cut-outs (holeN 0 = none; the drawn windows' outline, no frame and no glass - THE CUT-OUTS, below)
  holeN:0, holeShape:0, holeProj:0, holeZ:0.25, holePitch:0.15, holeY:0, holeW:0.14, holeH:0.10, holeR:0.02, holeTopK:1, holeSkew:0,
  gillOn:0, gillN:6, gillZ:0.35, gillY:0.5, gillL:0.22, gillH:0.12, gillSlant:25, gillLip:0.012, gillT:0.004, gillUp:null,   // (CAR-1: null = centred; gillUp, the car's height, wins over gillY when set)
  grilleOn:0, grilleN:9, grilleBar:0.012, grilleSet:0.03, grilleHBar:1, capOn:0, capR:0.032, capBack:0.07, grilleNum:0, grilleNumH:0.5, grilleRows:0, lampOn:0, lampR:0.085, lampGap:0.06, lampY:0.05, lampBack:0.10, lampIn:0, blinkOn:0, blinkY:0,   // CAR-1: the grille, the radiator cap (off)
  // chin scoop
  // ENGINE-COOLING: scoopRev 1 turns the mouth round (faces -z: the flight, on a pusher)
  // ENGINE-COOLING (12 Nov, the user: "let's have at least a top scoop"): scoopTop 1 puts it on the cowl's TOP
  scoopOn:1, scoopRev:0, scoopTop:0, scoopAft:0,
  // WS-518 (the scoop list, the user 22 Dec: "several chin scoops ... on both sides, mirrored"): scoop 2, a mirrored pair
  // of today's scoop turned round the cowl's axis - scoop2Az degrees from the bottom (90 the flanks), scoop2K its size
  // (x the width and height), scoop2Rev its facing (null: as scoop 1's). Absent / scoop2On 0: no pair, bit for bit
  // (the user 22 Dec: "move them on the side"): scoop2Z the pair's station (null: scoop 1's scoopZ), scoop2Depth the
  // share of its height sunk into the skin (1/6: the two-thirds-out rule scoop 1 rides by), scoop2L its length (x scoop 1's); scoop2Rev 0 as scoop 1's
  // facing, 1 the propeller, 2 the firewall
  scoop2On:0, scoop2Az:90, scoop2K:1, scoop2Rev:0, scoop2Z:null, scoop2Depth:1/6, scoop2L:1, scoop2Y:null, scoop2Len:null, scoop2W:null, scoop2H:null, scoop2Hold:null, scoop2TaperH:null, scoop2TaperW:null, scoop2Sq:null, scoop2Ap:null, scoop2Follow:null, scoop2Rake:null, scoop2LipH:null, scoop2LipDepth:null, scoop2Duct:null, scoopZ:0, scoopW:0.065, scoopH:0.055, scoopLen:0.22, scoopDrop:0.7,
  scoopAp:0.68, scoopSq:0.5, scoopRake:0.18,
  scoopLipH:0.011, scoopLipDepth:0.032, scoopDuct:0.125,
  // aft — the fuselage is a given; the cowl inherits its section by default
  // PROPER-COWLS: 1 = a free pod (fitNose 0, tail cone) sizes the engine's mount to itself and draws no plate (_cage_cowl
  // podPlate); absent at 0 in the garage, so a saved pod keeps the plate it was drawn with
  podFit:1,
  aftMode:0, stubLen:0.5, tailLen:1.5, tailDrop:0.02, pylon:1,
  // PETREL-LS (the user, 10 Nov: "keep [the nacelle] very linear ... so it does not taper on side view ... don't change
  // the taper seen from the top"): the share of the cone's HEIGHT held along it - 0 a cone (every build before), 1 level
  // in side view (the width alone closes, a vertical edge at the tip)
  tailHold:0,
  // G3914: THE NACELLE'S AIR INLET (the user, 4 Nov: "a nacelle on a pusher should be allowed an air inlet ... a set
  // of controls for the inlet"): an opening in the tail cone's tip - on a pusher the cone is the nacelle's NOSE, into
  // the air - its width / height as fractions of the nacelle's section, the lip's roll, the duct's depth, its centre
  // up / down. Off by default (every cowl as it was)
  inletOn:0, inletW:0.42, inletH:0.42, inletLip:0.014, inletDuct:0.22, inletY:0,
  // PETREL-LS (the user, 10 Nov: "a proper lip ... a band around it of equivalent distance relative to the border"): the
  // band's width, m - 0 = the opening a fraction of the section (inletW / inletH, every build before)
  inletBand:0,
  inheritStub:1, stubSqTop:0.81, stubSqBot:0.79, stubDeckH:0.99, stubWaist:0.34, stubKeelH:0.98,
  // propeller
  bladeN:2, propD:1.91, rootChord:0.165, tipChord:0.05, chordBulge:0.18,
  thickRoot:0.2, thickTip:0.09, camb:0.04, sweep:0, cuff:0.22, tipRound:0.1,
  shankR:0.045, material:0, rpm:2400.0, tas:205.0, power:160.0, slip:12.0
};

// APPEND ONLY: the index is `material` in every preset above and cw_material
// in every saved build, and AERO_PROP_FIN maps finishes onto it by the same
// index (GATE SKINMAT holds the two lists to one length).
const MATERIALS=[
  // `tileK`/`detRot` (G125.1, wooden rows): a blade is carved from a stack of
  // boards, so its grain runs at BLADE pitch (tileK shrinks the sheet's tile)
  // and SPANWISE (detRot turns the triplanar detail a quarter). Verified on
  // pixels: without them the walnut blade read as one pale plank.
  {name:"Birch laminate",rho:700,col:0xc79a63,met:0.0,rgh:0.62,detRot:1},
  {name:"Beech laminate",rho:730,col:0xb08050,met:0.0,rgh:0.58,detRot:1},
  {name:"Aluminium 2025-T6",rho:2790,col:0xc9cdd2,met:0.92,rgh:0.24},
  {name:"Carbon / epoxy",rho:1550,col:0x2b2e33,met:0.15,rgh:0.38},
  {name:"Glass / epoxy",rho:1900,col:0xd9d5cc,met:0.05,rgh:0.42},
  {name:"Wood core + CFRP shell",rho:950,col:0x8a7a63,met:0.05,rgh:0.48,detRot:1},
  // G125: the scanned woods. Densities are Wood Handbook class values (hard
  // maple ~705, black walnut ~640 kg/m3), the same shelf GEN_MATERIALS cites.
  // Walnut's col is VARNISHED walnut, deliberately darker than the sheet's
  // own tan mean — the tint is what says "oiled blade" against "raw veneer".
  {name:"Maple laminate",rho:705,col:0xd9c8a8,met:0.0,rgh:0.52,tileK:0.5,detRot:1},
  {name:"Walnut laminate",rho:640,col:0x6b482c,met:0.0,rgh:0.45,tileK:0.4,detRot:1}
];

/* ============================ PRESETS ============================ */
const PRESETS={
  "Working default":{note:"Current tuned baseline: short square-shouldered cowl, raised waist, central aperture plus a pair, plain cut lips, wooden prop.",
  p:{cowlLen:0.365,aftW:0.425,aftH:0.3,taperW:0.82,taperH:0.78,sqAftTop:0.82,sqAftBot:0.82,sqFrontTop:0.54,sqFrontBot:0.48,deckH:1,deckSweep:0,waist:0,waistSweep:0,keelH:0.95,keelSweep:0.55,lidRise:0.06,faceRise:0.018,lidLen:0.125,lidMode:1,lidR:0.17,lidGap:0.009,lidRound:0.53,lidSqTop:0.62,lidSqBot:0.6,lidShoulder:0.45,apMode:3,apW:0.112,apH:0.106,apSq:0.47,apOffX:0,apOffY:0,pairX:0.2,pairY:0.012,pairW:0.08,pairH:0.048,pairSq:0.625,lipMode:0,lipThick:0.009,lipProtrude:0.5,lipInset:0.028,lipDepth:0.055,lipRound:0.55,ductLen:0.12,ductFlare:0,noseOff:-0.04,spinR:0.101,spinLen:0.25,spinRound:0.6,shaftR:0.045,shaftLen:0.3,bladeStation:0.42,lobeN:2,lobeAmp:0.022,lobeAz:0,lobeSig:34.0,lobeT:0.45,lobeTSig:0.3,cutSpan:0,cutAz:270.0,scoopOn:1,scoopW:0.065,scoopH:0.055,scoopLen:0.22,scoopDrop:0.7,scoopAp:0.68,scoopSq:0.5,scoopRake:0.18,scoopLipH:0.011,scoopLipDepth:0.032,scoopDuct:0.125,aftMode:0,stubLen:0.5,tailLen:1.5,tailDrop:0.02,pylon:1,inheritStub:1,stubSqTop:0.81,stubSqBot:0.79,stubDeckH:0.99,stubWaist:0.34,stubKeelH:0.98,bladeN:2,propD:1.91,rootChord:0.165,tipChord:0.05,chordBulge:0.18,thickRoot:0.2,thickTip:0.09,camb:0.04,sweep:0,cuff:0.22,tipRound:0.1,shankR:0.045,material:0,rpm:2400.0,tas:205.0,power:160.0,slip:12.0,seamOn:1,seamType:1,seamPos:0.745,seamWidth:0.005,seamDepth:0.0022}},

"Piper PA-18 Super Cub":{note:"O-320. Square-ish barrel with big cylinder cheeks, short blunt lid, round aperture around an exposed hub.",
  p:{detail:1,seamOn:0,seamType:1,seamPos:0.745,seamWidth:0.005,seamDepth:0.0022,inheritStub:1,stubSqTop:0.8,stubSqBot:0.8,stubDeckH:1,stubKeelH:1.0,stubWaist:0,deckH:1,deckSweep:0,waist:0,waistSweep:0,cowlLen:0.48,aftW:0.345,aftH:0.325,taperW:0.9,taperH:0.88,sqAftTop:0.8,sqAftBot:0.8,sqFrontTop:0.76,sqFrontBot:0.76,faceRise:0.01,keelSweep:0.34,lidRise:0.02,keelH:1.0,
     lidShoulder:0.5,lidLen:0.21,lidMode:1,lidGap:0.010,lidRound:0.55,lidSqTop:0.625,lidSqBot:0.625,
     apMode:1,apW:0.135,apH:0.128,apSq:0.575,apOffX:0,apOffY:0,
     lipMode:1,lipThick:0.012,lipProtrude:0.4,lipInset:0.016,lipDepth:0.030,lipRound:0.5,ductLen:0.09,
     noseOff:-0.02,spinR:0.105,spinLen:0.15,spinRound:0.30,shaftR:0.040,shaftLen:0.24,
     lobeN:2,lobeAmp:0.055,lobeAz:0,lobeSig:30,lobeT:0.40,lobeTSig:0.30,cutSpan:0,
     scoopLipH:0.009,scoopOn:1,scoopW:0.11,scoopH:0.065,scoopLen:0.26,scoopDrop:0.60,scoopAp:0.66,scoopSq:0.775,scoopRake:0.30,
     aftMode:0,shankR:0.038,bladeN:2,propD:1.93,rootChord:0.155,tipChord:0.095,material:2,rpm:2350,tas:160,power:150}},

 "Cessna 172":{note:"Wide flat barrel, top deck raked down, blunt lid faired onto the spinner, twin openings either side of it.",
  p:{detail:1,inheritStub:1,stubSqTop:0.82,stubSqBot:0.82,stubDeckH:1,stubKeelH:0.95,stubWaist:0,deckH:1,deckSweep:0,waist:0,waistSweep:0,cowlLen:0.6,aftW:0.425,aftH:0.300,taperW:0.9,taperH:0.92,sqAftTop:0.82,sqAftBot:0.82,sqFrontTop:0.75,sqFrontBot:0.75,faceRise:0.018,keelSweep:0.45,lidRise:-0.03,keelH:0.95,
     lidShoulder:0.45,lidLen:0.34,lidMode:1,lidGap:0.012,lidRound:0.72,lidSqTop:0.6,lidSqBot:0.6,
     detail:1.0,
  seamOn:1, seamType:1, seamPos:0.745, seamWidth:0.005, seamDepth:0.0022,
  apMode:2,pairX:0.228,pairY:0.012,pairW:0.072,pairH:0.062,pairSq:0.625,
     lipMode:1,lipThick:0.016,lipProtrude:0.5,lipInset:0.028,lipDepth:0.055,lipRound:0.55,ductLen:0.12,
     noseOff:-0.04,spinR:0.135,spinLen:0.25,spinRound:0.60,shaftR:0.045,shaftLen:0.30,
     lobeN:2,lobeAmp:0.022,lobeAz:0,lobeSig:34,lobeT:0.45,lobeTSig:0.30,cutSpan:0,
     scoopLipH:0.01,scoopOn:1,scoopW:0.13,scoopH:0.055,scoopLen:0.22,scoopDrop:0.72,scoopAp:0.60,scoopSq:0.675,scoopRake:0.25,
     aftMode:0,shankR:0.045,bladeN:2,propD:1.90,rootChord:0.165,tipChord:0.105,material:2,rpm:2400,tas:205,power:160}},

 "Jodel D.1050 Ambassadeur":{note:"Rounder small cowl, annular gap around a slim spinner, prominent belly scoop, wooden prop.",
  p:{detail:1,seamOn:0,seamType:1,seamPos:0.745,seamWidth:0.005,seamDepth:0.0022,inheritStub:1,stubSqTop:0.67,stubSqBot:0.67,stubDeckH:1,stubKeelH:0.99,stubWaist:0,deckH:1,deckSweep:0,waist:0,waistSweep:0,cowlLen:0.48,aftW:0.335,aftH:0.315,taperW:0.88,taperH:0.88,sqAftTop:0.67,sqAftBot:0.67,sqFrontTop:0.61,sqFrontBot:0.61,faceRise:0.008,keelSweep:0.4,lidRise:0.015,keelH:0.99,
     lidShoulder:0.5,lidLen:0.25,lidMode:1,lidGap:0.012,lidRound:0.6,lidSqTop:0.525,lidSqBot:0.525,
     apMode:1,apW:0.145,apH:0.145,apSq:0.5,apOffX:0,apOffY:0.005,
     lipMode:1,lipThick:0.013,lipProtrude:0.55,lipInset:0.018,lipDepth:0.040,lipRound:0.6,ductLen:0.10,
     noseOff:-0.03,spinR:0.100,spinLen:0.20,spinRound:0.50,shaftR:0.036,shaftLen:0.24,
     lobeN:2,lobeAmp:0.038,lobeAz:0,lobeSig:32,lobeT:0.42,lobeTSig:0.30,cutSpan:0,
     scoopLipH:0.01,scoopOn:1,scoopW:0.115,scoopH:0.085,scoopLen:0.30,scoopDrop:0.66,scoopAp:0.68,scoopSq:0.65,scoopRake:0.35,
     aftMode:0,shankR:0.034,bladeN:2,propD:1.75,rootChord:0.150,tipChord:0.105,material:0,rpm:2600,tas:175,power:100}},

 "Faired inline (Spitfire type)":{note:"No aperture: the lid runs continuously onto a long ogival spinner. Cooling lives in the wing radiators.",
  p:{detail:1,seamOn:0,seamType:1,seamPos:0.745,seamWidth:0.005,seamDepth:0.0022,inheritStub:1,stubSqTop:0.55,stubSqBot:0.55,stubDeckH:1,stubKeelH:1.0,stubWaist:0,deckH:1,deckSweep:0,waist:0,waistSweep:0,cowlLen:1.02,aftW:0.46,aftH:0.42,taperW:0.82,taperH:0.84,sqAftTop:0.55,sqAftBot:0.55,sqFrontTop:0.525,sqFrontBot:0.525,faceRise:0.01,keelSweep:0.3,lidRise:0.015,keelH:1.0,
     lidShoulder:0.62,lidLen:0.55,lidMode:1,lidGap:0.004,lidRound:0.3,lidSqTop:0.5,lidSqBot:0.5,
     apMode:0,lipMode:1,
     noseOff:0.0,spinR:0.22,spinLen:0.60,spinRound:0.32,shaftR:0.07,shaftLen:0.35,
     lobeN:2,lobeAmp:0.045,lobeAz:52,lobeSig:26,lobeT:0.55,lobeTSig:0.26,cutSpan:0,
     scoopLipH:0.014,scoopOn:1,scoopW:0.13,scoopH:0.09,scoopLen:0.5,scoopDrop:0.80,scoopAp:0.75,scoopSq:0.7,scoopRake:0.4,
     aftMode:0,shankR:0.078,bladeN:3,propD:3.27,rootChord:0.26,tipChord:0.16,material:5,rpm:1450,tas:480,power:1030}},

 "NACA cowl, radial":{note:"Full-chord ring over an air-cooled radial: circular section, very blunt lid, deep rolled lip, large annular inlet.",
  p:{detail:1,seamOn:0,seamType:1,seamPos:0.745,seamWidth:0.005,seamDepth:0.0022,inheritStub:1,stubSqTop:0.5,stubSqBot:0.5,stubDeckH:1,stubKeelH:1.0,stubWaist:0,deckH:1,deckSweep:0,waist:0,waistSweep:0,cowlLen:0.72,aftW:0.70,aftH:0.70,taperW:0.99,taperH:0.99,sqAftTop:0.5,sqAftBot:0.5,sqFrontTop:0.5,sqFrontBot:0.5,faceRise:0.0,keelSweep:0.0,lidRise:0.0,keelH:1.0,
     lidShoulder:0.3,lidLen:0.22,lidMode:0,lidR:0.16,lidRound:0.85,lidSqTop:0.5,lidSqBot:0.5,
     apMode:1,apW:0.40,apH:0.40,apSq:0.5,apOffX:0,apOffY:0,
     lipMode:1,lipThick:0.030,lipProtrude:0.7,lipInset:0.06,lipDepth:0.17,lipRound:0.75,ductLen:0.26,
     noseOff:-0.06,spinR:0.16,spinLen:0.30,spinRound:0.55,shaftR:0.06,shaftLen:0.35,
     lobeN:0,cutSpan:0,scoopOn:0,aftMode:0,
     shankR:0.056,bladeN:3,propD:2.90,rootChord:0.24,tipChord:0.15,material:2,rpm:2000,tas:290,power:600}},

 "Townend ring":{note:"Narrow-chord ring only — cylinders stay in the airflow ahead of and behind it.",
  p:{detail:1,seamOn:0,seamType:1,seamPos:0.745,seamWidth:0.005,seamDepth:0.0022,inheritStub:1,stubSqTop:0.5,stubSqBot:0.5,stubDeckH:1,stubKeelH:1.0,stubWaist:0,deckH:1,deckSweep:0,waist:0,waistSweep:0,cowlLen:0.23,aftW:0.72,aftH:0.72,taperW:1.0,taperH:1.0,sqAftTop:0.5,sqAftBot:0.5,sqFrontTop:0.5,sqFrontBot:0.5,faceRise:0.0,keelSweep:0.0,lidRise:0.0,keelH:1.0,
     lidShoulder:0.22,lidLen:0.1,lidMode:0,lidR:0.30,lidRound:0.85,lidSqTop:0.5,lidSqBot:0.5,
     apMode:1,apW:0.60,apH:0.60,apSq:0.5,
     lipMode:1,lipThick:0.022,lipProtrude:0.9,lipInset:0.03,lipDepth:0.07,lipRound:0.8,ductLen:0.07,
     noseOff:0.06,spinR:0.14,spinLen:0.24,spinRound:0.5,shaftR:0.05,shaftLen:0.3,
     lobeN:0,cutSpan:0,scoopOn:0,aftMode:0,stubLen:0.5,
     shankR:0.048,bladeN:2,propD:2.75,rootChord:0.22,tipChord:0.14,material:0,rpm:1700,tas:220,power:420}},

 "Rotary horseshoe (Camel type)":{note:"Rotary engine: bowl with the lower sector cut away so castor oil and hot air dump overboard.",
  p:{detail:1,seamOn:0,seamType:1,seamPos:0.745,seamWidth:0.005,seamDepth:0.0022,inheritStub:1,stubSqTop:0.5,stubSqBot:0.5,stubDeckH:1,stubKeelH:1.0,stubWaist:0,deckH:1,deckSweep:0,waist:0,waistSweep:0,cowlLen:0.35,aftW:0.50,aftH:0.50,taperW:0.99,taperH:0.99,sqAftTop:0.5,sqAftBot:0.5,sqFrontTop:0.5,sqFrontBot:0.5,faceRise:0.0,keelSweep:0.0,lidRise:0.0,keelH:1.0,
     lidShoulder:0.3,lidLen:0.15,lidMode:0,lidR:0.14,lidRound:0.8,lidSqTop:0.5,lidSqBot:0.5,
     apMode:1,apW:0.20,apH:0.20,apSq:0.5,
     lipMode:0,lipThick:0.014,ductLen:0.05,
     noseOff:0.02,spinR:0.08,spinLen:0.10,spinRound:0.9,shaftR:0.05,shaftLen:0.28,
     lobeN:0,cutSpan:130,cutAz:270,scoopOn:0,aftMode:0,
     shankR:0.04,bladeN:2,propD:2.60,rootChord:0.20,tipChord:0.13,material:1,rpm:1250,tas:170,power:130}},

 "Wing nacelle (twin)":{note:"Same grammar, different aft end: closes on its own tail cone above the wing instead of blending into a fuselage.",
  p:{detail:1,seamOn:0,seamType:1,seamPos:0.745,seamWidth:0.005,seamDepth:0.0022,inheritStub:1,stubSqTop:0.53,stubSqBot:0.53,stubDeckH:1,stubKeelH:1.0,stubWaist:0,deckH:1,deckSweep:0,waist:0,waistSweep:0,cowlLen:0.8,aftW:0.58,aftH:0.60,taperW:0.96,taperH:0.96,sqAftTop:0.53,sqAftBot:0.53,sqFrontTop:0.52,sqFrontBot:0.52,faceRise:0.0,keelSweep:0.0,lidRise:0.0,keelH:1.0,
     lidShoulder:0.4,lidLen:0.26,lidMode:0,lidR:0.17,lidRound:0.8,lidSqTop:0.5,lidSqBot:0.5,
     apMode:1,apW:0.34,apH:0.34,apSq:0.5,
     lipMode:1,lipThick:0.026,lipProtrude:0.7,lipInset:0.05,lipDepth:0.14,lipRound:0.7,ductLen:0.20,
     noseOff:-0.04,spinR:0.17,spinLen:0.34,spinRound:0.50,shaftR:0.055,shaftLen:0.30,
     lobeN:0,cutSpan:0,scoopOn:0,aftMode:1,tailLen:1.5,tailDrop:0.02,pylon:1,
     shankR:0.058,bladeN:3,propD:2.60,rootChord:0.22,tipChord:0.14,material:2,rpm:2200,tas:280,power:450}},

 "Sharp-edge apertures, no lip":{note:"Plain cut openings with wall thickness only — no rolled lip, no fairing onto the cone. Fibreglass homebuilt style.",
  p:{detail:1,seamOn:0,seamType:1,seamPos:0.745,seamWidth:0.005,seamDepth:0.0022,inheritStub:1,stubSqTop:0.725,stubSqBot:0.725,stubDeckH:1,stubKeelH:0.975,stubWaist:0,deckH:1,deckSweep:0,waist:0,waistSweep:0,cowlLen:0.56,aftW:0.38,aftH:0.30,taperW:0.9,taperH:0.92,sqAftTop:0.725,sqAftBot:0.725,sqFrontTop:0.65,sqFrontBot:0.65,faceRise:0.006,keelSweep:0.3,lidRise:0.0,keelH:0.975,
     lidShoulder:0.45,lidLen:0.24,lidMode:1,lidGap:0.014,lidRound:0.65,lidSqTop:0.675,lidSqBot:0.675,
     apMode:3,apW:0.15,apH:0.105,apSq:0.775,apOffX:0,apOffY:-0.02,
     pairX:0.21,pairY:0.0,pairW:0.052,pairH:0.042,pairSq:0.8,
     lipMode:0,lipThick:0.012,ductLen:0.10,
     noseOff:-0.03,spinR:0.115,spinLen:0.22,spinRound:0.55,shaftR:0.042,shaftLen:0.26,
     lobeN:0,cutSpan:0,scoopOn:0,aftMode:0,
     shankR:0.038,bladeN:2,propD:1.78,rootChord:0.15,tipChord:0.10,material:3,rpm:2700,tas:230,power:100}},

 "No cowl — faired nose":{note:"Long lid closing onto the cone with nothing cut into it: the degenerate case of the same surface.",
  p:{detail:1,seamOn:0,seamType:1,seamPos:0.745,seamWidth:0.005,seamDepth:0.0022,inheritStub:1,stubSqTop:0.525,stubSqBot:0.525,stubDeckH:1,stubKeelH:1.0,stubWaist:0,deckH:1,deckSweep:0,waist:0,waistSweep:0,cowlLen:0.66,aftW:0.40,aftH:0.38,taperW:0.86,taperH:0.86,sqAftTop:0.525,sqAftBot:0.525,sqFrontTop:0.5,sqFrontBot:0.5,faceRise:0.0,keelSweep:0.0,lidRise:0.0,keelH:1.0,
     lidShoulder:0.55,lidLen:0.46,lidMode:1,lidGap:0.003,lidRound:0.4,lidSqTop:0.5,lidSqBot:0.5,
     apMode:0,noseOff:0.0,spinR:0.19,spinLen:0.42,spinRound:0.45,shaftR:0.06,shaftLen:0.3,
     lobeN:0,cutSpan:0,scoopOn:0,aftMode:0,
     shankR:0.062,bladeN:3,propD:2.10,rootChord:0.18,tipChord:0.11,material:3,rpm:2200,tas:250,power:260}}
};

/* ============================ MATH ============================ */
const lerp=(a,b,t)=>a+(b-a)*t;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const smooth=t=>t*t*(3-2*t);
/* 0 = straight faces (n=1, a true polygon edge), 0.5 = ellipse (n=2),
   1 = flat face with tight corners (n=10). Below 0.5 was unreachable before,
   which is why no setting could ever produce a facet. */
const sqExp=s=>{s=clamp(s,0,1); return s<0.5 ? lerp(1,2,s/0.5) : 2*Math.pow(5,(s-0.5)/0.5);};
function superPt(th,a,b,n){
  const c=Math.cos(th),s=Math.sin(th),e=2/n;
  return [Math.sign(c)*Math.pow(Math.abs(c),e)*a, Math.sign(s)*Math.pow(Math.abs(s),e)*b];
}
function angDiff(a,b){let d=(a-b)%TAU; if(d>Math.PI)d-=TAU; if(d<-Math.PI)d+=TAU; return d;}

/* ============================ SURFACE DEFINITION ============================ */
const SEG=112;
const zEnd=()=>P.cowlLen+P.lidLen;
function lidRadius(){ return P.lidMode===1 ? P.spinR+P.lidGap : P.lidR; }
/* THE NOSE RING'S OWN SHAPE (PROPER-COWLS, the user, 8 Nov, the Tiger Moth: "you put the prop straight on the engine
   block ... there's almost no cowl shape that can encompass it without striking through the engine block ... flatten
   the face ... drop more abruptly and with less rounding"). The ring was a circle of lidRadius about the cone; an
   inverted in-line hangs half a metre of block under its shaft, right up to the flange, and only a FLAT FACE as tall as
   the block can close in front of it. lidRW / lidRTop / lidRBot: the ring's half-width, and its reach above and below
   its centre (the propeller's axis), metres; absent = lidRadius, to the bit. The closing disc follows the ring. */
const lidShaped=()=>P.lidRW!=null||P.lidRTop!=null||P.lidRBot!=null;
const lidRW=()=>P.lidRW!=null?Math.max(0.004,+P.lidRW):lidRadius();
const lidRT=()=>P.lidRTop!=null?Math.max(0.004,+P.lidRTop):lidRadius();
const lidRB=()=>P.lidRBot!=null?Math.max(0.004,+P.lidRBot):lidRadius();
/* THE FIREWALL EDGE IS NOT AT z = 0 WHEN IT IS A LIP. The aft plane of the
   cowl is still z = 0 — that is the firewall, and the cowl must not grow into
   the fuselage — so the LIP occupies the last few millimetres of it and the
   barrel's skin starts where the lip's lap begins. `aftStart` is that station,
   and every consumer that used to walk the barrel from zero reads it: the mesh
   stations, the parting line, the aft row of camlocs. */
// ONE PLACE DECIDES THE LIP'S DIMENSIONS, because `aftStart` and the profile
// have to agree exactly or the band leaves a crack at the skin's aft row.
// NO LAP, NO RAMP: at rise 0 the flare is a zero-height strip coincident with
// the skin, so it is not built at all and the fold's tangent station IS the
// skin's aft row.
// AND THE LIP MAY NOT EAT THE BARREL: on a 50 mm cowl a 14 mm fold with a
// 16 mm lap is 62 mm of edge on a 50 mm panel, which leaves the surface with
// no stations at all. Quarter of the cowl is the cap, and the fold, the lap
// and the return scale together into it so the shape stays a fold.
function fwGeom(){
  const cl=Math.max(P.cowlLen,1e-3);
  let r=Math.max(0.0015,P.fwLipR), p=Math.max(0,P.fwLipRise);
  let sr=p>0?Math.max(0.005,p*3):0;
  const cap=cl*0.25;
  if(r+sr>cap){ const k=cap/(r+sr); r*=k; p*=k; sr*=k; }
  return {r, p, sr, L:Math.min(Math.max(0.004,P.fwLipIn), cl*0.5)};
}
function aftStart(){ if(!P.fwLipOn) return 0; const g=fwGeom(); return g.r+g.sr; }
/* No spine curvature. The barrel is a straight ruled surface from the firewall
   loop to the lid loop; the lid axis then runs straight to the face, which can
   be lifted independently of the barrel-end offset. */
/* PROPER-COWLS (2026-11-07): `faceRing` 1 - THE FACE'S LIFT MOVES THE RING, NOT THE LIP. The straight cowl keeps its
   barrel on the firewall's centre and puts the spinner where the thrust line is: the lift then follows how far the
   bowl has closed toward the ring (0 at the barrel end, 1 at the ring), so the lip's top and bottom lines stay on the
   barrel's instead of the whole lip rising with the axis. 0 (the default, and every build that never set it) is the
   linear lift it always was, to the bit. */
function spineY(z){
  if(z<=0) return 0;
  if(z<=P.cowlLen) return P.lidRise*clamp(z/Math.max(P.cowlLen,1e-4),0,1);
  if(P.faceRing&&P.faceRise){
    if(!LID) prepareLid();
    const a1=P.aftW*P.taperW, lr=lidRW(), d=Math.max(a1-lr,1e-4);
    return P.lidRise + P.faceRise*clamp((a1-LID.A.at(Math.min(z,zEnd())))/d,0,1);
  }
  return P.lidRise + P.faceRise*clamp((z-P.cowlLen)/Math.max(P.lidLen,1e-4),0,1);
}

/* The meridian is one continuous curve: a straight barrel, then a cubic that
   leaves it along its own tangent and arrives at the lid plane almost normal
   to the axis. No shoulder, no S.
   The keel gets its own copy of that curve, allowed to start bending earlier
   than the barrel end, so the underside can sweep up into the lid while the
   top deck stays straight. Both curves finish on the same lid radius, so the
   end ring is still circular about the cone. */
const bez=(p,u)=>{const v=1-u;
  return v*v*v*p[0]+3*v*v*u*p[1]+3*v*u*u*p[2]+u*u*u*p[3];};
function mkCurve(pz,pv){
  const N=192, tz=new Float64Array(N+1);
  for(let i=0;i<=N;i++) tz[i]=bez(pz,i/N);
  return {pz,pv,tz,N,
    uOf(z){
      if(z<=this.tz[0])return 0; if(z>=this.tz[this.N])return 1;
      let lo=0,hi=this.N;
      while(hi-lo>1){const m=(lo+hi)>>1; if(this.tz[m]<=z)lo=m;else hi=m;}
      const d=this.tz[hi]-this.tz[lo];
      return (lo+(d>1e-12?(z-this.tz[lo])/d:0))/this.N;
    },
    at(z){ return bez(this.pv,this.uOf(z)); }};
}
let LID=null;
/* The cowl section is defined by four control points — the two sides at +/-a,
   the top apex and the bottom apex — plus a squareness per half that says how
   the arcs between them are filled. Top and bottom each get their own meridian
   curve, so the deck and the keel can bend at different stations. Both finish
   on the lid radius, keeping the closing ring circular about the cone. */
const eSqAftTop=()=>P.inheritStub?P.stubSqTop:P.sqAftTop;
const eSqAftBot=()=>P.inheritStub?P.stubSqBot:P.sqAftBot;
const eDeckH   =()=>P.inheritStub?P.stubDeckH:P.deckH;
const eKeelH   =()=>P.inheritStub?P.stubKeelH:P.keelH;

const eWaist   =()=>P.inheritStub?P.stubWaist:P.waist;

function prepareLid(){
  const cl=Math.max(P.cowlLen,1e-4), ze=zEnd(), L=Math.max(P.lidLen,1e-4), lr=lidRadius();
  const a0=P.aftW, h0=P.aftH, a1=P.aftW*P.taperW, h1=P.aftH*P.taperH;
  const sa=(a1-a0)/cl, sh=(h1-h0)/cl;
  const c1=clamp(P.lidShoulder,0,0.92), c2=clamp(P.lidRound,0,1);
  const pz=[cl, cl+L*c1, ze-L*0.05, ze];
  const lw=lidRW();
  const A=mkCurve(pz,[a1, a1+sa*L*c1, lw+(a1-lw)*c2, lw]);
  // one recipe, used for the deck and the keel with their own scale and sweep
  // (q1 / q2: this line's own shoulder and fullness - the keel's may differ from the rest, see keelShoulder)
  // (level: the line leaves z0 LEVEL - the fuselage's own bottom carried on - rather than on the barrel's taper)
  // (lvl: KEEL-LEVEL, 16 Nov - the slope the line leaves z0 on when `level`, so it can cancel the spine's climb)
  const half=(k,sweep,end,q1,q2,level,lvl)=>{
    const a1c=q1!=null?q1:c1, a2c=q2!=null?q2:c2;
    const z0=cl-clamp(sweep,0,0.95)*cl, Lh=ze-z0;
    const v0=k*lerp(h0,h1,z0/cl), sv=level?(lvl||0):sh*k;
    return {z0, k, c:mkCurve([z0, z0+Lh*a1c, ze-Lh*0.05, ze],
                             [v0, v0+sv*Lh*a1c, end+(v0-end)*a2c, end])};
  };
  const kT=eDeckH(), kB=eKeelH();
  // A SHAPED RING'S HEIGHTS ARE THE AXIS'S, NOT THE BARREL'S (PROPER-COWLS, the user, 8 Nov: "the little protrusion at
  // the bottom fore end ... like a little beard. It needs to be smooth"). The lines are drawn about the local spine,
  // which climbs by faceRise inside the bowl; a ring reaching 0.52 m under the propeller is 0.36 m under the barrel's
  // spine, and a keel aimed at 0.52 dipped 2.6 cm before the bowl lifted it. With a shaped ring the three lines aim at
  // the ring's real height in the barrel end's frame (fr = the spine's climb) and are carried back to the local spine
  // in the bowl (sectionAtZ): the bottom rises into the face. Round rings: fr = 0, to the bit.
  const fr=lidShaped()?(+P.faceRise||0):0;
  // the waist is the height of the widest line; it must return to the axis by
  // the lid end, otherwise the closing ring would not be circular on the cone
  const kW=clamp(eWaist(),-0.85*kB,0.85*kT);
  // PROPER-COWLS V5 (the user, 8 Nov: "you are drawing the top side completely straight ... a little taper ... so that
  // you come and kiss better the top of the prop"): the top line's own bend, as the keel's (absent = the bowl's pair)
  // DECK-LEVEL (16 Nov, the 172, the user: "the cowl does not start straight ... a little band next to the firewall
  // which is smaller, and breaks the continuity"): the keel's KEEL-LEVEL for the top line - it leaves the firewall
  // level AS SEEN (the spine climbs by lidRise over the barrel, so the top's own half-height shrinks at that rate) and
  // the barrel no longer climbs over the fuselage's deck in its first centimetres. Absent: the taper's slope, as always
  const T=half(kT, P.deckSweep, lidRT()+fr,
               P.deckShoulder==null?null:clamp(+P.deckShoulder,0,0.92), P.deckRound==null?null:clamp(+P.deckRound,0,1),
               +P.deckLevel>0, +P.deckLevel>0 ? -(+P.lidRise||0)/cl - (+P.deckFall||0) : 0);
  // (and the stretch BEHIND the bend - the last sweep share by the firewall - carries the same level line, not the
  // taper's: else the top still climbs in its first centimetres, the very band the user saw)
  // DECK-FALL (16 Nov, the 172, the user: "this one dips towards the propeller, and ours don't dip enough"): with deckLevel,
  // the top line falls by deckFall (m a metre, as seen) toward the nose instead of leaving level - the three-view's
  // straight descent from the firewall to the nose bowl. Absent 0: level, as deckLevel drew it
  if(+P.deckLevel>0){ const z0=T.z0; T.lin={ v0:T.c.at(z0), sv:-(+P.lidRise||0)/cl-(+P.deckFall||0), z0 }; }
  // DECK-FALL AS ONE CONVEX LINE (16 Nov, the 172, the user: "we need to get rid of the little hump close to the nose to get a
  // purely monotonous curve"). The bowl's bend was aimed at the firewall's height (fullness measured from v0), so a top
  // that already falls toward the nose dipped under the bend's second point and climbed back to it: a hump. With a fall the
  // line is drawn AS SEEN (the spine's climb taken out): straight on the fall to the shoulder, then the bowl - its second
  // point between the chord to the ring (deckRound 0) and the fall carried on (1) - so the control polygon is convex and
  // the line only ever steepens into the face. Absent (deckFall 0): the bend as it was, to the bit
  if(+P.deckLevel>0&&+P.deckFall>0){
    const z0=T.z0, Lh=ze-z0, fall=+P.deckFall, lr=+P.lidRise||0;
    const s0=T.c.at(z0)+lr*z0/cl, sE=lidRT()+lr+(+P.faceRise||0);            // seen heights: the line's start, the ring's top
    const line=z=>s0-fall*(z-z0);
    const z1=z0+Lh*clamp(P.deckShoulder==null?c1:+P.deckShoulder,0,0.92), z2=ze-Lh*0.05, v1=line(z1);
    const chord=v1+(sE-v1)*(z2-z1)/Math.max(ze-z1,1e-6), r=clamp(P.deckRound==null?c2:+P.deckRound,0,1);
    const v2=Math.max(chord+(Math.max(line(z2),chord)-chord)*r, sE);
    T.seen=mkCurve([z0,z1,z2,ze],[s0,v1,v2,sE]);
  }
  // PROPER-COWLS V4 (the user, 8 Nov: "the easing is better but it's not enough ... a Cessna nose is very rounded"):
  // THE KEEL'S OWN BEND. The bowl's shoulder and fullness were one pair for every line, and a cowl whose top must
  // carry the barrel late (shoulder 0.88) bent its bottom late and sharp too. keelShoulder / keelRound give the bottom
  // its own, and it leaves the barrel LEVEL (the fuselage's bottom line carried on, not the taper's straight slope):
  // the shoulder is how long it stays level, the fullness how round it arrives - a quarter-ellipse into the face.
  // Absent (null) = the bowl's pair, to the bit.
  const K=half(kB, P.keelSweep, lidRB()-fr,
               P.keelShoulder==null?null:clamp(+P.keelShoulder,0,0.92), P.keelRound==null?null:clamp(+P.keelRound,0,1),
               P.keelShoulder!=null,    // its own bend leaves the firewall level and rounds up into the face
               // KEEL-LEVEL (16 Nov, the 172, the user: "this gentle, easing curve, where the tangent aligns at the firewall
               // bottom with the fuselage, then curves upwards"): level as SEEN - the line is drawn about the spine, which
               // climbs over the barrel (lidRise), so it leaves on the spine's own slope and stays level in the side view.
               // Absent: level along the spine, as always
               +P.keelLevel>0 ? (+P.lidRise||0)/cl : 0);
  // PROPER-COWLS (2026-11-08): `waistF` - THE WIDEST LINE'S HEIGHT AT THE BARREL END, as a fraction of the front's
  // half-height. A straight cowl's front is centred on the thrust line and shorter than the firewall, so a waist held at
  // ONE fraction of the height would fall or climb along the barrel; with waistF the widest line runs straight from the
  // firewall's waist to the front's (the fuselage's waistline carried on). Absent (null) = `waist`, to the bit.
  const kWf=(P.waistF==null)?kW:clamp(+P.waistF,-0.85*kB,0.85*kT);
  let W;
  if(kWf===kW) W=half(kW, P.waistSweep, fr);
  else {
    const z0=cl-clamp(P.waistSweep,0,0.95)*cl, Lh=ze-z0;
    const yA=kW*h0, yF=kWf*h1, v0=lerp(yA,yF,z0/cl), sv=(yF-yA)/cl;
    W={z0, k:kW, kF:kWf, yA, yF, c:mkCurve([z0, z0+Lh*c1, ze-Lh*0.05, ze], [v0, v0+sv*Lh*c1, fr+(v0-fr)*c2, fr])};
  }
  LID={pz,A,T,K,W,cl};
}
/* Panel seam. Real cowls are several panels, so the face is a separate skin
   from the barrel and there is a visible joint. This is a small radial inset
   applied to the section itself rather than a decal, so the implicit field,
   the aperture rim solver and the scoop trim all see the same surface.
   Type 0 = symmetric groove. Type 1 = step, with the aft panel set in and the
   face panel proud, which is how a lapped joint reads. */
function seamInset(z){
  if(!P.seamOn||!seamOn2) return 0;
  const w=Math.max(P.seamWidth,5e-4), z0=clamp(P.seamPos,0,1)*zEnd();
  if(P.seamType===0){
    const t=Math.abs(z-z0)/w;
    return t>=1 ? 0 : P.seamDepth*(1-t);
  }
  return P.seamDepth*clamp((z0+w*0.5-z)/w,0,1);
}
function sectionAtZ(z){
  if(!LID) prepareLid();
  const cy=spineY(z), cl=Math.max(P.cowlLen,1e-4);
  let a,nT,nB,wT=1,wB=1;
  if(z<=cl){
    const u=clamp(z/cl,0,1);                       // straight: constant slope
    a=lerp(P.aftW,P.aftW*P.taperW,u);
    nT=sqExp(lerp(eSqAftTop(),P.sqFrontTop,u));
    nB=sqExp(lerp(eSqAftBot(),P.sqFrontBot,u));
    // CABIN-CRAFT: the width by level, firewall -> barrel end (absent / 1 = 1, to the bit)
    if(P.wAftTop!=null&&+P.wAftTop!==1) wT=lerp(+P.wAftTop,1,u);
    if(P.wAftBot!=null&&+P.wAftBot!==1) wB=lerp(+P.wAftBot,1,u);
  }else{
    const u=LID.A.uOf(z);
    a=Math.max(LID.A.at(z),0.003);
    nT=sqExp(lerp(P.sqFrontTop,P.lidSqTop,u));
    nB=sqExp(lerp(P.sqFrontBot,P.lidSqBot,u));
  }
  const hLin=lerp(P.aftH,P.aftH*P.taperH,clamp(z/cl,0,1));
  let bT = z<=LID.T.z0 ? (LID.T.lin ? Math.max(LID.T.lin.v0+LID.T.lin.sv*(z-LID.T.lin.z0),0.003) : LID.T.k*hLin) : Math.max(LID.T.c.at(z),0.003);
  // (DECK-FALL: the seen line less the local spine - the bowl's own lift taken back below, as for every shaped ring)
  if(LID.T.seen&&z>LID.T.z0) bT=Math.max(LID.T.seen.at(z)-(z>cl&&lidShaped()?P.lidRise:cy),0.003)+(z>cl&&lidShaped()?cy-P.lidRise:0);
  let bB = z<=LID.K.z0 ? LID.K.k*hLin : Math.max(LID.K.c.at(z),0.003);
  let yw = z<=LID.W.z0 ? (LID.W.kF==null ? LID.W.k*hLin : lerp(LID.W.yA,LID.W.yF,clamp(z/cl,0,1))) : LID.W.c.at(z);
  if(z>cl&&lidShaped()){ const sh=cy-P.lidRise; bT=Math.max(bT-sh,0.003); bB=Math.max(bB+sh,0.003); if(z>LID.W.z0) yw-=sh; }
  const si=seamInset(z);
  if(si){ a=Math.max(a-si,0.003); bT=Math.max(bT-si,0.003); bB=Math.max(bB-si,0.003); }
  return {a,bT,bB,nT,nB,cy,yw:clamp(yw,-bB*0.9,bT*0.9),b:bT,wT,wB};
}
/* one section point, given the four control values */
/* Six control points, not four: the sides now sit at the waist height yw
   rather than on the spine, so each half spans from the waist to its own apex.
   yw = 0 reproduces the old rounded-rectangle section exactly. */
/* CABIN-CRAFT: the half's width factor `w` (wT / wB, absent = 1) narrows the section with height - 1 at the waist,
   w at the line - so the sides of a square section run straight from one to the other (a trapezoid, rounded as the
   squareness says). w = 1 skips it: the point is the bit it was. */
function sectPt(th,s){
  const c=Math.cos(th), sn=Math.sin(th), up=sn>=0;
  const yw=s.yw||0, n=up?s.nT:s.nB, e=2/n;
  const h=Math.max(up?s.bT-yw:s.bB+yw,0.002);
  const v=Math.pow(Math.abs(sn),e), w=up?s.wT:s.wB;
  const k=(w!=null&&w!==1)?1+(w-1)*v:1;
  return [Math.sign(c)*Math.pow(Math.abs(c),e)*s.a*k,
          yw+(up?1:-1)*v*h];
}
function lobeAt(th,z){
  if(P.lobeN<1||P.lobeAmp<=0) return 0;
  const t=clamp(z/Math.max(zEnd(),1e-4),0,1);
  /* STREAMLINED HELMETS (PROPER-COWLS, the user, 8 Nov: "they are elongated in the longitudinal direction ... more
     aerodynamic ... but they should stop at the end of the cowl"). lobeStream 0: a round bump, a Gaussian along the
     cowl (lobeTSig its spread) - as always. lobeStream 1: full height over the head (lobeT +- lobeTSig), a short
     rise from lobeNose in front and a long taper back to lobeTail behind (smoothsteps), nothing outside them - the
     ring and the firewall edge stay round; and the helmet narrows as it fades (a teardrop seen from above). */
  const stream=P.lobeStream>0;
  const sm=u=>{u=clamp(u,0,1); return u*u*(3-2*u);};
  const prof=tc=>{
    if(!stream) return Math.exp(-Math.pow((t-tc)/Math.max(0.03,P.lobeTSig),2));
    const tN=clamp(P.lobeNose,0,1), tA=clamp(P.lobeTail,0,1);
    if(t>=tN||t<=tA) return 0;
    const h=Math.max(0.005,P.lobeTSig), p1=Math.min(tN-0.01,tc+h), p0=Math.max(tA+0.01,tc-h);
    if(t>p1) return sm((tN-t)/Math.max(1e-3,tN-p1));
    if(t<p0) return sm((t-tA)/Math.max(1e-3,p0-tA));
    return 1;
  };
  const one=(az,w)=>{
    const s=P.lobeSig*DEG*(stream?0.55+0.45*w:1);
    return P.lobeAmp*w*Math.exp(-Math.pow(angDiff(th,az)/s,2));
  };
  // A TWO-ROW RADIAL (PROPER-COWLS, the user: "read the actual engine geometry"): the helmets alternate between the
  // two rows' stations (lobeT, lobeT2) and the last lobeN - lobeCount places are bare (the drawn rows are 5 + 4)
  if(P.lobeN>=3 && (P.lobeT2!=null || P.lobeCount>0)){
    const n=Math.round(P.lobeN), m=P.lobeCount>0?Math.min(n,Math.round(P.lobeCount)):n;
    const w0=prof(P.lobeT), w1=P.lobeT2!=null?prof(+P.lobeT2):w0;
    if(w0<0.008&&w1<0.008) return 0;
    let d=0;
    for(let k=0;k<m;k++){ const w=k%2?w1:w0; if(w>=0.008) d+=one(P.lobeAz*DEG+k*TAU/n,w); }
    return d;
  }
  const w=prof(P.lobeT);
  if(w<0.008) return 0;
  const azs=[P.lobeAz*DEG];
  // PROPER-COWLS (2026-11-08): 3 or more - one helmet over each cylinder of a radial, evenly round from lobeAz (the
  // first cylinder's azimuth, 0 = the flank, 90 = the top). 1 and 2 are the cheeks they always were, to the bit.
  if(P.lobeN>=3){ const n=Math.round(P.lobeN); for(let k=1;k<n;k++) azs.push(P.lobeAz*DEG+k*TAU/n); }
  else if(P.lobeN>=2) azs.push(Math.PI-P.lobeAz*DEG);
  let d=0;
  for(const az of azs) d+=one(az,w);
  return d;
}
/* THE LOWERED BOTTOM (PROPER-COWLS V4, the user, 8 Nov: "the bottom part of the cowl sits lower than the bottom part
   of the firewall" - no gap along the length, nothing sideways: only the bottom, on the vertical). The bottom half moves
   DOWN by exitGap at the keel, by nothing at the widest line (the sides stay the cabin's). Along the length:
   exitHold 0 - the drop fades out over the first exitLen of the cowl; exitHold 1 - it holds along the barrel and the
   bottom's own bend (keelSweep) rounds it up into the face. Returns the vertical offset (negative = down). */
function exitAt(th,z){
  if(!(P.exitGap>0)) return 0;
  const sn=Math.sin(th); if(sn>=0) return 0;
  const wv=smooth(Math.min(1,-sn));                 // 0 at the widest line, 1 at the keel
  let wz;
  if(P.exitHold>0){
    const cl=Math.max(P.cowlLen,1e-4), z0=cl-clamp(P.keelSweep,0,0.95)*cl, ze=zEnd();
    wz = z<=z0 ? 1 : 1-smooth(clamp((z-z0)/Math.max(ze-z0,1e-4),0,1));
  } else wz=1-clamp(z/Math.max(1e-3,P.exitLen*zEnd()),0,1);   // linear: the bottom TILTS from the firewall
  return -P.exitGap*wv*wz;
}
/* THE EXHAUST CUT: a notch in the aft edge, exCutSpan wide round exCutAz (270 = the bottom), exCutLen deep */
function inExCut(th,z){
  return P.exCut>0 && z<P.exCutLen && Math.abs(angDiff(th,P.exCutAz*DEG))<P.exCutSpan*DEG/2;
}
/* V5: THE EXHAUST RAMP (exCut 2, the user: "a little bevel that is making a little aerodynamic exhaust path"): in place
   of the notch, the skin over the cut's sector is pressed DOWN into a wedge - exRampH deep at the aft edge, nothing at
   exCutLen - and the aft edge stays open there (the fold is not drawn over it): the exhaust's own faired way out */
function rampAt(th,z){
  if(Math.round(P.exCut)!==2 || !(P.exRampH>0)) return 0;
  const half=P.exCutSpan*DEG/2, a=Math.abs(angDiff(th,P.exCutAz*DEG));
  if(a>=half || z>=P.exCutLen) return 0;
  const wa=Math.pow(Math.cos(a/half*Math.PI/2),2), u=clamp(z/Math.max(1e-3,P.exCutLen),0,1);
  return -P.exRampH*wa*Math.pow(1-u,1.5);
}
/* THE HEAD CYLINDERS, MERGED (PROPER-COWLS, the user, 9 Nov, the Carbon Cub: "keep the base cowl shapes unaltered ...
   and add 2 cylinders on the sides, engulfing the heads, then cut and merge"). Two bodies of revolution, mirrored, their
   axes parallel to the cowl's at azimuth cylAz (0 = the flank), cylOff from the spine: radius cylR between the stations
   cylZ0 and cylZ1 (metres from the firewall), a round front cap over cylNose, an aft taper over cylTail down to cylRin
   (sunk in the skin). The skin is the UNION: along each ray from the spine, the farther of the cowl and the cylinder -
   the cut where they meet is the crease. cylOn 0 (absent) = nothing, to the bit. */
function cylRad(z){
  const z0=+P.cylZ0, z1=+P.cylZ1, R=+P.cylR, rin=+P.cylRin||0;
  /* THE SPINDLE (cylProfile 1; the user, 16 Nov: "make it ogival looking by shrinking its end on the windshield side, and
     shrinking 30% the inlet side, keeping a smooth profile"): full radius only over [cylZ0, cylZ1] (the heads' fullest
     station), a parabola each way - forward over cylNose down to cylFront x R at the inlet plane (cut there, open when
     cylInlet), aft over cylTail down to cylRin where it sinks into the skin; level at the full part, so the profile is
     smooth */
  if(+P.cylProfile>0){
    if(z>z1){ const Ln=Math.max(1e-3,+P.cylNose), u=(z-z1)/Ln; if(u>1+1e-9) return 0; const Rf=R*clamp(+P.cylFront||0.7,0.2,1); return Rf+(R-Rf)*(1-u*u); }
    if(z<z0){ const Lt=Math.max(1e-3,+P.cylTail), u=(z0-z)/Lt; if(u>1+1e-9) return 0; return rin+(R-rin)*(1-u*u); }
    return R;
  }
  if(z>z1){ const Ln=Math.max(1e-3,+P.cylNose), x=z-z1; if(x>=Ln) return 0;
    // OGIVAL (cylOgive 1; the user, 16 Nov: "make the cylinders ... ogival"): the tangent ogive - leaves the cylinder
    // tangent, closes to a point over cylNose; 0 = the round (elliptical) cap
    // (a tangent ogive needs a nose at least as long as its radius; a shorter one is the round cap)
    if(+P.cylOgive>0&&Ln>=R){ const rho=(R*R+Ln*Ln)/(2*R); return Math.max(0,Math.sqrt(Math.max(0,rho*rho-x*x))-(rho-R)); }
    const u=x/Ln; return R*Math.sqrt(Math.max(0,1-u*u)); }
  if(z<z0){ const u=(z0-z)/Math.max(1e-3,+P.cylTail); if(u>=1) return 0; const w=u*u*(3-2*u); return R+(rin-R)*w; }
  return R;
}
// (the taper SINKS: the axis slides in to cylOffIn over the same length, so the shrinking body ends inside the skin -
// with its axis outside the skin a cone would end in a spike; null = cylOff)
function cylOffAt(z){
  const off=+P.cylOff, oi=(P.cylOffIn==null)?off:+P.cylOffIn, z0=+P.cylZ0;
  if(z>=z0) return off;
  const u=Math.min(1,(z0-z)/Math.max(1e-3,+P.cylTail)), w=u*u*(3-2*u);
  return off+(oi-off)*w;
}
/* THE CYLINDER'S SECTION (the user, 16 Nov: "it has a bit of a squared profile, and is wider than tall"): a superellipse,
   cylR across, cylVert x cylR high, its squareness cylSq (0.5 round, sqExp's scale); absent = the circle, to the bit */
const cylVert=()=>clamp(+P.cylVert||1,0.3,1.5);
const cylN=()=>sqExp(P.cylSq==null?0.5:+P.cylSq);
function cylShape(ps){ return superPt(ps,1,cylVert(),cylN()); }
function cylNorm(dx,dy){ const n=cylN(); return Math.pow(Math.pow(Math.abs(dx),n)+Math.pow(Math.abs(dy)/cylVert(),n),1/n); }
function cylMerge(x,y,cy,z){
  if(!(+P.cylOn>0)||!(+P.cylR>0)) return null;
  const R=cylRad(z); if(!(R>0)) return null;
  const dx=x, dy=y-cy, rc=Math.hypot(dx,dy)||1e-9, ux=dx/rc, uy=dy/rc;
  const a=+P.cylAz*DEG, off=cylOffAt(z);
  // THE MERGE IS FILLETED (cylBlend, metres): a smooth maximum of the two radii - the cut rounds over cylBlend instead of a
  // knife edge (a hard crease, drawn on the skin's grid, read as a saw), as a real cowl's joined panels do
  const k=0;                                    // (the probes' union: the fillet is its own mesh - buildCylFillet)
  let best=rc;
  const round=(cylVert()===1&&Math.abs(cylN()-2)<1e-9);
  for(const sg of [1,-1]){
    const ax=sg*Math.cos(a)*off, ay=Math.sin(a)*off;         // the axis, about the spine
    let sFar;
    if(round){ const b=ux*ax+uy*ay, c2=ax*ax+ay*ay-R*R, disc=b*b-c2; if(disc<0) continue; sFar=b+Math.sqrt(disc); }
    else { // the ray's last point inside the superellipse: march out, then bisect
      const inside=s=>cylNorm(ux*s-ax, uy*s-ay)<=R, sMax=Math.hypot(ax,ay)+2.5*R; let last=-1;
      for(let s=0;s<=sMax;s+=R/40) if(inside(s)) last=s;
      if(last<0) continue;
      let lo=last, hi=last+R/40; for(let q=0;q<30;q++){ const m=0.5*(lo+hi); if(inside(m)) lo=m; else hi=m; } sFar=lo; }
    const u=k>0 ? 0.5*(best+sFar+Math.sqrt((sFar-best)*(sFar-best)+k*k)) : Math.max(best,sFar);
    if(u>best) best=u;
  }
  return best>rc+1e-6 ? [ux*best, cy+uy*best] : null;
}
function surfPoint(th,z){
  const s=sectionAtZ(z);
  let [x,y]=sectPt(th,s);
  const d=lobeAt(th,z);
  if(d){const L=Math.hypot(x,y)||1; x+=x/L*d; y+=y/L*d;}
  return [x, s.cy+y+exitAt(th,z)+rampAt(th,z)];
}
/* the cowl WITH its head cylinders (the union along each ray): what the engine must clear - the probes' surface; the
   skin itself stays the cowl's own (surfPoint), the cylinders are their own meshes (buildCylinders) */
function surfPointU(th,z){
  const p=surfPoint(th,z);
  if(+P.cylOn>0){ const m=cylMerge(p[0],p[1],spineY(z),z); if(m) return m; }
  return p;
}
/* implicit: <1 inside the section at that z (lobes ignored — they live on the barrel flanks) */
function sectF(x,y,z){
  const s=sectionAtZ(z);
  const dy=y-s.cy-s.yw, up=dy>=0;
  const h=Math.max(up?s.bT-s.yw:s.bB+s.yw,0.002), n=up?s.nT:s.nB;
  // CABIN-CRAFT: the half-width at this height (sectPt's own factor, at the point's own level)
  const w=up?s.wT:s.wB;
  const aw=(w!=null&&w!==1)?s.a*(1+(w-1)*Math.min(1,Math.abs(dy/h))):s.a;
  return Math.pow(Math.abs(x/aw),n)+Math.pow(Math.abs(dy/h),n);
}
/* where does the Z-line through (px,py) pierce the surface? */
function pierceZ(px,py){
  let lo=0, hi=zEnd();
  if(sectF(px,py,hi)<1) return hi;
  if(sectF(px,py,lo)>1) return null;
  for(let i=0;i<40;i++){const m=(lo+hi)/2; if(sectF(px,py,m)<1) lo=m; else hi=m;}
  return (lo+hi)/2;
}

/* ---------------------------------------------------------------------------
   Adaptive sampling. Samples are placed at equal increments of a weight that
   mixes arc length with sqrt(turning x arc), which is the equal-sagitta rule:
   chord error is constant along the curve rather than piling up at the corners.
   Measured against uniform spacing at matched counts this is only ~6% better,
   because a superellipse parametrised in theta already clusters reasonably —
   but it holds up when the section is asymmetric (raised waist, different
   exponents top and bottom), where uniform does not.
   The seam is added afterwards: its profile is a step, not a curve. */
let AZ=[], ZS=[], NDISC=4, seamOn2=true;
function equalise(w,N,M){
  const cum=new Float64Array(M+1);
  for(let i=0;i<M;i++) cum[i+1]=cum[i]+w[i];
  const tot=cum[M]||1, out=[];
  for(let k=0;k<N;k++){
    const t=k*tot/N;
    let lo=0,hi=M;
    while(hi-lo>1){const m=(lo+hi)>>1; if(cum[m]<=t)lo=m;else hi=m;}
    const d=cum[lo+1]-cum[lo];
    out.push((lo+(d>1e-12?(t-cum[lo])/d:0))/M);
  }
  return out;
}
function prepareMesh(){
  const d=clamp(P.detail,0.35,2), ze=zEnd();
  seamOn2=false;                                   // tables ignore the seam step

  // --- azimuth: weighted by turning of the squarest section in the cowl ---
  const probe=[0,0.5,1].map(t=>sectionAtZ(t*P.cowlLen));
  const rep=probe.reduce((a,b)=>(b.nT+b.nB>a.nT+a.nB?b:a));
  const M=512, pt=[];
  for(let i=0;i<M;i++) pt.push(sectPt(i/M*TAU,rep));
  const R=(rep.a+rep.bT)*0.5, w=new Float64Array(M);
  for(let i=0;i<M;i++){
    const a=pt[(i-1+M)%M],b=pt[i],c=pt[(i+1)%M];
    const seg=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const t1=Math.atan2(b[1]-a[1],b[0]-a[0]), t2=Math.atan2(c[1]-b[1],c[0]-b[0]);
    let dt=Math.abs(t2-t1); if(dt>Math.PI)dt=TAU-dt;
    w[i]=0.15*seg+Math.sqrt(dt*seg*R);   // equal sagitta: density ~ sqrt(kappa)
  }
  // (a radial's helmets - lobeN 3+ - want three samples across each one's spread, or they draw as facets)
  const nHelm=(P.lobeN>=3&&P.lobeAmp>0)?Math.ceil(360/Math.max(3,P.lobeSig/3)*Math.min(1,d)):0;
  AZ=equalise(w,Math.max(28,Math.round(60*d),Math.min(240,nHelm)),M).map(u=>u*TAU);

  // --- stations: weighted by turning of the deck meridian ---
  const MZ=480, mp=[];
  for(let i=0;i<=MZ;i++){const z=i/MZ*ze, sc=sectionAtZ(z); mp.push([z,sc.cy+sc.bT]);}
  const wz=new Float64Array(MZ);
  for(let i=0;i<MZ;i++){
    const a=mp[Math.max(i-1,0)],b=mp[i],c=mp[i+1];
    const seg=Math.hypot(b[0]-a[0],b[1]-a[1])+Math.hypot(c[0]-b[0],c[1]-b[1]);
    const t1=Math.atan2(b[1]-a[1],b[0]-a[0]), t2=Math.atan2(c[1]-b[1],c[0]-b[0]);
    let dt=Math.abs(t2-t1); if(dt>Math.PI)dt=TAU-dt;
    wz[i]=0.15*seg+Math.sqrt(dt*seg*ze*0.3);
  }
  ZS=equalise(wz,Math.max(12,Math.round(26*d)),MZ).map(u=>u*ze);
  ZS.push(ze);
  seamOn2=true;

  if(P.seamOn){                                    // a step needs its own rows
    const sw=Math.max(P.seamWidth,5e-4), z0=clamp(P.seamPos,0,1)*ze;
    // rows sit either side of each crease; a step has two, a groove three
    const off = P.seamType===1
      ? [-1.2,-0.51,-0.5,-0.49,0,0.49,0.5,0.51,1.2]
      : [-1.3,-1.01,-1,-0.99,-0.4,0,0.4,0.99,1,1.01,1.3];
    for(const t of off){ const z=z0+t*sw; if(z>1e-4&&z<ze-1e-4) ZS.push(z); }
  }
  ZS.sort((p,q)=>p-q);
  for(let i=ZS.length-1;i>0;i--) if(ZS[i]-ZS[i-1]<1e-6) ZS.splice(i,1);
  // the barrel's skin stops where the lip's lap begins; the lip band draws the
  // rest, and its first ring IS this row (same azimuths, zero offset), so the
  // two meshes share an edge rather than meet at one
  const z0=aftStart();
  if(z0>0){ ZS=ZS.filter(z=>z>z0+1e-5); ZS.unshift(z0); }
  NDISC=Math.max(3,Math.round(4*d));
}

/* apertures, fitted so they always stay inside the barrel-end section */
function apertureList(){
  // CAR-3 (the user, 12 Nov: "a wide horizontal grid on the top half of the bonnet face"): apLift lifts the INLETS
  // alone - the main one and the pair - while apOffY (the spinner's and the engine's axis, axisXY) stays: a car's
  // grille high on a tall face without its engine through the bonnet; absent 0 = as before
  const list=[], ax={x:P.apOffX,y:spineY(zEnd())+P.apOffY+(P.apLift||0)};
  if(P.apMode===1||P.apMode===3) list.push({cx:ax.x,cy:ax.y,w:P.apW,h:P.apH,n:sqExp(P.apSq)});
  if(P.apMode===2||P.apMode===3)
    for(const s of [1,-1]) list.push({cx:ax.x+s*P.pairX,cy:ax.y+P.pairY,w:P.pairW,h:P.pairH,n:sqExp(P.pairSq)});
  for(const o of list) fitAperture(o);
  return list;
}
function fitAperture(o){
  for(let it=0;it<26;it++){
    let mx=0;
    for(let j=0;j<28;j++){
      const th=j/28*TAU,[px,py]=superPt(th,o.w,o.h,o.n);
      mx=Math.max(mx,sectF(o.cx+px,o.cy+py,P.cowlLen));
    }
    if(mx<=0.80) break;
    o.cx*=0.94; o.cy=spineY(zEnd())+(o.cy-spineY(zEnd()))*0.94;
    o.w*=0.96; o.h*=0.96;
  }
}
const apG=(o,x,y)=>Math.pow(Math.abs((x-o.cx)/o.w),o.n)+Math.pow(Math.abs((y-o.cy)/o.h),o.n)-1;

/* ============================ TRIMMED SURFACE ============================ */
function buildSurface(group,mats,aps){
  const ze=zEnd(), lr=lidRadius(), NC=NDISC, zs=ZS, SEG=AZ.length;
  const R=zs.length+NC;

  // vertex grid
  const px=[],py=[],pz=[];
  for(let i=0;i<zs.length;i++){
    const z=zs[i], rx=[],ry=[],rz=[];
    for(let j=0;j<SEG;j++){
      const th=AZ[j], [x,y]=surfPoint(th,z);
      rx.push(x); ry.push(y); rz.push(z);
    }
    px.push(rx); py.push(ry); pz.push(rz);
  }
  // closing panel at the lid end, in the same plane the rim solver reports
  const cyE=spineY(ze);
  const sE=lidShaped()?sectionAtZ(ze):null, rMax=sE?Math.max(sE.a,sE.bT,sE.bB):1;
  for(let i=1;i<=NC;i++){
    const f=1-i/NC, r=Math.max(lr*f,0.004);
    const rx=[],ry=[],rz=[];
    if(sE){ const g=Math.max(f,0.004/rMax);            // the shaped ring, scaled into the face
      for(let j=0;j<SEG;j++){ const [x,y]=sectPt(AZ[j],sE); rx.push(x*g); ry.push(cyE+y*g); rz.push(ze); } }
    else
    for(let j=0;j<SEG;j++){const th=AZ[j];
      rx.push(Math.cos(th)*r); ry.push(cyE+Math.sin(th)*r); rz.push(ze);}
    px.push(rx); py.push(ry); pz.push(rz);
  }

  // smooth normals from the grid
  const nx=[],ny=[],nz=[];
  const NROW=zs.length;
  for(let i=0;i<R;i++){
    const a=[],b=[],c=[];
    for(let j=0;j<SEG;j++){
      if(i>=NROW){ a.push(0); b.push(0); c.push(1); continue; }
      const i0=Math.max(0,i-1), i1=Math.min(NROW-1,i+1);
      const j0=(j-1+SEG)%SEG, j1=(j+1)%SEG;
      const tu=[px[i1][j]-px[i0][j], py[i1][j]-py[i0][j], pz[i1][j]-pz[i0][j]];
      const tv=[px[i][j1]-px[i][j0], py[i][j1]-py[i][j0], pz[i][j1]-pz[i][j0]];
      let n=[tv[1]*tu[2]-tv[2]*tu[1], tv[2]*tu[0]-tv[0]*tu[2], tv[0]*tu[1]-tv[1]*tu[0]];
      const L=Math.hypot(n[0],n[1],n[2])||1; n=[n[0]/L,n[1]/L,n[2]/L];
      if(n[0]*px[i][j]+n[1]*(py[i][j]-cyE)<0) n=[-n[0],-n[1],-n[2]];
      a.push(n[0]); b.push(n[1]); c.push(n[2]);
    }
    nx.push(a); ny.push(b); nz.push(c);
  }

  // per-vertex aperture fields
  const G=aps.map(o=>{
    const g=[];
    for(let i=0;i<R;i++){const r=[];
      for(let j=0;j<SEG;j++) r.push(apG(o,px[i][j],py[i][j]));
      g.push(r);}
    return g;
  });

  const cutA=P.cutSpan*DEG, cutC=P.cutAz*DEG;
  const pos=[], nor=[];
  const V=(i,j)=>[px[i][j],py[i][j],pz[i][j],nx[i][j],ny[i][j],nz[i][j]];
  const mix=(A,B,t)=>A.map((v,k)=>v+(B[k]-v)*t);

  // WS-522 THE CUT-OUTS: a grid cell a hole may reach is drawn as a finer grid on the same surface (surfPoint), every
  // small cell clipped by the apertures and then by each hole; no hole (holeN absent) = not one cell differs
  const HL=holeList(); HOLES_DRAWN=HL.map(()=>0);
  const polyArea=pg=>{ let a=0;
    for(let q=1;q+1<pg.length;q++){ const A=pg[0],B=pg[q],C=pg[q+1];
      const u=[B[0]-A[0],B[1]-A[1],B[2]-A[2]], v=[C[0]-A[0],C[1]-A[1],C[2]-A[2]];
      a+=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2; }
    return a; };
  const clipBy=(poly,gf)=>{
    const N=poly.length; if(!N) return poly;
    const gs=poly.map(gf);
    if(gs.every(v=>v>=0)) return poly;
    if(gs.every(v=>v<0)) return [];
    const out=[];
    for(let q=0;q<N;q++){ const A=poly[q], B=poly[(q+1)%N], ga=gs[q], gb=gs[(q+1)%N];
      if(ga>=0) out.push(A);
      if((ga>=0)!==(gb>=0)) out.push(mix(A,B,ga/(ga-gb))); }
    return out; };
  const nearHoles=(i,j,j2)=>{
    if(i>=NROW-1) return null;
    let hit=null;
    for(let k=0;k<HL.length;k++){ const o=HL[k];
      let u0=Infinity,u1=-Infinity,w0=Infinity,w1=-Infinity,any=false;
      for(const [a,b] of [[i,j],[i,j2],[i+1,j2],[i+1,j]]){
        const uv=holeUV(o,px[a][b],py[a][b],pz[a][b],nx[a][b],ny[a][b]); if(!uv) continue; any=true;
        u0=Math.min(u0,uv[0]); u1=Math.max(u1,uv[0]); w0=Math.min(w0,uv[1]); w1=Math.max(w1,uv[1]); }
      if(!any) continue;
      const m=2*o.step;
      if(u1<o.z0-m||u0>o.z1+m||w1<o.v0-m||w0>o.v1+m) continue;
      (hit=hit||[]).push(k);
    }
    return hit;
  };
  const emitFine=(i,j,j2,ks)=>{
    const c=[V(i,j),V(i,j2),V(i+1,j2),V(i+1,j)];
    let edge=0; for(let q=0;q<4;q++){ const A=c[q],B=c[(q+1)%4]; edge=Math.max(edge,Math.hypot(B[0]-A[0],B[1]-A[1],B[2]-A[2])); }
    const st=Math.min(...ks.map(k=>HL[k].step))*1.5, m=clamp(Math.ceil(edge/st),1,32);
    const dth=angDiff(AZ[j2],AZ[j]), z0=pz[i][j], z1=pz[i+1][j];
    const S=[];
    for(let a=0;a<=m;a++){ const t=a/m, row=[];
      for(let b=0;b<=m;b++){ const s=b/m, th=AZ[j]+dth*s, z=z0+(z1-z0)*t, p=surfPoint(th,z);
        // the normal: the four corners' blended (the coarse cell's own shading, carried across it)
        const w=[(1-s)*(1-t),s*(1-t),s*t,(1-s)*t];
        let n=[0,1,2].map(e=>w[0]*c[0][3+e]+w[1]*c[1][3+e]+w[2]*c[2][3+e]+w[3]*c[3][3+e]);
        const L=Math.hypot(n[0],n[1],n[2])||1; n=n.map(v=>v/L);
        row.push([p[0],p[1],z,n[0],n[1],n[2]]); }
      S.push(row); }
    for(let a=0;a<m;a++) for(let b=0;b<m;b++){
      let poly=[S[a][b],S[a][b+1],S[a+1][b+1],S[a+1][b]];
      for(let k=0;k<aps.length&&poly.length;k++) poly=clipBy(poly,v=>apG(aps[k],v[0],v[1]));
      for(const k of ks){ if(!poly.length) break;
        const before=polyArea(poly), o=HL[k];
        poly=clipBy(poly,v=>holeG(o,v[0],v[1],v[2],v[3],v[4]));
        HOLES_DRAWN[k]+=before-polyArea(poly); }
      for(let q=1;q+1<poly.length;q++)
        for(const v of [poly[0],poly[q],poly[q+1]]){ pos.push(v[0],v[1],v[2]); nor.push(v[3],v[4],v[5]); }
    }
  };

  for(let i=0;i<R-1;i++){
    for(let j=0;j<SEG;j++){
      if(cutA>0 && Math.abs(angDiff(AZ[j]+angDiff(AZ[(j+1)%SEG],AZ[j])/2,cutC))<cutA/2) continue;
      if(Math.round(P.exCut)===1 && inExCut(AZ[j]+angDiff(AZ[(j+1)%SEG],AZ[j])/2, 0.5*(pz[i][j]+pz[i+1][j]))) continue;
      const j2=(j+1)%SEG;
      if(HL.length){ const ks=nearHoles(i,j,j2); if(ks){ emitFine(i,j,j2,ks); continue; } }
      let poly=[V(i,j),V(i,j2),V(i+1,j2),V(i+1,j)];
      let gv=[[i,j],[i,j2],[i+1,j2],[i+1,j]];
      for(let k=0;k<aps.length && poly.length;k++){
        const g=G[k];
        let vals = gv ? gv.map(q=>g[q[0]][q[1]]) : null;
        if(vals && vals.every(v=>v>=0)) continue;       // wholly outside: keep
        if(vals && vals.every(v=>v<0)){ poly=[]; break; } // wholly inside: drop
        const out=[], N=poly.length;
        const gAt=(idx)=>vals?vals[idx]:apG(aps[k],poly[idx][0],poly[idx][1]);
        const gcache=[]; for(let q=0;q<N;q++) gcache.push(gAt(q));
        for(let q=0;q<N;q++){
          const A=poly[q], B=poly[(q+1)%N], ga=gcache[q], gb=gcache[(q+1)%N];
          if(ga>=0) out.push(A);
          if((ga>=0)!==(gb>=0)) out.push(mix(A,B,ga/(ga-gb)));
        }
        poly=out; gv=null;
      }
      for(let q=1;q+1<poly.length;q++){
        for(const v of [poly[0],poly[q],poly[q+1]]){
          pos.push(v[0],v[1],v[2]); nor.push(v[3],v[4],v[5]);
        }
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
  group.add(new THREE.Mesh(g,mats.skin));
}

/* ======================== THE FIREWALL LIP ========================
   THE ONE EDGE OF THE COWL YOU LOOK STRAIGHT AT. Everything else on this shell
   is seen from outside and from some way off; the aft edge is a hand's breadth
   from the windscreen, and it was a cut in a zero-thickness surface — a razor
   with the inside of the same skin showing through it, because the material is
   DoubleSide. No amount of shading fixes that: what is missing is not light,
   it is the edge itself.

   SO IT IS BUILT THE WAY THE PART IS. A cowl skin does not stop at a firewall,
   it laps over the fuselage and its edge is FOLDED — rolled back on itself so
   there is no cut aluminium anywhere a hand goes. The profile here is that
   fold, in three pieces, working aft along the skin and then forward again
   inside it:

     LAP    a smoothstep flare three times its own height long, standing the
            skin `fwLipRise` proud so it laps the fuselage instead of butting
            it. This is what gives the joint a highlight and a shadow; a flush
            edge has neither. OFF by default — see `fwLipRise` in P.
     FOLD   a half-round of radius `fwLipR` whose aft-most point sits exactly
            on z = 0. The fold is the whole reason the plane is z = 0 and not
            the skin's own end: the cowl may not grow into the firewall.
     RETURN `fwLipIn` of INNER skin running forward, 2 r inboard of the outer
            surface. This is the "couple of centimetres inside" — enough that
            the eye reads depth and darkness behind the fold, and no more.
            A full inner shell is not modelled and is not wanted: nothing can
            see it, and it would double the cowl's triangles.

   The band's first ring is the skin's own aft row — same azimuths, zero
   offset, same `surfPoint` — so there is no seam to crack open when the
   section, the taper or a cheek moves. Normals are ANALYTIC (the profile knows
   its own tangent), not averaged off the grid: an averaged fold of this radius
   smears into a chamfer, and the tight highlight along the roll is the entire
   effect. */
/* THE INSIDE OF THE COWL IS NOT THE OUTSIDE OF IT (2026-09-11, the user: "make
   the interior of the cowl very dark ... same shade as the cowl, but much,
   much darker, almost black"). Every inward-facing surface here was wearing
   the SKIN material, so the fold's return and the inlet throats caught the sky
   and beamed like painted topsides. A real cowl's inside is bare primer or
   zinc chromate gone sooty — and until there is an occlusion pass, a dark
   albedo is what stands in for the light that never reaches in there.
   `mats.inner` is the cowl's own colour taken down to near-black (built in
   _cage_cowl.js so it follows the livery); the fallbacks keep this module
   loadable by a bench that predates it. */
// EVERY interior takes it, not just the fold: the inlet duct's closing disc
// and the chin scoop's throat were on the neutral `dark`, which under a warm
// cowl reads faintly blue. One colour for the inside of one part.
const innerMat=mats=>mats.inner||mats.dark||mats.skin;
function fwLipProfile(){
  const d=clamp(P.detail,0.35,2);
  const g=fwGeom(), r=g.r, p=g.p, sr=g.sr, zA=g.r, L=g.L;
  const prof=[];
  // 1. the lap. Its outward normal tilts FORWARD, like any surface whose
  //    radius grows aft — which is what puts the light on it from the cockpit.
  if(sr>0){
    const NR=Math.max(2,Math.round(4*d));
    for(let k=0;k<=NR;k++){
      const u=k/NR, sp=6*u*(1-u);                  // d/du of smooth()
      const nzc=p*sp, ndc=sr, L1=Math.hypot(nzc,ndc)||1;
      prof.push({d:p*smooth(u), z:zA+sr*(1-u), nd:ndc/L1, nz:nzc/L1});
    }
  }else prof.push({d:0, z:zA, nd:1, nz:0});        // the skin's aft row itself
  // 2. the fold, centred at (d = p - r, z = zA): tangent to the lap at phi 0,
  //    aft-most exactly on z = 0 at phi = pi/2, inner surface at phi = pi
  // EVEN, so one sample lands exactly on phi = pi/2 and the fold's aft-most
  // ring is exactly the firewall plane. Odd counts left it 0.06 mm forward of
  // z = 0, which is not a shape anybody would see but is a plane the whole
  // cowl is measured from.
  const NF=2*Math.max(3,Math.round(4*d));
  for(let k=1;k<=NF;k++){
    const ph=k/NF*Math.PI;
    prof.push({d:(p-r)+r*Math.cos(ph), z:zA-r*Math.sin(ph),
               nd:Math.cos(ph), nz:-Math.sin(ph)});
  }
  // 3. the return, facing inboard
  // ONE ROW: it is a straight strip of constant normal, so subdividing it
  // adds triangles to the one part of the cowl nothing can see closely.
  prof.push({d:p-2*r, z:zA+L, nd:-1, nz:0});
  return prof;
}
/* the section's own outward normal in the z plane — the direction the lip is
   offset along. NOT `cowlNormalAt`, which carries the taper's axial tilt: the
   fold is a 2D profile swept round the section, so its offsets must stay in
   the plane or the band leans and the fold stops being circular. */
function sectNormal2(th,z){
  const e=0.004;
  const a=surfPoint(th-e,z), b=surfPoint(th+e,z);
  let nx=b[1]-a[1], ny=-(b[0]-a[0]);
  const L=Math.hypot(nx,ny)||1; nx/=L; ny/=L;
  const q=surfPoint(th,z);
  if(nx*q[0]+ny*(q[1]-spineY(z))<0){ nx=-nx; ny=-ny; }
  return [nx,ny];
}
/* WHERE THE PAINT STOPS. The outer band is lofted in the skin, the inner one
   in `inner`, and they share a row so there is no crack. The break is ONE
   fold-step past the aft-most ring — the paint wraps over the edge and stops
   just inside it, which is where it stops on a real folded panel and is the
   one place on the profile where a material change cannot be seen, because
   the surface has already turned away from anything outside. */
function fwLipSplit(prof){
  let k=0, zBack=Infinity;
  for(let i=0;i<prof.length;i++) if(prof[i].z<zBack){ zBack=prof[i].z; k=i; }
  return Math.min(k+1,prof.length-2);
}
function buildFirewallLip(group,mats){
  if(!P.fwLipOn) return;
  if(!LID) prepareLid();
  if(!AZ.length) prepareMesh();
  const prof=fwLipProfile(), S=AZ.length, R=prof.length;
  const cutA=P.cutSpan*DEG, cutC=P.cutAz*DEG;
  const V=[];
  for(let i=0;i<R;i++){
    const s=prof[i], z=Math.max(s.z,0), row=[];
    for(let j=0;j<S;j++){
      const th=AZ[j], b=surfPoint(th,z), n2=sectNormal2(th,z);
      row.push([b[0]+n2[0]*s.d, b[1]+n2[1]*s.d, s.z,
                n2[0]*s.nd, n2[1]*s.nd, s.nz]);
    }
    V.push(row);
  }
  const kS=fwLipSplit(prof);
  const OUT={pos:[],nor:[]}, IN={pos:[],nor:[]};
  let cur=OUT;
  const push=(...vs)=>{ for(const v of vs){ cur.pos.push(v[0],v[1],v[2]);
                                            cur.nor.push(v[3],v[4],v[5]); } };
  // WOUND PER TRIANGLE, against the mean of its own three shading normals.
  // The profile turns through 180 degrees at the fold, so one fixed winding
  // has the return facing the wrong way — and on a DoubleSide material that is
  // not a hole, it is a back face whose normal three.js flips, which lights
  // the inside of the cowl as if it were the outside. Per TRIANGLE rather than
  // per quad because the quads are warped: 300 mm round the section and one
  // millimetre along the profile on a wide short cowl, where a quad's normal
  // and its two triangles' normals are not the same vector.
  const tri=(A,B,C)=>{
    const ux=B[0]-A[0], uy=B[1]-A[1], uz=B[2]-A[2];
    const vx=C[0]-A[0], vy=C[1]-A[1], vz=C[2]-A[2];
    const gx=uy*vz-uz*vy, gy=uz*vx-ux*vz, gz=ux*vy-uy*vx;
    const mx=A[3]+B[3]+C[3], my=A[4]+B[4]+C[4], mz=A[5]+B[5]+C[5];
    if(gx*mx+gy*my+gz*mz >= 0) push(A,B,C); else push(A,C,B);
  };
  for(let i=0;i<R-1;i++){
    cur = i<kS ? OUT : IN;
    for(let j=0;j<S;j++){
      if(cutA>0 && Math.abs(angDiff(AZ[j]+angDiff(AZ[(j+1)%S],AZ[j])/2,cutC))<cutA/2) continue;
      if(P.exCut>0 && inExCut(AZ[j]+angDiff(AZ[(j+1)%S],AZ[j])/2, 0)) continue;
      const j2=(j+1)%S;
      const A=V[i][j], B=V[i][j2], C=V[i+1][j2], D=V[i+1][j];
      tri(A,B,C); tri(A,C,D);
    }
  }
  const emit=(b,m)=>{
    if(!b.pos.length) return;
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(b.pos,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(b.nor,3));
    group.add(new THREE.Mesh(g,m));
  };
  emit(OUT,mats.skin); emit(IN,innerMat(mats));
}

/* ============================ LIP ============================ */
function lipProfile(){
  const prof=[], t=Math.max(0.004,P.lipThick);
  prof.push({d:-0.0025,dz:0});                     // slight overlap onto the cut edge
  if(P.lipMode===0){
    prof.push({d:t*0.5,dz:0});
    prof.push({d:t,dz:-t*0.4});
    prof.push({d:t,dz:-Math.max(0.01,P.ductLen)});
  }else{
    const K=Math.max(5,Math.round(7*clamp(P.detail,0.35,2)));
    for(let k=0;k<K;k++){const a=k/(K-1)*Math.PI;
      prof.push({d:t*0.5*(1-Math.cos(a)), dz:t*Math.sin(a)*P.lipProtrude});}
    const K2=Math.max(4,Math.round(7*clamp(P.detail,0.35,2))), e=lerp(2.6,0.9,clamp(P.lipRound,0,1));
    for(let k=1;k<=K2;k++){const u=k/K2;
      prof.push({d:t+P.lipInset*Math.pow(u,e), dz:-P.lipDepth*u});}
    const dl=Math.max(0.005,P.ductLen);
    prof.push({d:t+P.lipInset-P.ductFlare*dl, dz:-P.lipDepth-dl});
  }
  return prof;
}
function buildLips(group,mats,aps){
  const prof=lipProfile(), d=clamp(P.detail,0.35,2);
  const SO=Math.max(20,Math.round(40*d));
  const cutA=P.cutSpan*DEG, cutC=P.cutAz*DEG;
  for(const o of aps){
    const rimZ=[], ok=[];
    for(let j=0;j<SO;j++){
      const th=j/SO*TAU,[x,y]=superPt(th,o.w,o.h,o.n);
      const z=pierceZ(o.cx+x,o.cy+y);
      ok.push(z!==null); rimZ.push(z===null?zEnd():z);
    }
    if(!ok.some(v=>v)) continue;
    const rings=prof.map(s=>{
      const w=Math.max(0.005,o.w-s.d), h=Math.max(0.005,o.h-s.d), ring=[];
      for(let j=0;j<SO;j++){
        const th=j/SO*TAU,[x,y]=superPt(th,w,h,o.n);
        let z;
        if(s.d<0){                       // sits outside the cut: solve its own rim
          const zz=pierceZ(o.cx+x,o.cy+y);
          z=(zz===null?rimZ[j]:zz)+s.dz;
        }else z=rimZ[j]+s.dz;
        ring.push(new THREE.Vector3(o.cx+x,o.cy+y,z));
      }
      return ring;
    });
    const skip=cutA>0?(i,j)=>Math.abs(angDiff((j+0.5)/SO*TAU,cutC))<cutA/2:null;
    // PAINT TO THE CREST, PRIMER BEYOND IT. The whole lip — the rolled edge
    // AND the throat and duct behind it — was one skin loft, so looking into
    // the inlets you saw the cowl's own topside colour lit like topsides,
    // which is the same fault as the fold's return. The break is the crest
    // (the profile's furthest-forward ring): outside it is the lip you see
    // from in front, inside it is duct.
    let kC=0; for(let k=1;k<prof.length;k++) if(prof[k].dz>prof[kC].dz) kC=k;
    kC=Math.min(Math.max(kC,1),rings.length-2);
    group.add(new THREE.Mesh(loftRings(rings.slice(0,kC+1),skip),mats.skin));
    group.add(new THREE.Mesh(loftRings(rings.slice(kC),
      skip?(i,j)=>skip(i+kC,j):null),innerMat(mats)));
    const last=rings[rings.length-1];
    const zc=last.reduce((s,v)=>s+v.z,0)/last.length;
    group.add(new THREE.Mesh(fan(last,new THREE.Vector3(o.cx,o.cy,zc),false,skip?j=>skip(0,j):null),innerMat(mats)));
  }
}
function loftRings(rings,skip){
  const R=rings.length,S=rings[0].length,pos=[],idx=[];
  for(const r of rings) for(const v of r) pos.push(v.x,v.y,v.z);
  for(let i=0;i<R-1;i++) for(let j=0;j<S;j++){
    if(skip&&skip(i,j))continue;
    const j2=(j+1)%S,a=i*S+j,b=i*S+j2,c=(i+1)*S+j2,d=(i+1)*S+j;
    idx.push(a,b,c,a,c,d);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
function fan(ring,center,flip,skip){
  const pos=[center.x,center.y,center.z],idx=[];
  for(const v of ring)pos.push(v.x,v.y,v.z);
  for(let j=0;j<ring.length;j++){
    if(skip&&skip(j))continue;
    const a=1+j,b=1+(j+1)%ring.length;
    if(flip)idx.push(0,b,a);else idx.push(0,a,b);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* ============================ CHIN SCOOP ============================ */
// WS-519: how deep a FOLLOWING scoop's top sits inside the skin, for a half-height h: scoopDepth x h, or (absent) h/3
function scoopIn(h){ const k=P.scoopDepth; return (k==null||k===''||!isFinite(+k))?h/3:clamp(+k,0,2)*h; }
function buildScoop(group,mats){ buildScoop1(group,mats); buildScoopPair(group,mats); }
function buildScoop1(group,mats){
  if(!P.scoopOn) return;
  const d=clamp(P.detail,0.35,2), ze=zEnd(), rings=[], inside=[];
  const NS=Math.max(9,Math.round(14*d)), SS=Math.max(18,Math.round(32*d));
  // ENGINE-COOLING (12 Nov): THE TOP SCOOP (scoopTop 1): the same scoop mirrored onto the cowl's top - its axis
  // `scoopDrop` x the top half-height ABOVE the spine, the rake lifting the mouth away from the skin, riding the deck line
  // when it follows; a pusher whose chin breathes spray (a float, a hull) or a keel full of gear takes its air there.
  // Absent / 0: the chin scoop, bit for bit
  const top=!!P.scoopTop;
  const baseY=top?spineY(ze*0.6)+sectionAtZ(P.cowlLen*0.5).bT*P.scoopDrop
                 :spineY(ze*0.6)-sectionAtZ(P.cowlLen*0.5).bB*P.scoopDrop, yC=[];
  // THE STATION (2026-09-05): scoopZ slides the mouth from the lid (0, the
  // line every cowl before it was drawn from — byte-identical there) back to
  // the firewall (1), where a reverse-flow turbine takes its air
  const zMouth0=P.cowlLen+P.lidLen*0.35;
  const z1=zMouth0-(P.scoopZ||0)*(zMouth0-P.scoopLen), z0=z1-P.scoopLen;
  const n=sqExp(P.scoopSq);
  // ENGINE-COOLING (12 Nov): THE SCOOP TURNED ROUND (scoopRev 1): the same scoop over the same stretch, its mouth at
  // the FIREWALL end facing -z - on a pusher, whose cowl runs from the firewall towards the propeller, that is the
  // direction of flight (a cowled pusher had no opening that faced the air). Every ring runs the other way round so
  // the skin's winding stays outward; absent / 0 is the scoop it always was, bit for bit
  const rev=!!P.scoopRev, sg=rev?-1:1;
  for(let i=0;i<NS;i++){
    // THE HELD SECTION (11 Nov, FIT-PROCEDURE; the user on the PC-6: "the chin scoop, which is very square and large, and
    // runs all along the cowl"): scoopHold, the share of the length from the mouth aft at the FULL section - 1 a box
    // of one section to its aft end; absent / 0 the taper every scoop before it had (to the bit)
    const hold=clamp(+P.scoopHold||0,0,1);
    const t=i/(NS-1), e=hold>0?(t>=1-hold?1:smooth(t/(1-hold))):smooth(t);
    // (ENGINE-COOLING: a turned scoop runs the other way, its mouth at the firewall end)
    const z=rev?lerp(z1,z0,t):lerp(z0,z1,t);
    // THE COWL'S OWN TAPER (12 Nov, FIT-PROCEDURE; the user: "the profile of the chin scoop should follow the one from
    // the cowl when viewed from the bottom ... same taper over the length of the cowl"): scoopWFit > 0, the scoop's
    // half-width is that share of the cowl's bottom half-width at its station; absent / 0 the fixed scoopW (to the bit)
    const wFit=+P.scoopWFit||0, skW=wFit>0?sectionAtZ(clamp(z,0,ze)):null;
    // (12 Nov) THE TAPER, mouth -> aft end: the aft end's height and width as a share of the mouth's (1 / absent: none)
    const tH=P.scoopTaperH==null?1:+P.scoopTaperH, tW=P.scoopTaperW==null?1:+P.scoopTaperW;
    const a0=wFit>0?wFit*skW.a*(skW.wB||1):P.scoopW*lerp(0.5,1,e), b0=P.scoopH*lerp(0.30,1,e);
    const a=tW===1?a0:a0*lerp(tW,1,t), b=tH===1?b0:b0*lerp(tH,1,t);
    // V5 scoopFollow: the scoop rides the keel - its top a third of its height inside the skin at every station, so a
    // keel that rounds up into the face carries it (absent / 0: the straight raked line it always was)
    let y=top?baseY+P.scoopH*P.scoopRake*e:baseY-P.scoopH*P.scoopRake*e;
    // WS-519 (the user, 22 Dec: "the useful distance from axis is disabled when I choose for the chin to follow the
    // profile ... I can't set how deep it gets into the fuselage"): scoopDepth, how far the scoop's top sits INSIDE the
    // followed skin, as a share of its half-height (0 the scoop hangs from the skin, 2 it is buried whole). Absent: the
    // third it always had, the same expression, bit for bit. One scoop's own key, so a list of scoops (WS-518) carries it
    // per scoop
    if(P.scoopFollow>0){ const sk=sectionAtZ(clamp(z,0,ze)), inB=scoopIn(b); y=top?(sk.cy+sk.bT)-inB+b:(sk.cy-sk.bB)+inB-b; }
    yC.push(y);
    const ring=[],ins=[];
    for(let j=0;j<SS;j++){
      const th=j/SS*TAU,[x,yy]=superPt(th,a,b,n);
      let vx=x, vy=y+yy;
      const f=sectF(vx,vy,z), isIn=(f<1 && z>=0 && z<=ze);
      if(isIn){
        const s=sectionAtZ(z), dy=vy-s.cy-s.yw, nn=dy<0?s.nB:s.nT;
        const k=Math.pow(Math.max(f,1e-6),-1/nn)*1.003;
        vx*=k; vy=s.cy+s.yw+dy*k;
      }
      ins.push(isIn); ring.push(new THREE.Vector3(vx,vy,z));
    }
    if(rev){ ring.reverse(); ins.reverse(); }
    rings.push(ring); inside.push(ins);
  }
  const skip=(i,j)=>{const j2=(j+1)%SS;
    return inside[i][j]&&inside[i][j2]&&inside[i+1][j]&&inside[i+1][j2];};
  group.add(new THREE.Mesh(loftRings(rings,skip),mats.skin));

  /* Mouth lip: same cross-section idea as the aperture lip — a rounded edge of
     real thickness, then a converging throat, then a duct. Offsets are applied
     to the actual mouth ring, so it still works where the scoop was trimmed. */
  const cyF=P.scoopFollow>0?yC[NS-1]:top?baseY+P.scoopH*P.scoopRake:baseY-P.scoopH*P.scoopRake, mouth=rings[NS-1];
  const off=(d,dz)=>mouth.map(v=>{
    const dx=v.x, dy=v.y-cyF, r=Math.hypot(dx,dy)||1e-6, f=Math.max(0.06,(r-d)/r);
    return new THREE.Vector3(dx*f, cyF+dy*f, v.z+sg*dz);
  });
  const th0=Math.max(0.002,P.scoopLipH);
  const inset=Math.max(0,(1-clamp(P.scoopAp,0.05,0.99))*P.scoopH-th0);
  const dep=Math.max(0.002,P.scoopLipDepth);
  const KL=Math.max(5,Math.round(6*d)), lipP=[{d:0,dz:0}];
  for(let k=1;k<KL;k++){const a=k/(KL-1)*Math.PI;
    lipP.push({d:th0*0.5*(1-Math.cos(a)), dz:th0*0.55*Math.sin(a)});}
  const outer=lipP.map(s=>off(s.d,s.dz));
  group.add(new THREE.Mesh(loftRings(outer,null),mats.skin));
  const inP=[lipP[lipP.length-1]];
  const KI=Math.max(3,Math.round(5*d));
  for(let k=1;k<=KI;k++){const u=k/KI;
    inP.push({d:th0+inset*Math.pow(u,1.4), dz:-dep*u});}
  inP.push({d:th0+inset, dz:-dep-Math.max(0.005,P.scoopDuct)});
  const innerR=inP.map(s=>off(s.d,s.dz));
  group.add(new THREE.Mesh(loftRings(innerR,null),innerMat(mats)));
  const last=innerR[innerR.length-1];
  const zc=last.reduce((s,v)=>s+v.z,0)/last.length;
  group.add(new THREE.Mesh(fan(last,new THREE.Vector3(0,cyF,zc),false,null),innerMat(mats)));
}

/* ---- WS-518: SCOOP 2, THE MIRRORED PAIR (the user 22 Dec: "Add 2 side inlets to the dart 40") ---------------------------
   Today's scoop (scoop 1's shape rows: length, station, hold, taper, angularity, lip, duct), scaled by scoop2K and turned
   round the cowl's axis to scoop2Az (degrees from the bottom: 90 = the flanks), riding the cowl's own line there the way
   scoop 1 rides the keel (its centre two thirds of its height outside the skin). Drawn on the starboard side, the port
   mouth its exact mirror (x negated, each ring reversed so the skin's winding stays outward). Like scoop 1 it is a
   blister on the closed skin with a dark duct: nothing is cut. */
// THE PAIR'S OWN SHAPE (the user 22 Dec: "control separate for the bottom scoop and the lateral ones"): every shape row
// the pair reads is its own key scoop2<Row>; absent, the chin scoop's value (the follow box shows it). So a pair with
// its rows written never moves when a chin row does, and no pair row is read by the chin scoop (buildScoop1)
function s2(k){ const v=P['scoop2'+k]; return v==null?P['scoop'+k]:+v; }
function scoop2Q(){
  const K=P.scoop2K==null?1:Math.max(0.05,+P.scoop2K), az=P.scoop2Az==null?90:+P.scoop2Az;
  const r=Math.round(+P.scoop2Rev||0), zs=P.scoop2Z==null?null:clamp(+P.scoop2Z,0,1.2);
  const dep=P.scoop2Depth==null?1/6:clamp(+P.scoop2Depth,-1,0.9), Lk=P.scoop2L==null?1:clamp(+P.scoop2L,0.1,2);
  const Q={ K, th:(clamp(az,5,175)-90)*Math.PI/180, rev:r===1?false:r===2?true:!!P.scoopRev, zs, dep, Lk };
  // UP / DOWN on its own (the user 22 Dec: "control up, down and lateral individually"): scoop2Y the mouth's height on
  // the flank, a share of the section's half-height at the mouth (-1 its bottom line, 0 half-way, +1 its top line); the
  // scoop slides straight up or down on the skin there. Absent: the angle (scoop2Az, 90 the flanks) as before
  if(P.scoop2Y!=null) Q.th=scoop2ThAtY(clamp(+P.scoop2Y,-0.95,0.95),scoop2MouthZ(Q));
  return Q;
}
// the mouth's station (the end of the stretch its facing picks), clamped onto the cowl
function scoop2MouthZ(Q){ const S=scoop2Span(Q,Q.rev); return clamp(Q.rev?S.z0:S.z1,0,zEnd()); }
// the section's half-height frame at z: its bottom and top lines' heights
function secYSpan(z){ const b=secBase(-Math.PI/2,z)[1], t=secBase(Math.PI/2,z)[1]; return { mid:(t+b)/2, half:Math.max(1e-6,(t-b)/2) }; }
// the angle on the starboard flank whose skin point sits at height share Y (bisection: the flank rises with th)
function scoop2ThAtY(Y,z){
  const F=secYSpan(z), yT=F.mid+Y*F.half; let lo=-Math.PI/2+1e-3, hi=Math.PI/2-1e-3;
  for(let i=0;i<40;i++){ const m=(lo+hi)/2; if(secBase(m,z)[1]<yT) lo=m; else hi=m; }
  return (lo+hi)/2;
}
// the height share the up / down slider reads while scoop2Y is absent (the panel's follow box)
function scoop2Height(){
  const Q=scoop2Q(), z=scoop2MouthZ(Q), F=secYSpan(z);
  return +clamp((secBase(Q.th,z)[1]-F.mid)/F.half,-1,1).toFixed(4);
}
// THE PAIR'S STRETCH [z0, z1] along the cowl, its mouth at z1 (facing the propeller) or at z0 (turned: facing the
// firewall end). Station absent: scoop 1's own stretch (the mouth at the end its facing picks), the length x scoop2L
// from the mouth. Station set (scoop2Z, the user's "move them on the side"): THE MOUTH placed from the cowl's lid end
// (0) to the firewall (1), whatever the length - so a scoop as long as the cowl still slides (and may hang over an end)
function scoop2Span(Q,rev){
  const zM0=P.cowlLen+P.lidLen*0.35, L=s2('Len')*Q.Lk;
  if(Q.zs==null){
    // (station absent: the mouth at scoop 1's mouth - its stretch read from scoop 1's own rows, the length the pair's)
    const z1s=zM0-(P.scoopZ||0)*(zM0-P.scoopLen), z0s=z1s-P.scoopLen;
    return rev ? { z0:z0s, z1:z0s+L } : { z0:z1s-L, z1:z1s };
  }
  const zm=zM0*(1-Q.zs);
  return rev ? { z0:zm, z1:zm+L } : { z0:zm-L, z1:zm };
}
// the pair's mouth station as the fore / aft slider reads it (the panel's follow box while scoop2Z is absent)
function scoop2Station(){
  const Q=scoop2Q(), S=scoop2Span(Object.assign({},Q,{zs:null}),Q.rev), zM0=P.cowlLen+P.lidLen*0.35;
  // (past 1: the mouth behind the firewall plane, off the cowl's skin - where a scoop as long as the cowl puts it)
  return +clamp(1-(Q.rev?S.z0:S.z1)/Math.max(1e-6,zM0),0,1.2).toFixed(4);
}
// the section's own point at th (no lobes, ramps or exit: the clean line the scoop rides) and its outward normal there
function secBase(th,z){ const s=sectionAtZ(z), p=sectPt(th,s); return [p[0], s.cy+p[1]]; }
function secNorm(th,z){
  const e=1e-3, p=secBase(th-e,z), q=secBase(th+e,z), c=secBase(th,z), s=sectionAtZ(z);
  let nx=q[1]-p[1], ny=-(q[0]-p[0]); const L=Math.hypot(nx,ny)||1; nx/=L; ny/=L;
  if(nx*c[0]+ny*(c[1]-s.cy-s.yw)<0){ nx=-nx; ny=-ny; }
  return [nx,ny];
}
// the pair's centre at station z for a scoop of local half-height b (e: the held share, for an unfollowed rake)
function scoop2Centre(th,z,b,K,e,dep){
  // (dep: the share of the scoop's full height 2b inside the skin - 1/6 puts its centre 2b/3 out, scoop 1's rule)
  const d=dep==null?1/6:dep;
  const B=secBase(th,z), N=secNorm(th,z), off=b*(1-2*d)+(s2('Follow')>0?0:s2('H')*K*s2('Rake')*e);
  return { C:[B[0]+N[0]*off, B[1]+N[1]*off], N, T:[-N[1],N[0]] };
}
function buildScoopPair(group,mats){
  if(!(+P.scoop2On>0)) return;
  const Q=scoop2Q(), K=Q.K, th=Q.th;
  const d=clamp(P.detail,0.35,2), ze=zEnd(), rings=[], inside=[], cen=[];
  const NS=Math.max(9,Math.round(14*d)), SS=Math.max(18,Math.round(32*d));
  const n=sqExp(s2('Sq')), rev=Q.rev, sg=rev?-1:1, SP=scoop2Span(Q,rev), z0=SP.z0, z1=SP.z1;
  const hold=clamp(+s2('Hold')||0,0,1);
  const tH=s2('TaperH')==null?1:+s2('TaperH'), tW=s2('TaperW')==null?1:+s2('TaperW');
  for(let i=0;i<NS;i++){
    const t=i/(NS-1), e=hold>0?(t>=1-hold?1:smooth(t/(1-hold))):smooth(t);
    const z=rev?lerp(z1,z0,t):lerp(z0,z1,t), zc=clamp(z,0,ze);
    const a0=s2('W')*K*lerp(0.5,1,e), b0=s2('H')*K*lerp(0.30,1,e);
    const a=tW===1?a0:a0*lerp(tW,1,t), b=tH===1?b0:b0*lerp(tH,1,t);
    const F=scoop2Centre(th,zc,b,K,e,Q.dep); cen.push(F.C);
    const ring=[],ins=[];
    for(let j=0;j<SS;j++){
      const [x,yy]=superPt(j/SS*TAU,a,b,n);
      // (the scoop's own frame turned to th: x along the section, yy towards the axis)
      let vx=F.C[0]+F.T[0]*x-F.N[0]*yy, vy=F.C[1]+F.T[1]*x-F.N[1]*yy;
      const f=sectF(vx,vy,z), isIn=(f<1 && z>=0 && z<=ze);
      if(isIn){
        const s=sectionAtZ(z), dy=vy-s.cy-s.yw, nn=dy<0?s.nB:s.nT;
        const k=Math.pow(Math.max(f,1e-6),-1/nn)*1.003;
        vx*=k; vy=s.cy+s.yw+dy*k;
      } else if(Q.dep<0 && yy>0 && z>=0 && z<=ze){
        // STANDING PROUD (scoop2Depth below 0): the inner half carried in along the normal to the skin - a skirt, so a
        // scoop stood off the cowl never floats (the inner half only: the mouth's outer half keeps its shape)
        let lo=0, hi=Math.abs(Q.dep)*2*b+2*b;
        if(sectF(vx-F.N[0]*hi,vy-F.N[1]*hi,z)<1){
          for(let it=0;it<24;it++){ const m=(lo+hi)/2; if(sectF(vx-F.N[0]*m,vy-F.N[1]*m,z)<1) hi=m; else lo=m; }
          const w=Math.min(1,yy/Math.max(1e-6,b)), m=hi*w;
          vx-=F.N[0]*m; vy-=F.N[1]*m;
        }
      }
      ins.push(isIn); ring.push(new THREE.Vector3(vx,vy,z));
    }
    if(rev){ ring.reverse(); ins.reverse(); }
    rings.push(ring); inside.push(ins);
  }
  const Cm=cen[NS-1];
  emitScoop(group,mats,rings,inside,SS,Cm[0],Cm[1],sg,K);
  // the port mouth: the starboard one mirrored, every ring reversed (the winding stays outward)
  const mir=r=>r.map(v=>new THREE.Vector3(-v.x,v.y,v.z)).reverse();
  emitScoop(group,mats,rings.map(mir),inside.map(r=>r.slice().reverse()),SS,-Cm[0],Cm[1],sg,K);
}
// a scoop's skin, its mouth lip, the throat and the dark duct end (buildScoop1's own, its mouth centred on (cx, cy))
function emitScoop(group,mats,rings,inside,SS,cx,cy,sg,K){
  const d=clamp(P.detail,0.35,2);
  const skip=(i,j)=>{const j2=(j+1)%SS; return inside[i][j]&&inside[i][j2]&&inside[i+1][j]&&inside[i+1][j2];};
  group.add(new THREE.Mesh(loftRings(rings,skip),mats.skin));
  const mouth=rings[rings.length-1];
  const off=(dd,dz)=>mouth.map(v=>{
    const dx=v.x-cx, dy=v.y-cy, r=Math.hypot(dx,dy)||1e-6, f=Math.max(0.06,(r-dd)/r);
    return new THREE.Vector3(cx+dx*f, cy+dy*f, v.z+sg*dz);
  });
  const H=s2('H')*K, th0=Math.max(0.002,s2('LipH'));
  const inset=Math.max(0,(1-clamp(s2('Ap'),0.05,0.99))*H-th0);
  const dep=Math.max(0.002,s2('LipDepth'));
  const KL=Math.max(5,Math.round(6*d)), lipP=[{d:0,dz:0}];
  for(let k=1;k<KL;k++){const a=k/(KL-1)*Math.PI; lipP.push({d:th0*0.5*(1-Math.cos(a)), dz:th0*0.55*Math.sin(a)});}
  group.add(new THREE.Mesh(loftRings(lipP.map(s=>off(s.d,s.dz)),null),mats.skin));
  const inP=[lipP[lipP.length-1]], KI=Math.max(3,Math.round(5*d));
  for(let k=1;k<=KI;k++){const u=k/KI; inP.push({d:th0+inset*Math.pow(u,1.4), dz:-dep*u});}
  inP.push({d:th0+inset, dz:-dep-Math.max(0.005,s2('Duct'))});
  const innerR=inP.map(s=>off(s.d,s.dz));
  group.add(new THREE.Mesh(loftRings(innerR,null),innerMat(mats)));
  const last=innerR[innerR.length-1], zc=last.reduce((s2,v)=>s2+v.z,0)/last.length;
  group.add(new THREE.Mesh(fan(last,new THREE.Vector3(cx,cy,zc),false,null),innerMat(mats)));
}

/* ==================== FASTENERS, PARTING LINE, OIL DOOR ====================
   A COWL IS A PANEL YOU TAKE OFF, and until now nothing here said so. This
   generator could draw the shape of a cowl in twelve ways and every one of
   them came out as a moulded blob, because the three things that actually
   identify a cowl were all missing: the row of fasteners that holds it on,
   the line it comes apart along, and the little door you check the oil
   through. They are also the first things the eye finds, because they are the
   only straight lines on a curved object.

   EVERYTHING IS PLACED ON THE SURFACE, through `surfPoint` — the same
   function the shell is lofted from — so a fastener cannot drift off the cowl
   when the section, the taper or a lobe moves under it. That is the pitot
   rule from G5 and the fitPad rule from the undercarriage, applied here.

   THE PITCH IS A REAL DIMENSION. Camlocs go in at 100-120 mm on a light
   aeroplane: close enough that the panel does not oil-can between them, far
   enough apart that you are not turning forty of them to check the oil. The
   default is 110 mm and the row COUNT falls out of the cowl's own girth. */
function cowlNormalAt(th,z){
  const e=0.004, ez=Math.max(0.004,P.cowlLen*0.02);
  const a=surfPoint(th-e,z), b=surfPoint(th+e,z);
  const c=surfPoint(th,Math.max(0,z-ez)), d=surfPoint(th,z+ez);
  const t1=[b[0]-a[0],b[1]-a[1],0];                 // along the section
  const t2=[d[0]-c[0],d[1]-c[1],2*ez];              // along the axis
  const n=[t1[1]*t2[2]-0*t2[1], 0*t2[0]-t1[0]*t2[2], t1[0]*t2[1]-t1[1]*t2[0]];
  const L=Math.hypot(n[0],n[1],n[2])||1;
  const p=surfPoint(th,z);
  const out=(p[0]*n[0]+(p[1]-spineY(z))*n[1])>=0?1:-1;   // point it outward
  return [out*n[0]/L,out*n[1]/L,out*n[2]/L];
}

/* ======================== THE CUT-OUTS (WS-522) ========================
   The user, 22 Dec: "reuse the drawn windows mechanism without the joint to cut into cowls and properly account for
   that. That would allow sticking cylinders outside of the cowl ... any such opening would be accounted for".
   A row of holeN holes in the skin, each the DRAWN WINDOW's own outline (KNIFE_GEN.knifeOutline: rounded quad with its
   top width and top shift, or an oval) - no frame, no glass, no joint: the skin is opened. Laid like the cage's drawn
   windows: from the side (holeProj 0: station z, height y, both flanks mirrored), from the top (1) or from below (2)
   (station z, lateral centre x = holeY: centred = one hole, else a mirrored pair). Cowl frame, metres (x starboard,
   y up, z 0 at the firewall end). A hole is cut where the skin FACES the view it was drawn in (the near flank), so a
   side hole never goes through the roof. holeN 0 (absent) = none: not one point of any cowl moves.
   The skin (buildSurface) is refined round each hole so a small one has a clean edge; the panel lines and camlocs in
   a hole go (trimHoles); cutOpenings() measures each hole on the surface for the heat network (spec.cooling.openings,
   the interface agreed with * Engines · heat: { what:'cutout', A, n, pos, normal, end, item }); coolHeads counts a
   head in a hole as in the wind (headsCut). */
function knifeLib(){
  if(typeof KNIFE_GEN!=='undefined') return KNIFE_GEN;
  if(typeof window!=='undefined'&&window.KNIFE_GEN) return window.KNIFE_GEN;
  try{ return typeof require==='function'?require('./_knife_gen.js'):null; }catch(e){ return null; }
}
function holeList(){
  const n=Math.max(0,Math.min(6,Math.round(+P.holeN||0)));
  if(!n) return [];
  const K=knifeLib(); if(!K||!K.knifeOutline) return [];
  const proj=clamp(Math.round(+P.holeProj||0),0,2);
  const W=Math.max(0.01,+P.holeW||0), H=Math.max(0.01,+P.holeH||0), vC=+P.holeY||0;
  const mir=proj===0||Math.abs(vC)>1e-6, step=clamp(Math.min(W,H)/24,0.0015,0.008);
  const out=[];
  for(let i=0;i<n;i++){
    const w={ shape:Math.round(+P.holeShape||0)===1?'ellipse':'rect', z:(+P.holeZ||0)+i*(+P.holePitch||0), y:vC, w:W, h:H,
              r:Math.max(0,+P.holeR||0), rr:null, topK:P.holeTopK==null?1:Math.max(0,+P.holeTopK), skew:+P.holeSkew||0, step };
    const pts=K.knifeOutline(w);
    if(!pts||pts.length<3) continue;
    let z0=Infinity,z1=-Infinity,v0=Infinity,v1=-Infinity,a2=0;
    for(let k=0;k<pts.length;k++){ const p=pts[k], q=pts[(k+1)%pts.length];
      z0=Math.min(z0,p[0]); z1=Math.max(z1,p[0]); v0=Math.min(v0,p[1]); v1=Math.max(v1,p[1]); a2+=p[0]*q[1]-q[0]*p[1]; }
    out.push({ item:i, proj, mir, n:mir?2:1, pts, z0, z1, v0, v1, area:Math.abs(a2)/2, step });
  }
  return out;
}
// the point in the hole's drawing plane, or null where the skin faces away from that view (n: the outward normal)
function holeUV(o,x,y,z,nx,ny){
  if(o.proj===0) return (x*nx>0&&Math.abs(nx)>0.05)?[z,y]:null;
  if(o.proj===1) return ny>0.05?[z,o.mir?Math.abs(x):x]:null;
  return ny<-0.05?[z,o.mir?Math.abs(x):x]:null;
}
// signed distance to the outline (negative inside)
function polySD(pts,u,v){
  let inside=false, d2=Infinity;
  for(let i=0,j=pts.length-1;i<pts.length;j=i++){
    const a=pts[j], b=pts[i];
    if(((a[1]>v)!==(b[1]>v)) && (u<(b[0]-a[0])*(v-a[1])/(b[1]-a[1])+a[0])) inside=!inside;
    const ex=b[0]-a[0], ey=b[1]-a[1], L=ex*ex+ey*ey;
    let t=L>0?((u-a[0])*ex+(v-a[1])*ey)/L:0; t=t<0?0:t>1?1:t;
    const dx=a[0]+t*ex-u, dy=a[1]+t*ey-v; d2=Math.min(d2,dx*dx+dy*dy);
  }
  const d=Math.sqrt(d2); return inside?-d:d;
}
const HOLE_FAR=0.05;
function holeG(o,x,y,z,nx,ny){
  const uv=holeUV(o,x,y,z,nx,ny);
  if(!uv) return HOLE_FAR;
  if(uv[0]<o.z0-HOLE_FAR||uv[0]>o.z1+HOLE_FAR||uv[1]<o.v0-HOLE_FAR||uv[1]>o.v1+HOLE_FAR) return HOLE_FAR;
  return polySD(o.pts,uv[0],uv[1]);
}
// which hole a point of the engine sits in (its projection inside an outline, on the hole's own side of the spine for
// a top / bottom hole; a side hole is on both flanks): the hole's index in the list, else -1
function holeAtPt(HL,x,y,z){
  for(let k=0;k<HL.length;k++){
    const o=HL[k];
    let uv;
    if(o.proj===0) uv=[z,y];
    else { const up=y>spineY(z); if(up!==(o.proj===1)) continue; uv=[z,o.mir?Math.abs(x):x]; }
    if(uv[0]<o.z0||uv[0]>o.z1||uv[1]<o.v0||uv[1]>o.v1) continue;
    if(polySD(o.pts,uv[0],uv[1])<0) return k;
  }
  return -1;
}
// what each hole took out of the drawn skin, m2 (both flanks), set by buildSurface: the check's other side of cutOpenings
let HOLES_DRAWN=[];
function holesDrawn(){ return HOLES_DRAWN.slice(); }
// THE OPENINGS: each hole measured on the surface itself (a fine (theta, z) scan of surfPoint over the hole's stations):
// A = one hole's open area (the starboard one of a mirrored pair), pos its area centre on the skin, normal the skin's
// there. A hole that misses the skin (drawn off the cowl) is no opening and is not listed.
function cutOpenings(){
  const HL=holeList(); if(!HL.length) return [];
  const ze=zEnd(), out=[];
  for(const o of HL){
    const za=Math.max(aftStart(),o.z0), zb=Math.min(ze,o.z1);
    if(!(zb>za)) continue;
    const NT=480, NZ=clamp(Math.ceil((zb-za)/0.003),12,200);
    const G=[];
    for(let a=0;a<=NZ;a++){ const z=za+(zb-za)*a/NZ, r=[];
      for(let t=0;t<=NT;t++){ const th=TAU*t/NT, p=surfPoint(th,z); r.push([p[0],p[1],z]); }
      G.push(r); }
    let A=0, sx=0, sy=0, sz=0;
    for(let a=0;a<NZ;a++) for(let t=0;t<NT;t++){
      const p00=G[a][t], p01=G[a][t+1], p10=G[a+1][t], p11=G[a+1][t+1];
      const d1=[p11[0]-p00[0],p11[1]-p00[1],p11[2]-p00[2]], d2=[p01[0]-p10[0],p01[1]-p10[1],p01[2]-p10[2]];
      let n=[d1[1]*d2[2]-d1[2]*d2[1], d1[2]*d2[0]-d1[0]*d2[2], d1[0]*d2[1]-d1[1]*d2[0]];
      const L=Math.hypot(n[0],n[1],n[2]); if(!(L>0)) continue;
      const cx=(p00[0]+p01[0]+p10[0]+p11[0])/4, cy=(p00[1]+p01[1]+p10[1]+p11[1])/4, cz=(p00[2]+p01[2]+p10[2]+p11[2])/4;
      if(n[0]*cx+n[1]*(cy-spineY(cz))<0) n=[-n[0],-n[1],-n[2]];
      if(o.mir&&!(cx>0)) continue;                     // the starboard hole of a pair
      if(holeG(o,cx,cy,cz,n[0]/L,n[1]/L)>=0) continue;
      const dA=L/2; A+=dA; sx+=cx*dA; sy+=cy*dA; sz+=cz*dA;
    }
    if(!(A>1e-7)) continue;
    // the centre, put back on the skin: the surface point nearest the area centre (its own theta, at its station)
    const zc=sz/A;
    let thc=0, best=Infinity;
    for(let t=0;t<720;t++){ const th=TAU*t/720, p=surfPoint(th,zc), d=(p[0]-sx/A)**2+(p[1]-sy/A)**2; if(d<best){ best=d; thc=th; } }
    for(let h=TAU/1440;h>1e-6;h/=2) for(const th of [thc-h,thc+h]){ const p=surfPoint(th,zc), d=(p[0]-sx/A)**2+(p[1]-sy/A)**2; if(d<best){ best=d; thc=th; } }
    const pc=surfPoint(thc,zc), nc=cowlNormalAt(thc,zc), r5=v=>+v.toFixed(5), r4=v=>+v.toFixed(4);
    out.push({ what:'cutout', A:r5(A), n:o.n, pos:[r5(pc[0]),r5(pc[1]),r5(zc)], normal:nc.map(r4), end:'side', item:o.item });
  }
  return out;
}
// the panel lines, camlocs and oil door that fell in a hole go with it: every triangle of the meshes added from child
// `from` on whose centre lies in a hole (the skin's facing read at that point) is dropped
function trimHoles(group,from){
  const HL=holeList(); if(!HL.length||!group) return;
  const kids=group.children.slice(from||0);
  const inHole=(x,y,z)=>{
    const th=Math.atan2(y-spineY(z),x), n=cowlNormalAt(th,clamp(z,0,zEnd()));
    for(const o of HL) if(holeG(o,x,y,z,n[0],n[1])<0) return true;
    return false;
  };
  for(const root of kids) root.traverse(m=>{
    const g=m.isMesh&&m.geometry; if(!g||!g.attributes||!g.attributes.position) return;
    const P3=g.attributes.position.array, I=g.index?g.index.array:null;
    const nT=I?I.length/3:P3.length/9;
    const keep=[]; let drop=0;
    for(let t=0;t<nT;t++){
      const a=I?I[3*t]:3*t, b=I?I[3*t+1]:3*t+1, c=I?I[3*t+2]:3*t+2;
      const x=(P3[3*a]+P3[3*b]+P3[3*c])/3, y=(P3[3*a+1]+P3[3*b+1]+P3[3*c+1])/3, z=(P3[3*a+2]+P3[3*b+2]+P3[3*c+2])/3;
      if(inHole(x,y,z)) drop++; else keep.push(a,b,c);
    }
    if(!drop) return;
    if(I) g.setIndex(keep);
    else {
      for(const name of Object.keys(g.attributes)){
        const at=g.attributes[name], k=at.itemSize, src=at.array, dst=new Float32Array(keep.length*k);
        for(let q=0;q<keep.length;q++) for(let e=0;e<k;e++) dst[q*k+e]=src[keep[q]*k+e];
        g.setAttribute(name,new THREE.Float32BufferAttribute(dst,k));
      }
    }
  });
}

/* ---- THE SIDE GILLS (PROPER-COWLS, the user, 8 Nov: "little side shark fins ... like the Carbon Cub's ... real 3D,
   beautiful and detailed ... they shouldn't intersect other cuts or the rivets") --------------------------------------
   A raised panel on each lower flank, aft, carrying gillN slanted slots, each with a pressed hood over its forward edge
   that opens aft (the warm air leaves rearward). Everything is laid out in the cowl's own surface coordinates - t round
   the section (metres of arc), s along the axis (metres) - and mapped onto the skin with surfPoint + cowlNormalAt, so the
   panel conforms to the barrel, its cheeks and its bends.
   THE CLEAR BOX COMES FIRST: the panel lives between the aft-edge fastener row and the panel seam (or the barrel's end),
   under the split line and its camlocs, above the exhaust ramp / cut and the chin scoop, each with a margin; the
   requested size shrinks to fit, and a box too small for a panel draws nothing (gillsFit() says why).
   TOPOLOGY: the plate's face is ONE polygon with the slots as holes (earcut), its border a rounded chamfer down to the
   skin, each slot a wall of the dark interior down to a dark floor 0.8 mm off the skin, each hood a shell with its two
   end cheeks closed. Nothing is a grid with quads knocked out. */
/* THE SPLIT LINE, LEVEL (PROPER-COWLS, the user, 8 Nov: "this line easily gets bent, while in reality it would be cut
   horizontally most of the time, at a fixed width of cut"). partLevel 0: the line is the section's parameter partY
   all along (it climbs and falls with the waist and the taper) and the groove is +-partW of that parameter - which on
   a boxy section opens to centimetres near the waist. partLevel 1: the line is the height partY gives at the firewall,
   held level forward, and the groove is +-partW METRES about it; where the skin no longer reaches that height the
   line stops. Right flank; the left is pi - th. */
function partLevelY(){ return surfPoint(P.partY*Math.PI*0.5, aftStart())[1]; }
function partThAtY(y,z){
  let lo=-Math.PI/2+1e-3, hi=Math.PI/2-1e-3;
  const f=t=>surfPoint(t,z)[1]-y;
  if(f(lo)>0||f(hi)<0) return null;
  for(let k=0;k<40;k++){ const m=0.5*(lo+hi); if(f(m)>0) hi=m; else lo=m; }
  return 0.5*(lo+hi);
}
function partTh(z){ return P.partLevel ? partThAtY(partLevelY(),z) : P.partY*Math.PI*0.5; }

function gillsFit(){
  const ze=zEnd(), cl=Math.max(P.cowlLen,1e-4);
  const r=Math.max(0.004,P.fastD*0.5);
  // along: clear of the aft fastener row, short of the seam (or the barrel's end)
  const zA=P.fastOn?Math.max(Math.min(ze*0.06,0.02),aftStart()+r*1.2):aftStart();
  const zLo=zA+r+0.018;
  let zHi=cl*0.96;
  if(P.seamOn) zHi=Math.min(zHi,clamp(P.seamPos,0,1)*ze-Math.max(P.seamWidth,5e-4)-0.015);
  if(P.oilOn) {} // the oil door is on the top deck: nowhere near a lower flank
  // round: under the split line (and its camlocs), above the bottom's own features
  const thLv=P.partOn?partTh(0.5*(zLo+zHi)):null, thSplit=P.partOn?(thLv!=null?thLv:P.partY*Math.PI*0.5):0;
  const zm=0.5*(zLo+zHi);
  const arcPer=(th)=>{const e=0.01,a=surfPoint(th-e,zm),b=surfPoint(th+e,zm);return Math.hypot(b[0]-a[0],b[1]-a[1])/(2*e);};
  const rad=Math.max(0.05,arcPer(-0.6));
  let thHi=thSplit-(r+0.016)/rad;   // (CAR-1: gillUp re-reads it in metres below)
  let thLo=-80*DEG;
  if(P.exCut>0){ const lo=(P.exCutAz-360)*DEG+P.exCutSpan*DEG/2; thLo=Math.max(thLo, lo+0.02/rad); }   // the right side's view of it
  if(P.scoopOn) thLo=Math.max(thLo, -Math.PI/2+(P.scoopW+0.02)/rad);
  // (CAR-1: with gillUp the band's TRUE arc caps the height - (thHi-thLo) x rad under-reads a squarish flank; absent, as before)
  const bandArc=()=>{let a=0,p=surfPoint(thLo,zm);for(let k=1;k<=24;k++){const q=surfPoint(thLo+(thHi-thLo)*k/24,zm);a+=Math.hypot(q[0]-p[0],q[1]-p[1]);p=q;}return a;};
  const L=Math.min(P.gillL, zHi-zLo), H=Math.min(P.gillH, (P.gillUp!=null && isFinite(+P.gillUp)) ? bandArc()-0.02 : (thHi-thLo)*rad);
  if(!(L>=0.06 && H>=0.04)) return {ok:false, why:'no room on the lower flank ('+(Math.max(0,zHi-zLo)*100).toFixed(0)+' x '+(Math.max(0,(thHi-thLo)*rad)*100).toFixed(0)+' cm clear)'};
  // the centre: the station asked, kept inside; round, low in the clear band (the gills sit under the heads)
  const zc=clamp(zLo+clamp(P.gillZ,0,1)*(zHi-zLo), zLo+L/2, zHi-L/2);
  // CAR-1 (the user, 12 Nov: "the side grill higher up ... straight and longer, like the cars of that era"): gillUp, where
  // in the clear band the panel stands (0 its foot on the band's bottom, 1 its head under the split; absent = centred,
  // every saved cowl as it was)
  // (the band is reckoned in the section's angle, which a squarish section crowds at its lower corner: "centred in
  // the band" sat a third of a metre under the waist. gillUp is a HEIGHT - the centre's y between the band's foot and
  // the split, the arc rate measured where it lands, the panel kept inside the band)
  if(P.gillUp!=null && isFinite(+P.gillUp)){
    // (the band's top: the split's own height less the camloc's clearance IN METRES - the angle margin above, at the
    // crowded rate, stopped it a third of a metre under the cut on a flat flank)
    const yA=surfPoint(thLo,zm)[1], yB=surfPoint(thSplit,zm)[1]-(r+0.016);
    { let lo=thLo, hi=thSplit; for(let k=0;k<40;k++){ const m=0.5*(lo+hi); if(surfPoint(m,zm)[1]>yB) hi=m; else lo=m; } thHi=0.5*(lo+hi); }
    const yc=yA+clamp(+P.gillUp,0,1)*(yB-yA);
    let lo=thLo, hi=thHi; for(let k=0;k<40;k++){ const m=0.5*(lo+hi); if(surfPoint(m,zm)[1]>yc) hi=m; else lo=m; }
    const radC=Math.max(0.05,arcPer(0.5*(lo+hi)));
    const H2=Math.min(P.gillH, bandArc()-0.02);
    const thc=clamp(0.5*(lo+hi), thLo+H2/2/radC, thHi-H2/2/radC);
    return {ok:true, zc, thc, rad:radC, L, H:H2, zLo, zHi, thLo, thHi};
  }
  // the height (the user, 16 Nov: "I'm missing a height position lever"): gillY 0 = the panel at the bottom of the clear
  // band, 1 = at its top; absent = 0.5, the band's middle, as before
  const gy=clamp(P.gillY!=null?+P.gillY:0.5,0,1);
  const thc=Math.max(thLo+H/2/rad, Math.min(thHi-H/2/rad, thLo+H/2/rad+gy*Math.max(0,(thHi-thLo)-H/rad)));
  return {ok:true, zc, thc, rad, L, H, zLo, zHi, thLo, thHi};
}
/* ==================== THE GRILLE AND THE RADIATOR CAP (CAR-1) ====================
   The user (12 Nov, of the roadster's face): "the modeling of a grill, and maybe a radiator cap. A few little details
   making it more believable." Both off unless asked (grilleOn / capOn): every cowl drawn before draws as it did.
   THE GRILLE: grilleN upright bars across each main inlet (apMode 1 / 3), set grilleSet back from the face, each cut to
   the opening's own superellipse less a hair, grilleBar wide; with grilleHBar a thin cross bar at mid-height - a
   radiator's shell over its core. THE CAP: a chrome filler cap on the top line, capBack behind the face: a neck, a
   knurled cap and a little dome, capR its radius. */
function buildGrille(group,mats){
  if(!(P.grilleOn>0)) return;
  const aps=apertureList(); if(!aps.length) return;
  const o=aps[0], N=Math.max(2,Math.round(P.grilleN)), bw=Math.max(0.003,P.grilleBar), set=Math.max(0,P.grilleSet);
  const zf=pierceZ(o.cx,o.cy); const zF=(zf===null?zEnd():zf)-set;
  const m=mats.steel||mats.skin, depth=Math.max(0.01,bw*1.6);
  const hw=o.w*0.96, hh=o.h*0.96;
  const NR=Math.max(0,Math.round(P.grilleRows||0));
  const R=grilleNumRects({cx:o.cx,cy:o.cy,w:hw,h:hh});
  const plateM=R?(cowlMatLib()?cowlMatLib().make(THREE,'std',{color:0xefe6cf,roughness:0.45,metalness:0.1,side:THREE.DoubleSide},'aircraft / cowl / grille number digits'):m):null;   // (GATE ASSETS MATS: every material is made in matlib.js)
  const inR=(x,y,r)=>x>=r[0]&&x<=r[2]&&y>=r[1]&&y<=r[3];
  // (the user: "the letter should be white and the rest should not be painted"): the digits ivory, the rest bare grille
  const matAt=(x,y)=>!R?m:(R.ink.some(r=>inR(x,y,r))?plateM:m);
  // one bar from a to b (along x or along y), cut where the sticker's edges cross it
  const bar=(vert,c,a,b,w,dz)=>{
    const cuts=[a,b];
    if(R) for(const r of R.ink){ const [lo,hi,u0,u1]=vert?[r[0],r[2],r[1],r[3]]:[r[1],r[3],r[0],r[2]];
      if(c>=lo&&c<=hi){ if(u0>a&&u0<b) cuts.push(u0); if(u1>a&&u1<b) cuts.push(u1); } }
    cuts.sort((p,q)=>p-q);
    for(let k=0;k+1<cuts.length;k++){ const u0=cuts[k],u1=cuts[k+1],L=u1-u0; if(L<1e-4) continue; const um=(u0+u1)/2;
      const g=vert?new THREE.BoxGeometry(w,L,depth):new THREE.BoxGeometry(L,w,depth*0.8);
      const q=new THREE.Mesh(g,vert?matAt(c,um):matAt(um,c)); q.position.set(vert?c:um,vert?um:c,zF+dz); q.name='cowlGrille'; group.add(q); }
  };
  const halfAt=(t,a,b,nn)=>Math.pow(Math.max(0,1-Math.pow(Math.abs(t/a),nn)),1/nn)*b;   // the opening's half-extent across t
  for(let k=0;k<N;k++){
    const x=-hw+(k+0.5)*2*hw/N, L=halfAt(x,hw,hh,o.n);
    if(L<0.005) continue;
    bar(true,o.cx+x,o.cy-L,o.cy+L,bw,0);
  }
  for(let k=0;k<NR;k++){
    const y=-hh+(k+0.5)*2*hh/NR, L=halfAt(y,hh,hw,o.n);
    if(L<0.005) continue;
    bar(false,o.cy+y,o.cx-L,o.cx+L,bw*0.7,-depth*0.35);
  }
  if(P.grilleHBar>0 && !NR){ const g=new THREE.BoxGeometry(2*hw,bw*0.8,depth*0.8); const b=new THREE.Mesh(g,m); b.position.set(o.cx,o.cy,zF-depth*0.2); b.name='cowlGrille'; group.add(b); }
  // the core behind the bars: a dark honeycomb plate, so the opening reads as a radiator, not a hole
  const core=new THREE.Mesh(new THREE.PlaneGeometry(2*hw,2*hh),mats.dark||mats.inner||m);
  core.position.set(o.cx,o.cy,zF-depth*2.5); core.name='cowlGrille'; group.add(core);
}
// (the user, 12 Nov: "not a big panel in front, because then the engine can't breathe ... like you would apply a sticker
// to the grill so that we would see [it] only where it intersects the grill ... a finer grill"): THE NUMBER IS PAINT ON
// THE GRILLE - ivory seven-segment digits (no plate: the rest of the grille bare), laid on the grille's plane, and every bar cut into pieces
// that take the colour of whatever the sticker is under them: the open grid stays open. grilleNumRects lays it out (the
// page's frame: +x is the car's LEFT, so seen from ahead +x is the viewer's right)
const SEG7={0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abcfgd'};
function grilleNumRects(o){
  const n=Math.round(P.grilleNum||0); if(!(n>0)) return null;
  const digits=String(Math.min(99,n)).split('').map(Number);
  const H=2*o.h*clamp(P.grilleNumH,0.2,0.9), dW=H*0.52, gap=H*0.16, W=digits.length*dW+(digits.length-1)*gap;
  const th=H*0.15, ink=[];
  digits.forEach((d,i)=>{
    const x0=o.cx-W/2+i*(dW+gap)+dW/2, segs=SEG7[d]||'';
    const S={a:[0,H/2-th/2,dW,th],g:[0,0,dW,th],d:[0,-H/2+th/2,dW,th],f:[-dW/2+th/2,H/4,th,H/2],b:[dW/2-th/2,H/4,th,H/2],e:[-dW/2+th/2,-H/4,th,H/2],c:[dW/2-th/2,-H/4,th,H/2]};
    for(const k of segs){ const [x,y,w,h]=S[k]; ink.push([x0+x-w/2,o.cy+y-h/2,x0+x+w/2,o.cy+y+h/2]); }
  });
  const plate=[o.cx-W/2-H*0.2,o.cy-H*0.66,o.cx+W/2+H*0.2,o.cy+H*0.66];
  return {ink, plate};
}
// THE MATERIAL LIBRARY, where a page has it (GATE ASSETS MATS: no `new THREE.*Material` here). The game, dev.html and node's
// headless scene load src/viewer/matlib.js; a bench page that does not (tools/_cage8.html, _dmg_scuff.html, _weather.html)
// gets null, and the car's two parts that ask (the grille's number plate, the lamp's lens) wear the metal beside them - never a throw
function cowlMatLib(){ return typeof MATLIB!=='undefined'?MATLIB:(typeof require==='function'?require('../src/viewer/matlib.js'):null); }
// THE HEADLAMPS (CAR-1, the user: "little lamps like the ones in the wing of the aircraft, just give them a backface in
// fuselage material"): lampOn - a pair of proud lamps beside the radiator, each a deep shell (in the BODY's livery
// material, handed in as shellM), a chrome rim, a lit lens and a stalk back to the shell's side; lampR the lens radius,
// lampGap off the shell's side, lampY over the axis, lampBack behind the face
function buildLamps(group,mats,shellM){
  if(!(P.lampOn>0)) return;
  const ze=zEnd(), z=ze-Math.max(0,P.lampBack), cy=spineY(ze)+P.lampY, r=Math.max(0.03,P.lampR);
  const half=surfPoint(0,z)[0];
  const chrome=mats.steel||mats.skin, shell=shellM||mats.skin;
  const ML=cowlMatLib(), lens=ML?ML.make(THREE,'glow',{color:0xfff4dc,emissive:0xfff1d6,emissiveIntensity:0.55,roughness:0.08,metalness:0,side:THREE.DoubleSide},'aircraft / cowl / headlamp lens'):chrome;   // (GATE ASSETS MATS)
  if(ML) lens.userData.aeroskin=1;
  // CAR-3 (the user, 12 Nov: "two additional openings on the sides in which you're gonna stick the headlamps"):
  // lampIn 1 seats each lamp IN the face's side aperture (apMode 2 / 3: the fitted pair), lampBack behind the face,
  // its radius the aperture's - no stalk; absent = on the stalks off the shell's side, as before
  const pairs=(P.lampIn>0&&(P.apMode===2||P.apMode===3))?apertureList().slice(P.apMode===3?1:0):null;
  for(const sg of [1,-1]){
    let x=sg*(half+P.lampGap+r), yc=cy, rr=r, zz=z;
    if(pairs&&pairs.length===2){ const o=pairs[sg>0?0:1]; x=o.cx; yc=o.cy; rr=0.86*Math.min(o.w,o.h); zz=ze-Math.max(0,P.lampBack); }
    if(pairs){ const r=rr, cy=yc, z=zz;
      const prof=[]; for(let k=0;k<=10;k++){ const t=k/10; prof.push(new THREE.Vector2(r*Math.sin(t*Math.PI/2)*1.0+0.0005, -r*1.1*Math.cos(t*Math.PI/2))); }
      // seated in the inlet the bowl runs BACK into the face (a chrome reflector) and the glass bulges forward of the
      // rim - not the proud lamp's shell, which turned forward over the lens and read as a white ball (12 Nov)
      const sh=new THREE.Mesh(new THREE.LatheGeometry(prof,28),chrome); sh.rotation.x=Math.PI/2; sh.position.set(x,cy,z); sh.name='cowlLamp'; group.add(sh);
      const rim=new THREE.Mesh(new THREE.TorusGeometry(r*1.02,r*0.09,10,32),chrome); rim.position.set(x,cy,z+0.002); rim.name='cowlLamp'; group.add(rim);
      const ln=new THREE.Mesh(new THREE.SphereGeometry(r*0.98,28,10,0,TAU,0,Math.PI*0.22),lens); ln.rotation.x=Math.PI/2; ln.position.set(x,cy,z-r*0.75); ln.name='cowlLamp'; group.add(ln);
      continue; }
    const prof=[]; for(let k=0;k<=10;k++){ const t=k/10; prof.push(new THREE.Vector2(r*Math.sin(t*Math.PI/2)*1.0+0.0005, -r*1.1*Math.cos(t*Math.PI/2))); }
    const sh=new THREE.Mesh(new THREE.LatheGeometry(prof,28),shell); sh.rotation.x=-Math.PI/2; sh.position.set(x,cy,z); sh.name='cowlLamp'; group.add(sh);
    const rim=new THREE.Mesh(new THREE.TorusGeometry(r*1.02,r*0.09,10,32),chrome); rim.position.set(x,cy,z+0.002); rim.name='cowlLamp'; group.add(rim);
    const ln=new THREE.Mesh(new THREE.SphereGeometry(r*0.98,28,10,0,TAU,0,Math.PI*0.22),lens); ln.rotation.x=Math.PI/2; ln.position.set(x,cy,z-r*0.75); ln.name='cowlLamp'; group.add(ln);
    // the stalk: from the shell's back to the bonnet's side
    const a=new THREE.Vector3(x-sg*r*0.2,cy-r*0.2,z-r*0.9), b=new THREE.Vector3(sg*(half-0.005),cy-r*0.6,z-r*1.6);
    const L=a.distanceTo(b), st=new THREE.Mesh(new THREE.CylinderGeometry(r*0.12,r*0.14,L,10),chrome);
    st.position.copy(a.clone().add(b).multiplyScalar(0.5)); st.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.clone().sub(a).normalize()); st.name='cowlLamp'; group.add(st);
  }
}
// CAR-3 (the user, 12 Nov: "use the little lights that we have at the wingtips there to do some blinkers"): blinkOn - a
// wingtip light's teardrop (the cage light layer's pod: a quarter ellipse to the shoulder, a fine tail) on each side of
// the bonnet just behind the face, its nose forward and AMBER (the lens IS the pod's nose, as on a wingtip), its tail
// chrome; at the headlamps' height (lampIn: the inlets' centre, else lampY over the axis) less blinkY. Absent = none.
function buildBlinkers(group,mats){
  if(!(P.blinkOn>0)) return;
  const ze=zEnd(), len=0.13, wide=0.05, high=0.032, NOSE=0.34;
  const pr=(P.lampIn>0&&(P.apMode===2||P.apMode===3))?apertureList().slice(P.apMode===3?1:0):null;
  const yT=(pr&&pr.length===2?pr[0].cy:spineY(ze)+P.lampY)-(P.blinkY||0);
  const zc=ze-0.05-len*(1-NOSE)*0.15;                         // the widest station, the nose just short of the face
  const lens=(typeof MATLIB !== 'undefined' ? MATLIB : require('../src/viewer/matlib.js')).make(THREE, 'std', {color:new THREE.Color(0xff9a1a).multiplyScalar(0.45),emissive:0xff8a12,emissiveIntensity:0.6,roughness:0.2,metalness:0,side:THREE.DoubleSide},'aircraft / cowl / blinker lens');   // (PERF-TRACE: the owner, MATLIB's 4th argument)
  lens.userData.aeroskin=1;
  const tailM=mats.steel||mats.skin;
  const f=u=>u<=NOSE?Math.sqrt(Math.max(0,1-Math.pow((NOSE-u)/NOSE,2))):Math.pow(Math.max(0,(1-u)/(1-NOSE)),0.72);
  for(const sg of [1,-1]){
    // the bonnet's side at that height: the section's own point, scanned over the near half
    let best=null;
    for(let k=-40;k<=40;k++){ const th=(sg>0?0:Math.PI)+k/40*Math.PI/2*(sg>0?1:-1), q=surfPoint(th,zc);
      if(best==null||Math.abs(q[1]-yT)<Math.abs(best[1]-yT)) best=q; }
    const cx=best[0], cy=best[1];
    for(const [u0,u1,m] of [[0,NOSE,lens],[NOSE,1,tailM]]){
      const pos=[], idx=[], R2=10, S2=14;
      for(let j=0;j<=R2;j++){ const uu=0.5*(1-Math.cos(Math.PI*j/R2)), u=u0+(u1-u0)*uu, k=Math.max(f(u),1e-3), t=(u-NOSE)*len;
        for(let i=0;i<S2;i++){ const th=2*Math.PI*i/S2;
          // along -z (nose forward), up = out of the side (x), the width up the bonnet (y); half the pod sunk in the skin
          pos.push(cx+sg*(Math.sin(th)*high*k), cy+Math.cos(th)*wide/2*k, zc-t); } }
      for(let j=0;j<R2;j++) for(let i=0;i<S2;i++){ const i2=(i+1)%S2, a0=j*S2+i, a1=j*S2+i2, b0=(j+1)*S2+i, b1=(j+1)*S2+i2;
        if(sg>0) idx.push(a0,b0,a1,a1,b0,b1); else idx.push(a0,a1,b0,a1,b1,b0); }
      const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals();
      const mm=new THREE.Mesh(g,m); mm.name='cowlLamp'; group.add(mm);
    }
  }
}
function buildCap(group,mats){
  if(!(P.capOn>0)) return;
  const z=zEnd()-Math.max(0.01,P.capBack);
  const [x,y]=surfPoint(Math.PI/2,z);
  const r=Math.max(0.01,P.capR), m=mats.steel||mats.skin;
  const neck=new THREE.Mesh(new THREE.CylinderGeometry(r*0.7,r*0.8,r*0.6,20),m); neck.position.set(0,y+r*0.25,z);
  const cap=new THREE.Mesh(new THREE.CylinderGeometry(r,r,r*0.55,24),m); cap.position.set(0,y+r*0.75,z);
  const dome=new THREE.Mesh(new THREE.SphereGeometry(r*0.85,20,10,0,TAU,0,Math.PI/2),m); dome.position.set(0,y+r*1.0,z);
  for(const q of [neck,cap,dome]){ q.name='cowlCap'; group.add(q); }
}
function buildGills(group,mats){
  if(!(P.gillOn>0)) return;
  const F=gillsFit(); if(!F.ok) return;
  const d=clamp(P.detail,0.35,2), V2=(x,y)=>new THREE.Vector2(x,y);
  const L=F.L, H=F.H, hT=Math.max(0.0015,P.gillT), N=Math.max(2,Math.round(P.gillN));
  // the panel's outline (s along, t round), a rounded rectangle
  const rc=0.18*Math.min(L,H), NC=Math.max(3,Math.round(5*d));
  const rrect=(hx,hy,rr)=>{const pts=[];
    for(const [cx,cy,a0] of [[hx-rr,hy-rr,0],[-hx+rr,hy-rr,Math.PI/2],[-hx+rr,-hy+rr,Math.PI],[hx-rr,-hy+rr,1.5*Math.PI]])
      for(let k=0;k<=NC;k++){const a=a0+k/NC*Math.PI/2; pts.push(V2(cx+rr*Math.cos(a),cy+rr*Math.sin(a)));}
    return pts;};
  const outline=rrect(L/2,H/2,rc);
  // the slots: N stadiums, slanted - the top leaning AFT (s negative) by gillSlant
  const al=P.gillSlant*DEG, ax=[-Math.sin(al),Math.cos(al)], px=[Math.cos(al),Math.sin(al)];   // along the slot / across it (forward)
  const mS=0.16*H, usable=L-2*mS-Math.abs(Math.tan(al))*(H-2*mS);
  const pitch=Math.max(0.01,usable/N), ws=0.55*pitch, ls=Math.max(0.02,(H-2*mS)/Math.cos(al)*0.92);
  const slots=[];
  for(let i=0;i<N;i++){
    const c=[-usable/2+pitch*(i+0.5),0];
    const pts=[], NE=Math.max(4,Math.round(6*d)), rr=ws/2, hl=ls/2-rr;
    for(const sg of [1,-1]) for(let k=0;k<=NE;k++){
      const a=(sg>0?-Math.PI/2:Math.PI/2)+k/NE*Math.PI;          // a half-circle at each end
      const aU=sg*hl+rr*Math.cos(a), cU=rr*Math.sin(a);         // along / across in the slot frame
      pts.push(V2(c[0]+ax[0]*aU+px[0]*cU, c[1]+ax[1]*aU+px[1]*cU));
    }
    slots.push({c, pts, hl, rr});
  }
  for(const side of [1,-1]){
    // (s,t,h) -> the scene: t is arc length round the section; the left side mirrors theta, not s
    // every mapped vertex also records the skin's outward normal under it: each triangle is then wound against it
    // (the panel faces out, the hood's shell faces out, a wall faces into its slot) whatever side it is on
    let NRM=[];
    const map=(sv,tv,h)=>{
      const th=F.thc+tv/F.rad, thS=side>0?th:Math.PI-th, z=F.zc+sv;
      const p=surfPoint(thS,z), n=cowlNormalAt(thS,z);
      NRM.push(n);
      return [p[0]+n[0]*h, p[1]+n[1]*h, z+n[2]*h];
    };
    const meshOf=(pos,idx,mat,flipIn)=>{
      const nr=NRM; NRM=[];
      for(let t=0;t<idx.length;t+=3){
        const a=idx[t],b=idx[t+1],c=idx[t+2];
        const ux=pos[3*b]-pos[3*a], uy=pos[3*b+1]-pos[3*a+1], uz=pos[3*b+2]-pos[3*a+2];
        const vx=pos[3*c]-pos[3*a], vy=pos[3*c+1]-pos[3*a+1], vz=pos[3*c+2]-pos[3*a+2];
        const gx=uy*vz-uz*vy, gy=uz*vx-ux*vz, gz=ux*vy-uy*vx;
        const na=nr[a]||[0,0,0], nb=nr[b]||na, nc=nr[c]||na;
        const dot=gx*(na[0]+nb[0]+nc[0])+gy*(na[1]+nb[1]+nc[1])+gz*(na[2]+nb[2]+nc[2]);
        if((dot<0)!==!!flipIn){ idx[t+1]=c; idx[t+2]=b; }
      }
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals();
      const m=new THREE.Mesh(g,mat); m.name='cowlGills'; group.add(m); return m;};
    // the face: one polygon, the slots its holes
    {
      const holes=slots.map(o=>o.pts.slice().reverse());
      const tri=THREE.ShapeUtils.triangulateShape(outline, holes);
      const all=outline.concat(...holes), pos=[], idx=[];
      for(const v of all){const q=map(v.x,v.y,hT); pos.push(q[0],q[1],q[2]);}
      for(const t of tri){ if(side>0) idx.push(t[0],t[1],t[2]); else idx.push(t[0],t[2],t[1]); }
      meshOf(pos,idx,mats.skin);
    }
    // the border: a rounded chamfer from the face down into the skin
    {
      const grow=(pts,g)=>{ // offset an outline outward by g (it is convex)
        const n=pts.length; return pts.map((v,i)=>{const a=pts[(i-1+n)%n], b=pts[(i+1)%n];
          let nx=b.y-a.y, ny=-(b.x-a.x); const l=Math.hypot(nx,ny)||1; nx/=l; ny/=l;
          if(nx*v.x+ny*v.y<0){nx=-nx;ny=-ny;} return V2(v.x+nx*g,v.y+ny*g);});};
      const rings=[[outline,hT],[grow(outline,hT*0.55),hT*0.55],[grow(outline,hT*1.25),-0.0005]];
      const n=outline.length, pos=[], idx=[];
      for(const [pts,h] of rings) for(const v of pts){const q=map(v.x,v.y,h); pos.push(q[0],q[1],q[2]);}
      for(let r=0;r<rings.length-1;r++) for(let j=0;j<n;j++){
        const a=r*n+j, b=r*n+(j+1)%n, c=(r+1)*n+(j+1)%n, e=(r+1)*n+j;
        if(side>0) idx.push(a,e,c,a,c,b); else idx.push(a,c,e,a,b,c);
      }
      meshOf(pos,idx,mats.skin);
    }
    // each slot: its wall down to a dark floor just off the skin; its hood over the forward edge, open aft
    for(const o of slots){
      const n=o.pts.length, pos=[], idx=[];
      for(const h of [hT,0.0008]) for(const v of o.pts){const q=map(v.x,v.y,h); pos.push(q[0],q[1],q[2]);}
      for(let j=0;j<n;j++){const a=j,b=(j+1)%n,c=n+(j+1)%n,e=n+j; idx.push(a,b,c,a,c,e);}
      const cen=map(o.c[0],o.c[1],0.0008), base=pos.length/3; pos.push(cen[0],cen[1],cen[2]);
      for(let j=0;j<n;j++) idx.push(base,n+j,n+(j+1)%n);
      meshOf(pos,idx,innerMat(mats));
      // the hood: across u from the forward edge (height 0) to its lip (gillLip), 70 % of the slot's width; along the
      // slot's straight part, with the end cheeks closed down to the face
      const NA=Math.max(6,Math.round(10*d)), NU=Math.max(5,Math.round(7*d));
      const hp=[], lipH=Math.max(0.003,P.gillLip), cov=0.6*2*o.rr;
      for(let i=0;i<=NA;i++){const aU=-o.hl+2*o.hl*i/NA;
        for(let k=0;k<=NU;k++){const u=k/NU, cU=o.rr-u*cov, hh=hT+lipH*Math.sin(u*Math.PI/2);
          hp.push([o.c[0]+ax[0]*aU+px[0]*cU, o.c[1]+ax[1]*aU+px[1]*cU, hh]);}}
      const hpos=[], hidx=[];
      for(const [a,b,h] of hp){const q=map(a,b,h); hpos.push(q[0],q[1],q[2]);}
      const W=NU+1;
      for(let i=0;i<NA;i++) for(let k=0;k<NU;k++){const a=i*W+k,b=a+1,c=a+W+1,e=a+W;
        if(side>0) hidx.push(a,b,c,a,c,e); else hidx.push(a,c,b,a,e,c);}
      // the cheeks: each end of the hood closed down to the face (a fan from the forward edge's foot)
      for(const i of [0,NA]){
        const foot=hpos.length/3, fp=hp[i*W];
        for(let k=0;k<=NU;k++){const q=map(hp[i*W+k][0],hp[i*W+k][1],hT); hpos.push(q[0],q[1],q[2]);}
        for(let k=0;k<NU;k++){const top=i*W+k, top2=top+1, bot=foot+k, bot2=foot+k+1;
          hidx.push(top,top2,bot2,top,bot2,bot);}
      }
      meshOf(hpos,hidx,mats.skin);
    }
  }
}

/* one camloc: a shallow disc standing proud of the skin, with a slot in it.
   The slot is what makes it read as a fastener rather than a rivet, and it is
   two triangles. */
function camlocInto(pos,idx,th,z,r,rise){
  const p=surfPoint(th,z), n=cowlNormalAt(th,z);
  const c=[p[0],p[1],z];
  const t=[-n[1],n[0],0], L0=Math.hypot(t[0],t[1])||1;
  const e1=[t[0]/L0,t[1]/L0,0];
  const e2=[n[1]*e1[2]-n[2]*e1[1],n[2]*e1[0]-n[0]*e1[2],n[0]*e1[1]-n[1]*e1[0]];
  const SEG=10, base=pos.length/3;
  const at=(k,rr,h)=>{
    const a=2*Math.PI*k/SEG,cs=Math.cos(a),sn=Math.sin(a);
    pos.push(c[0]+e1[0]*cs*rr+e2[0]*sn*rr+n[0]*h,
             c[1]+e1[1]*cs*rr+e2[1]*sn*rr+n[1]*h,
             c[2]+e1[2]*cs*rr+e2[2]*sn*rr+n[2]*h);
  };
  for(let k=0;k<SEG;k++) at(k,r,0);
  for(let k=0;k<SEG;k++) at(k,r*0.92,rise);
  const ctr=pos.length/3;
  pos.push(c[0]+n[0]*rise,c[1]+n[1]*rise,c[2]+n[2]*rise);
  for(let k=0;k<SEG;k++){
    const j=(k+1)%SEG;
    idx.push(base+k,base+j,base+SEG+j, base+k,base+SEG+j,base+SEG+k);
    idx.push(base+SEG+k,base+SEG+j,ctr);
  }
}
/* THE HEAD CYLINDERS AS THEIR OWN MESHES (the user, 15 Nov: "it's really more 2 joined meshes and a little joining
   filet"). The cowl's skin is left as it is drawn; each cylinder is a clean body of revolution about its own axis (rings
   from the sunk tail to the round front cap); where it passes through the skin, a ROLLING-BALL FILLET of radius
   cylBlend joins the two: along the crossing line, the ball touching both surfaces, its arc from the cowl's tangent point
   to the cylinder's - a small concave strip that hides the knife edge. */
function cylAxisAt(z,sg){ const a=+P.cylAz*DEG, off=cylOffAt(z), cy=spineY(z); return [sg*Math.cos(a)*off, cy+Math.sin(a)*off]; }
// (the front may run ahead of the cowl's face - the Carbon Cub's cheek fronts reach the spinner's base; 0.6 m at most)
function cylSpan(){ const ze=zEnd(); return [Math.max(0.002,+P.cylZ0-(+P.cylTail)), Math.min(ze+0.6,+P.cylZ1+(+P.cylNose))]; }
function buildCylinders(group,mats){
  if(!(+P.cylOn>0)||!(+P.cylR>0)) return;
  const d=clamp(P.detail,0.35,2), NA=Math.max(48,Math.round(96*d)), NZ=Math.max(24,Math.round(72*d));
  const [zT,zN]=cylSpan();
  // stations: cosine-spaced, dense at the cap and at the tail
  const zs=[]; for(let i=0;i<=NZ;i++){ const u=0.5-0.5*Math.cos(Math.PI*i/NZ); zs.push(zT+(zN-zT)*u); }
  for(const sg of [1,-1]){
    const pos=[], idx=[];
    for(const z of zs){ const R=cylRad(z), A=cylAxisAt(z,sg);
      for(let j=0;j<NA;j++){ const q=cylShape(j/NA*TAU); pos.push(A[0]+R*q[0], A[1]+R*q[1], z); } }
    for(let i=0;i<zs.length-1;i++) for(let j=0;j<NA;j++){
      const a=i*NA+j, b=i*NA+(j+1)%NA, c=(i+1)*NA+(j+1)%NA, e=(i+1)*NA+j;
      idx.push(a,b,c, a,c,e);
    }
    // the tail's end disc (inside the skin, closed all the same)
    const base=pos.length/3, A0=cylAxisAt(zs[0],sg); pos.push(A0[0],A0[1],zs[0]);
    for(let j=0;j<NA;j++) idx.push(base,(j+1)%NA,j);
    // THE FRONT, where the spindle is cut at cylFront x R: an INLET (cylInlet 1 - the Carbon Cub's: a rolled lip, a duct
    // into the cylinder, its back wall in the shell's dark) or a plain disc
    const zF=zs[zs.length-1], RF=cylRad(zF-1e-6), AF=cylAxisAt(zF,sg);
    if(+P.cylProfile>0&&RF>0.005){
      if(+P.cylInlet>0){
        // THE DUCT'S ROWS (the user, 16 Nov: "I also need controls for the inside duct part"): its lip's thickness
        // (cylLipT x the front radius), its depth (cylDuctLen x it), the back's size (cylDuctEnd x the throat) and the back
        // wall (cylDuctBack 0 = open); absent = the first cut's 0.12 / 0.8 / 0.92 / closed
        const lipK=P.cylLipT!=null?clamp(+P.cylLipT,0.03,0.35):0.12, dK=P.cylDuctLen!=null?clamp(+P.cylDuctLen,0.1,4):0.8;
        const eK=P.cylDuctEnd!=null?clamp(+P.cylDuctEnd,0.2,1.2):0.92;
        const lipT=Math.min(0.35*RF,Math.max(0.006,lipK*RF)), ri=RF-lipT, dl=Math.max(0.04,dK*RF), NL=6;
        const ring=(r,z)=>{ const o=[]; for(let j=0;j<NA;j++){ const q=cylShape(j/NA*TAU); o.push([AF[0]+r*q[0],AF[1]+r*q[1],z]); } return o; };
        // the lip: a half-roll from the outer skin at zF over to the inner radius, bulging forward by lipT
        const rings=[];
        for(let k=0;k<=NL;k++){ const a=k/NL*Math.PI, r=ri+lipT*0.5+0.5*lipT*Math.cos(a), z=zF+0.5*lipT*Math.sin(a); rings.push(ring(r,z)); }
        const b0=pos.length/3; for(const rg of rings) for(const q of rg) pos.push(q[0],q[1],q[2]);
        for(let k=0;k<NL;k++) for(let j=0;j<NA;j++){ const a=b0+k*NA+j, b=b0+k*NA+(j+1)%NA, c=b0+(k+1)*NA+(j+1)%NA, e=b0+(k+1)*NA+j; idx.push(a,b,c, a,c,e); }
        const g2=new THREE.BufferGeometry();
        const ip=[], ii=[];
        // the duct (inner wall, facing in) and its back wall, dark
        const d0=ring(ri,zF), d1=ring(ri*eK,zF-dl);
        for(const q of d0) ip.push(q[0],q[1],q[2]); for(const q of d1) ip.push(q[0],q[1],q[2]);
        for(let j=0;j<NA;j++){ const a=j, b=(j+1)%NA, c=NA+(j+1)%NA, e=NA+j; ii.push(a,b,c, a,c,e); }   // (facing the axis)
        if(!(P.cylDuctBack!=null&&+P.cylDuctBack===0)){ const cb=ip.length/3; ip.push(AF[0],AF[1],zF-dl);
          for(let j=0;j<NA;j++) ii.push(cb,NA+j,NA+(j+1)%NA); }
        g2.setAttribute('position',new THREE.Float32BufferAttribute(ip,3)); g2.setIndex(ii); g2.computeVertexNormals();
        // (the user, 16 Nov: "a big black stuff hiding everything": the duct and its back wall in the shell's matte black,
        // not the cowl's inside, which a livery paints)
        const md=new THREE.Mesh(g2,mats.dark||innerMat(mats)); md.name='cowlCylInlet'; group.add(md);
      } else {
        const cf=pos.length/3; pos.push(AF[0],AF[1],zF);
        for(let j=0;j<NA;j++) idx.push(cf,(zs.length-1)*NA+j,(zs.length-1)*NA+(j+1)%NA);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals();
    const m=new THREE.Mesh(g,mats.skin); m.name='cowlCylinder'; group.add(m);
  }
  buildCylFillet(group,mats);
}
/* THE CYLINDERS AND THE COWL CUT EACH OTHER (the user, 16 Nov: "The cylinder need to cut the cowl where they meet, and
   vice-versa. I don't absolutely need closed geometry, but I don't want to see yellow stuff in these inlets"): a pass over
   the finished shell (its inner twins too). A cowl triangle whose centroid lies inside a cylinder goes (the skin that
   crossed the inlet's duct, the fasteners under the cylinder); a cylinder triangle whose centroid lies inside the cowl's
   own outline goes (the inboard half, the sunk tail's disc). The fillet and the duct are kept whole. Not closed: the
   triangles that straddle the meeting line stay, under the fillet. */
function cutCylJoin(root){
  if(!(+P.cylOn>0)||!(+P.cylR>0)||!root) return;
  const [zT,zN]=cylSpan(), ze=zEnd(), EPS=0.0015, NO=360, ZQ=0.004, OL=new Map();
  const outline=z=>{ const kz=Math.round(z/ZQ); let o=OL.get(kz); if(o) return o;
    const zz=kz*ZQ, cy=spineY(zz), r=new Float64Array(NO);
    for(let i=0;i<NO*2;i++){ const p=surfPoint(i/(NO*2)*TAU,zz), a=Math.atan2(p[1]-cy,p[0]), k=((Math.round(a/TAU*NO)%NO)+NO)%NO; r[k]=Math.max(r[k],Math.hypot(p[0],p[1]-cy)); }
    for(let k=0;k<NO;k++) if(!r[k]){ let a=0,b=0; for(let q=1;q<12&&!a;q++) a=r[(k-q+NO)%NO]; for(let q=1;q<12&&!b;q++) b=r[(k+q)%NO]; r[k]=Math.min(a||b,b||a); }
    o={cy,at:ph=>{ const f=((ph/TAU*NO)%NO+NO)%NO, k0=Math.floor(f), k1=(k0+1)%NO, t=f-k0; return r[k0]*(1-t)+r[k1]*t; }};
    OL.set(kz,o); return o; };
  const inCyl=(x,y,z)=>{ if(z<zT||z>zN) return false; const R=cylRad(z); if(!(R>EPS)) return false;
    for(const sg of [1,-1]){ const A=cylAxisAt(z,sg); if(cylNorm(x-A[0],y-A[1])<R-EPS) return true; } return false; };
  const inCowl=(x,y,z)=>{ if(z<=0.002||z>=ze-0.002) return false; const o=outline(z), dy=y-o.cy;
    return Math.hypot(x,dy)<o.at(Math.atan2(dy,x))-EPS; };
  root.updateMatrixWorld(true);
  const inv=new THREE.Matrix4().copy(root.matrixWorld).invert(), v=new THREE.Vector3();
  const meshes=[]; root.traverse(o=>{ if(o.isMesh&&o.geometry&&o.geometry.attributes.position) meshes.push(o); });
  for(const o of meshes){
    const nm=o.name||'';
    if(nm==='cowlCylFillet'||nm==='cowlCylInlet') continue;
    const test=/^cowlCyl/.test(nm)?inCowl:inCyl;
    const m=new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld), g=o.geometry, pa=g.attributes.position, ix=g.index;
    const corner=t=>ix?ix.getX(t):t, nT=Math.floor((ix?ix.count:pa.count)/3);
    const keep=new Uint8Array(nT); let gone=0;
    for(let t=0;t<nT;t++){ let cx=0,cy=0,cz=0; for(let c=0;c<3;c++){ v.fromBufferAttribute(pa,corner(3*t+c)).applyMatrix4(m); cx+=v.x; cy+=v.y; cz+=v.z; }
      keep[t]=test(cx/3,cy/3,cz/3)?0:1; if(!keep[t]) gone++; }
    if(!gone) continue;
    // the groups (a multi-material mesh) keep their ranges: a triangle's group is the one whose range holds it
    const grs=g.groups&&g.groups.length?g.groups:[{start:0,count:nT*3,materialIndex:0}], ng=[];
    if(ix){ const out=[];
      for(const gr of grs){ const s0=out.length; for(let t=gr.start/3;t<(gr.start+gr.count)/3;t++) if(keep[t]) out.push(ix.getX(3*t),ix.getX(3*t+1),ix.getX(3*t+2)); if(out.length>s0) ng.push({start:s0,count:out.length-s0,materialIndex:gr.materialIndex}); }
      g.setIndex(out);
    } else {
      const attrs=Object.keys(g.attributes), outA={}; for(const a of attrs) outA[a]=[];
      for(const gr of grs){ const s0=outA.position.length/3;
        for(let t=gr.start/3;t<(gr.start+gr.count)/3;t++) if(keep[t]) for(const a of attrs){ const A=g.attributes[a], n=A.itemSize; for(let c=0;c<3;c++) for(let q=0;q<n;q++) outA[a].push(A.array[(3*t+c)*n+q]); }
        const n1=outA.position.length/3; if(n1>s0) ng.push({start:s0,count:n1-s0,materialIndex:gr.materialIndex}); }
      for(const a of attrs) g.setAttribute(a,new THREE.Float32BufferAttribute(outA[a],g.attributes[a].itemSize));
    }
    if(g.groups&&g.groups.length){ g.clearGroups(); for(const gr of ng) g.addGroup(gr.start,gr.count,gr.materialIndex); }
    o.userData.cylCut=gone;
  }
}
function buildCylFillet(group,mats){
  const rf=Math.max(0,+P.cylBlend||0); if(!(rf>0)) return;
  const d=clamp(P.detail,0.35,2), NZ=Math.max(40,Math.round(120*d)), NT=6, NP=360, NO=720;
  const [zT,zN]=cylSpan();
  // the cowl's own outline about the spine at z, as a polar table (the probes' recipe)
  const outline=z=>{ const cy=spineY(z), r=new Float64Array(NO);
    for(let i=0;i<NO*2;i++){ const p=surfPoint(i/(NO*2)*TAU,z), a=Math.atan2(p[1]-cy,p[0]), k=((Math.round(a/TAU*NO)%NO)+NO)%NO; r[k]=Math.max(r[k],Math.hypot(p[0],p[1]-cy)); }
    for(let pass=0;pass<3;pass++) for(let k=0;k<NO;k++) if(!r[k]){ let a=0,b=0; for(let q=1;q<12&&!a;q++) a=r[(k-q+NO)%NO]; for(let q=1;q<12&&!b;q++) b=r[(k+q)%NO]; r[k]=Math.min(a||b,b||a); }
    const at=ph=>{ const f=((ph/TAU*NO)%NO+NO)%NO, k0=Math.floor(f), k1=(k0+1)%NO, t=f-k0; return r[k0]*(1-t)+r[k1]*t; };
    return {cy,at}; };
  const nrm=v=>{ const L=Math.hypot(v[0],v[1],v[2])||1; return [v[0]/L,v[1]/L,v[2]/L]; };
  const dz=Math.max(0.004,(zN-zT)/NZ);
  for(const sg of [1,-1]){
    const runs={up:[],dn:[]};
    for(let i=0;i<=NZ;i++){
      const z=zT+(zN-zT)*i/NZ, R=cylRad(z); if(!(R>1e-3)||z>zEnd()-0.004){ runs.up.push(null); runs.dn.push(null); continue; }
      const O0=outline(z), Om=outline(Math.max(0,z-dz)), Op=outline(z+dz), A=cylAxisAt(z,sg), cy=O0.cy;
      const fpsi=ps=>{ const q=cylShape(ps), x=A[0]+R*q[0], y=A[1]+R*q[1]; return Math.hypot(x,y-cy)-O0.at(Math.atan2(y-cy,x)); };
      const cross=[];
      let f0=fpsi(0);
      for(let j=1;j<=NP;j++){ const ps=j/NP*TAU, f1=fpsi(ps);
        if((f0<0)!==(f1<0)){ let lo=(j-1)/NP*TAU, hi=ps; for(let q=0;q<30;q++){ const mid=0.5*(lo+hi); if((fpsi(lo)<0)===(fpsi(mid)<0)) lo=mid; else hi=mid; } cross.push(0.5*(lo+hi)); }
        f0=f1; }
      let up=null, dn=null;
      for(const ps of cross){
        const qC=cylShape(ps), C=[A[0]+R*qC[0], A[1]+R*qC[1], z];
        // the cylinder's normal, numerically off its own surface (its section, radius and axis all vary)
        const S2=(p2,z2)=>{ const r2=cylRad(z2), A2=cylAxisAt(z2,sg), q2=cylShape(p2); return [A2[0]+r2*q2[0], A2[1]+r2*q2[1], z2]; };
        const sa=S2(ps-0.01,z), sb=S2(ps+0.01,z), sm=S2(ps,Math.max(zT,z-dz)), sp=S2(ps,Math.min(zN,z+dz));
        const tA=[sb[0]-sa[0],sb[1]-sa[1],0], tB=[sp[0]-sm[0],sp[1]-sm[1],sp[2]-sm[2]];
        let n2=nrm([tA[1]*tB[2]-tA[2]*tB[1], tA[2]*tB[0]-tA[0]*tB[2], tA[0]*tB[1]-tA[1]*tB[0]]);
        if(n2[0]*(C[0]-A[0])+n2[1]*(C[1]-A[1])<0) n2=[-n2[0],-n2[1],-n2[2]];
        // the cowl's normal at C: the outline's own (in the section) and its slope along z
        const ph=Math.atan2(C[1]-cy,C[0]), e=0.01, ra=O0.at(ph-e), rb=O0.at(ph+e);
        const pa=[Math.cos(ph-e)*ra,Math.sin(ph-e)*ra], pb=[Math.cos(ph+e)*rb,Math.sin(ph+e)*rb];
        let tx=pb[0]-pa[0], ty=pb[1]-pa[1]; let nx=ty, ny=-tx; if(nx*Math.cos(ph)+ny*Math.sin(ph)<0){ nx=-nx; ny=-ny; }
        const Lt=Math.hypot(nx,ny)||1; nx/=Lt; ny/=Lt;
        const drz=(Op.at(ph)-Om.at(ph))/(2*dz);
        const n1=nrm([nx, ny, -drz]);
        const cdot=n1[0]*n2[0]+n1[1]*n2[1]+n1[2]*n2[2];
        if(cdot<-0.9) continue;
        const k=rf/(1+cdot), O=[C[0]+k*(n1[0]+n2[0]), C[1]+k*(n1[1]+n2[1]), C[2]+k*(n1[2]+n2[2])];
        const ang=Math.acos(clamp(cdot,-1,1)), arc=[];
        for(let t=0;t<=NT;t++){ const u=t/NT;
          let v; if(ang<1e-4) v=n1; else { const s1=Math.sin((1-u)*ang)/Math.sin(ang), s2=Math.sin(u*ang)/Math.sin(ang); v=[s1*n1[0]+s2*n2[0], s1*n1[1]+s2*n2[1], s1*n1[2]+s2*n2[2]]; }
          arc.push([O[0]-rf*v[0], O[1]-rf*v[1], O[2]-rf*v[2]]); }
        const rec={arc, n:nrm([n1[0]+n2[0],n1[1]+n2[1],n1[2]+n2[2]])};
        if(C[1]>=A[1]) up=rec; else dn=rec;
      }
      runs.up.push(up); runs.dn.push(dn);
    }
    for(const key of ['up','dn']){
      const L=runs[key], pos=[], idx=[], nrmRec=[];
      let prev=-1;
      for(let i=0;i<L.length;i++){
        const r=L[i]; if(!r){ prev=-1; continue; }
        const base=pos.length/3; for(const q of r.arc){ pos.push(q[0],q[1],q[2]); nrmRec.push(r.n); }
        if(prev>=0) for(let t=0;t<NT;t++){ const a=prev+t, b=prev+t+1, c=base+t+1, e=base+t; idx.push(a,b,c, a,c,e); }
        prev=base;
      }
      if(!idx.length) continue;
      // each triangle faces out of the corner it rounds (away from the ball's centre side's opposite)
      for(let t=0;t<idx.length;t+=3){ const a=idx[t],b=idx[t+1],c=idx[t+2];
        const ux=pos[3*b]-pos[3*a], uy=pos[3*b+1]-pos[3*a+1], uz=pos[3*b+2]-pos[3*a+2], vx=pos[3*c]-pos[3*a], vy=pos[3*c+1]-pos[3*a+1], vz=pos[3*c+2]-pos[3*a+2];
        const gx=uy*vz-uz*vy, gy=uz*vx-ux*vz, gz=ux*vy-uy*vx, n=nrmRec[a];
        if(gx*n[0]+gy*n[1]+gz*n[2]<0){ idx[t+1]=c; idx[t+2]=b; } }
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals();
      const m=new THREE.Mesh(g,mats.skin); m.name='cowlCylFillet'; group.add(m);
    }
  }
}
function buildDetail(group,mats){
  const ze=zEnd(), d=clamp(P.detail,0.35,2);
  /* ---- THE PARTING LINE, along the waist ------------------------------
     Where the two halves come apart. It is a NARROW DARK STRIP rather than a
     modelled gap: a real parting line is a 2 mm shadow, and geometry that
     thin is worse than a strip at every distance the cowl is ever seen from. */
  /* ...AND IT ENDS AT THE PANEL JOINT (G213, the user: "the parting line
     should stop at the seam between the face and the body"). The nose bowl
     is one piece: the halves that part along this line are the barrel
     panels, so the line runs from the firewall to the aft edge of the joint
     — a step's set-in edge, a groove's aft shoulder — and no further. With
     no joint drawn the line runs the whole length, as it always did. */
  const zP=(()=>{
    if(!P.seamOn) return ze;
    const w=Math.max(P.seamWidth,5e-4), z0=clamp(P.seamPos,0,1)*ze;
    return clamp(z0-(P.seamType===0?w:w*0.5),ze*0.05,ze);
  })();
  if(P.partOn){
    const th0=P.partY*Math.PI*0.5;                 // 0 = the waist, +-1 = pole
    const NZ=Math.max(6,Math.round(22*d)), w=Math.max(0.0015,P.partW);
    // ...and it starts on the SKIN, not in the lip's fold: `surfPoint` still
    // answers below `aftStart`, but the surface down there is the lip, which
    // is up to `fwLipRise` proud of it — so a strip laid on the bare section
    // would sink into the lap it is supposed to run over.
    const zL=aftStart();
    for(const sgn of [1,-1]){
      const rings=[];
      for(let i=0;i<=NZ;i++){
        const z=lerp(zL,zP,i/NZ);
        const row=[];
        let ok=true;
        for(const o of [-w,w]){
          let th;
          if(P.partLevel){ const t=partThAtY(partLevelY()+o,z); if(t==null){ ok=false; break; } th=sgn>0?t:Math.PI-t; }
          // THE GROOVE IS A WIDTH IN METRES IN BOTH MODES (PROPER-COWLS, the user, 8 Nov: "it still shows the issue
          // with the horizontal cuts ... make sure that you apply the fix everywhere"): +-partW of the section's own
          // parameter opened to centimetres where a boxy section turns fast in it (the black wedge); now the offset
          // is partW over the surface's own arc per radian at that station - the line keeps its path, the groove
          // its width
          else if(!P.partArc) th=sgn>0?(th0+o):(Math.PI-th0-o);     // (the saved builds' groove, ABSENT_AT partArc 0)
          else { const e=1e-3, a=surfPoint(th0-e,z), b=surfPoint(th0+e,z);
                 const arc=Math.max(1e-3,Math.hypot(b[0]-a[0],b[1]-a[1])/(2*e)), dth=o/arc;
                 th=sgn>0?(th0+dth):(Math.PI-th0-dth); }
          const p=surfPoint(th,z), n=cowlNormalAt(th,z);
          row.push(new THREE.Vector3(p[0]+n[0]*0.0006,p[1]+n[1]*0.0006,
                                     z+n[2]*0.0006));
        }
        if(!ok) break;                             // (level: the skin no longer reaches the line's height)
        rings.push(row);
      }
      const pos=[],idx=[];
      for(const r of rings) for(const v of r) pos.push(v.x,v.y,v.z);
      for(let i=0;i<rings.length-1;i++){
        const a=i*2,b=i*2+1,c=(i+1)*2+1,e=(i+1)*2;
        idx.push(a,b,c,a,c,e);
      }
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      g.setIndex(idx); g.computeVertexNormals();
      group.add(new THREE.Mesh(g,mats.dark));
    }
  }
  /* ---- THE FASTENERS -------------------------------------------------
     Two rows, and both are where a real cowl has them: round the AFT EDGE,
     which is the row that carries the whole panel onto the firewall, and
     along the PARTING LINE, which holds the halves to each other. */
  if(P.fastOn){
    const pos=[],idx=[], r=Math.max(0.004,P.fastD*0.5), pitch=Math.max(0.04,P.fastPitch);
    // the aft edge: pitch measured round the section's own girth
    {
      // clear of the lip: a camloc half-buried in the fold reads as a dent
      const zA=Math.max(Math.min(ze*0.06,0.02),aftStart()+r*1.2);
      let girth=0; const NG=64;
      let prev=surfPoint(0,zA);
      for(let k=1;k<=NG;k++){
        const p=surfPoint(2*Math.PI*k/NG,zA);
        girth+=Math.hypot(p[0]-prev[0],p[1]-prev[1]); prev=p;
      }
      const n=Math.max(6,Math.round(girth/pitch));
      for(let k=0;k<n;k++) camlocInto(pos,idx,2*Math.PI*k/n,zA,r,r*0.35);
    }
    // and along the split line, both flanks — as far as the line goes
    if(P.partOn){
      const n=Math.max(2,Math.round(zP/pitch));
      for(const sgn of [1,-1])
        for(let k=1;k<=n;k++){
          const z=zP*k/(n+1), th0=partTh(z);
          if(th0==null) continue;
          camlocInto(pos,idx,sgn>0?th0:Math.PI-th0,z,r,r*0.35);
        }
    }
    if(idx.length){
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      g.setIndex(idx); g.computeVertexNormals();
      group.add(new THREE.Mesh(g,mats.steel));
    }
  }
  /* ---- THE OIL DOOR ---------------------------------------------------
     On the top deck, aft of the middle, where you can reach it standing on
     the ground. Drawn as a proud panel with its own hinge line, because that
     is what you see: the door sits a millimetre off the skin and the hinge is
     the one straight edge on it. */
  if(P.oilOn){
    /* THE OUTLINE IS A SUPERELLIPSE, and it was a rectangle by omission (user,
       2026-08-31: "the trap on the cowl is blocky, I guess it's real, but
       wouldn't that be better if it were a circle?"). There was never an
       outline OBJECT here: the door was the boundary of a tensor grid at a
       constant angular half-extent, so its shape was not a choice anybody had
       made. `oilSq` is the same 0..1 roundness the sections, the apertures and
       the scoop already speak (sqExp / superPt) — 1 a rounded rectangle, 0.5 a
       true ellipse (a CIRCLE when the two half-extents match on the surface),
       0 a diamond. Default 1, which differs from the old sharp rectangle only
       by the corner radius sqExp(1) = n:10 implies: 1 - 0.5^(1/10) = 6.7% of
       the half-size, about 4 mm on the stock 130 mm door.
       The mesh is a DISC now (a centre point and NR rings) rather than a grid,
       because a grid cannot close a round outline without collapsing its end
       rows into slivers. */
    const zc=ze*clamp(P.oilZ,0.05,0.95), hw=Math.max(0.02,P.oilW*0.5);
    const hl=Math.max(0.02,P.oilL*0.5);
    const nSq=sqExp(P.oilSq===undefined?1:P.oilSq);
    const NA=24, NR=3, rings=[];
    const p0=surfPoint(Math.PI/2,zc);
    /* THE WIDTH IS MEASURED ON THE SECTION (G213). The angular half-extent
       used to be hw over hypot(x, 1) — a radius of ONE METRE, whatever the
       cowl's — so the door came out at a third of the width its row said
       (39 mm for the stock 130 mm on a 0.3 m half-height). Bisected now
       for the angle whose arc from the deck centre spans hw on the surface
       the door is actually drawn on. */
    const halfAng=(()=>{
      let lo=0, hi=Math.PI*0.33;
      for(let i=0;i<24;i++){
        const m=(lo+hi)/2, q=surfPoint(Math.PI/2+m,zc);
        if(Math.hypot(q[0]-p0[0],q[1]-p0[1])<hw) lo=m; else hi=m;
      }
      return (lo+hi)/2;
    })();
    /* the outline in the surface's own (angle, station) parameters, then
       walked inward: one point per ring per angle, plus the centre. */
    const at=(u,v)=>{
      const th=clamp(Math.PI/2+u*halfAng,0,Math.PI);
      const z=clamp(zc+v*hl,0.002,ze-0.002);
      const q=surfPoint(th,z), n=cowlNormalAt(th,z);
      return new THREE.Vector3(q[0]+n[0]*0.0015,q[1]+n[1]*0.0015,z+n[2]*0.0015);
    };
    const edge=[];
    for(let j=0;j<NA;j++) edge.push(superPt(TAU*j/NA,1,1,nSq));
    for(let r=1;r<=NR;r++){
      const f=r/NR, row=[];
      for(let j=0;j<NA;j++) row.push(at(edge[j][0]*f, edge[j][1]*f));
      rings.push(row);
    }
    const pos=[],idx=[];
    const ctr=at(0,0); pos.push(ctr.x,ctr.y,ctr.z);          // index 0
    for(const r2 of rings) for(const v of r2) pos.push(v.x,v.y,v.z);
    for(let j=0;j<NA;j++) idx.push(0, 1+((j+1)%NA), 1+j);    // the centre fan
    for(let r=0;r<NR-1;r++) for(let j=0;j<NA;j++){
      const a=1+r*NA+j, b=1+r*NA+(j+1)%NA;
      const c=1+(r+1)*NA+(j+1)%NA, e=1+(r+1)*NA+j;
      idx.push(a,b,c,a,c,e);
    }
    /* FACING OUT (A7, 2026-09-21, the user of Screenshot 2026-09-17 192338:
       "the top trap bay is not the cowl's colour"). The fan and the rings
       above wind the disc so its normals point INTO the cowl - measured on
       the pusher's aft cowl: the door's normal (0.09, -1, 0) under a skin
       whose normal is (0, 1, 0) - so a DoubleSide skin drew it lit from the
       inside, a dark grey plate in the middle of the red. The winding is
       set from the surface's own normal at the centre, whichever way the
       parameters were walked. */
    {
      const nC=cowlNormalAt(Math.PI/2,zc);
      // the first fan triangle is (centre, ring vertex 1, ring vertex 0):
      // its normal is (v1 - c) x (v0 - c)
      const a=[pos[6]-pos[0],pos[7]-pos[1],pos[8]-pos[2]], b=[pos[3]-pos[0],pos[4]-pos[1],pos[5]-pos[2]];
      const fx=a[1]*b[2]-a[2]*b[1], fy=a[2]*b[0]-a[0]*b[2], fz=a[0]*b[1]-a[1]*b[0];
      if(fx*nC[0]+fy*nC[1]+fz*nC[2]<0)
        for(let i=0;i<idx.length;i+=3){ const t=idx[i+1]; idx[i+1]=idx[i+2]; idx[i+2]=t; }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setIndex(idx); g.computeVertexNormals();
    group.add(new THREE.Mesh(g,mats.skin));
    /* THE GAP ROUND THE DOOR (G213, the user: "the oil door is invisible, I
       can barely see a few pixels moving behind the cowl"). The panel above
       is the cowl's own skin lifted a millimetre and a half, and a panel in
       the same paint on the same surface has no outline: what says "door"
       on a real cowl is the shadow line of the gap round it. So the gap is
       drawn the way the split line is — a narrow dark strip on the skin —
       between the outline and an offset of it 2.5 mm out, in the surface's
       own (angle, station) parameters. The door itself is unchanged
       (GATE COWL measures it: first skin mesh, disc topology, roundness). */
    {
      const gw=0.0025, fu=1+gw/Math.max(hw,0.01), fv=1+gw/Math.max(hl,0.01);
      // the strip sits between the panel (1.5 mm) and the skin: 0.6 mm
      // proud like the split line, so it is never behind either
      const atH=(u,v,h)=>{
        const th=clamp(Math.PI/2+u*halfAng,0,Math.PI), z=clamp(zc+v*hl,0.002,ze-0.002);
        const q=surfPoint(th,z), n=cowlNormalAt(th,z);
        return [q[0]+n[0]*h,q[1]+n[1]*h,z+n[2]*h];
      };
      const gp=[],gi=[];
      for(let j=0;j<NA;j++){
        const e=edge[j];
        gp.push(...atH(e[0],e[1],0.0006), ...atH(e[0]*fu,e[1]*fv,0.0006));
      }
      for(let j=0;j<NA;j++){
        const a=j*2,b=j*2+1,c=((j+1)%NA)*2+1,e=((j+1)%NA)*2;
        gi.push(a,b,c,a,c,e);
      }
      const gg=new THREE.BufferGeometry();
      gg.setAttribute('position',new THREE.Float32BufferAttribute(gp,3));
      gg.setIndex(gi); gg.computeVertexNormals();
      group.add(new THREE.Mesh(gg,mats.dark));
    }
    /* THE LATCH, on the aft edge, opposite the hinge: one quarter-turn
       fastener like the camlocs, because a door with a hinge and no latch is
       a flap. Placed at 70 % of the way aft, where the outline still spans
       something (the same reasoning as the hinge below). */
    {
      const lp=[],li=[];
      camlocInto(lp,li,Math.PI/2,clamp(zc-0.70*hl,0.002,ze-0.002),0.007,0.0035);
      const gl=new THREE.BufferGeometry();
      gl.setAttribute('position',new THREE.Float32BufferAttribute(lp,3));
      gl.setIndex(li); gl.computeVertexNormals();
      group.add(new THREE.Mesh(gl,mats.steel));
    }
    /* THE HINGE, on the forward edge — and it moves INBOARD with the roundness.
       It used to be a straight chord at the door's forward extreme across the
       full angular width, which is a station where a round door has no width
       at all. It sits where the outline still spans something: 70% of the way
       forward, at that row's own half-extent. */
    const hp=[],hi=[];
    const hv=0.70;
    const hu=Math.pow(Math.max(0,1-Math.pow(hv,nSq)),1/nSq);
    const NH=Math.max(2,Math.round(NA/3));
    const hz=clamp(zc+hv*hl,0.002,ze-0.002);
    for(let j=0;j<=NH;j++){
      const th=Math.PI/2+halfAng*hu*(2*j/NH-1);
      const p=surfPoint(th,hz), n=cowlNormalAt(th,hz);
      hp.push(p[0]+n[0]*0.0022,p[1]+n[1]*0.0022,hz+n[2]*0.0022);
      hp.push(p[0]+n[0]*0.0022,p[1]+n[1]*0.0022,hz+n[2]*0.0022-0.008);
    }
    for(let j=0;j<NH;j++){
      const a=j*2,b=j*2+1,c=(j+1)*2+1,e=(j+1)*2;
      hi.push(a,b,c,a,c,e);
    }
    const gh=new THREE.BufferGeometry();
    gh.setAttribute('position',new THREE.Float32BufferAttribute(hp,3));
    gh.setIndex(hi); gh.computeVertexNormals();
    group.add(new THREE.Mesh(gh,mats.steel));
  }
}

/* ENGUNITS E1: the shell's outline at its firewall (n points round, [x, y] in the cowl's own frame) - what a nacelle that
   joins two engines back to back is lofted between (_cage_cowl.js joinNacelle) */
function fireRing(n){
  const s=sectionAtZ(0),out=[];
  for(let j=0;j<n;j++){const p=sectPt(2*Math.PI*j/n,s);out.push([p[0],s.cy+p[1]]);}
  return out;
}
/* ============================ AFT ============================ */
function buildAft(group,mats){
  const s0=sectionAtZ(0);
  if(P.aftMode===0){
    /* The fuselage is a given, not a consequence of the cowl: a constant
       section carried aft from the firewall loop. Its size comes from the
       firewall half-width and half-height and nothing else. */
    const L=Math.max(P.stubLen,1e-4);
    const a=P.aftW;
    const bT=P.aftH*P.stubDeckH, bB=P.aftH*P.stubKeelH;
    const nT=sqExp(P.stubSqTop), nB=sqExp(P.stubSqBot);
    const yw=clamp(P.stubWaist,-0.85,0.85)*P.aftH;
    const sect={a,bT,bB,nT,nB,yw};
    const NS=4, rings=[];
    for(let i=0;i<NS;i++){
      const z=-i/(NS-1)*L, ring=[];
      for(let j=0;j<AZ.length;j++){
        const th=AZ[j];
        const [x,y]=sectPt(th,sect);
        ring.push(new THREE.Vector3(x,y,z));
      }
      rings.push(ring);
    }
    // WOUND OUTWARD (G243.1): these rings march AFT, which turns loftRings'
    // fixed winding inside out relative to every forward loft on the cowl.
    // Harmless while every material was DoubleSide; the skin is one-sided now.
    group.add(new THREE.Mesh(loftRings(rings.slice().reverse(),null),mats.host));
  }else{
    // the tail cone; with the INLET (G3914) it is cut where its section has shrunk to the opening's larger axis, and
    // a rolled lip turns in to the opening, a duct runs back into the nacelle and ends on a dark face
    const NS=22,rings=[];
    const IW=P.inletOn?clamp(P.inletW,0.12,0.85):0, IH=P.inletOn?clamp(P.inletH,0.12,0.85):0;
    // (PETREL-LS: a cone holding its height - tailHold - closes in width only, so it is cut where its WIDTH reaches the
    // opening's; the lip below rolls in from the held height)
    const holdT=clamp(+P.tailHold||0,0,1), kyOf=k=>holdT>0?1-(1-k)*(1-holdT):k;
    const kc=holdT>0?IW:Math.max(IW,IH), eCut=P.inletOn?Math.pow(Math.max(0,1-kc*kc),1/2.2):1;
    const secAt=(e,k,ky)=>({a:Math.max(s0.a*k,0.012),bT:Math.max(s0.bT*(ky==null?k:ky),0.012),
      bB:Math.max(s0.bB*(ky==null?k:ky),0.012),nT:lerp(s0.nT,2,e),nB:lerp(s0.nB,2,e),
      yw:s0.yw*k*(1-e),
      // CABIN-CRAFT: the firewall's width by level, rounding out down the tail cone with the squareness
      wT:s0.wT===1?1:lerp(s0.wT,1,e),wB:s0.wB===1?1:lerp(s0.wB,1,e)});
    const ringOf=(sect,y0,z)=>AZ.map(th=>{const [x,y]=sectPt(th,sect);return new THREE.Vector3(x,y0+y,z);});
    for(let i=0;i<NS;i++){
      const e=eCut*smooth(i/(NS-1)), k=Math.sqrt(Math.max(0,1-Math.pow(e,2.2)));
      rings.push(ringOf(secAt(e,k,holdT>0?kyOf(k):null),s0.cy-P.tailDrop*e,-e*P.tailLen));   // (PETREL-LS: the height held)
    }
    if(!P.inletOn){
      group.add(new THREE.Mesh(loftRings(rings.slice().reverse(),null),mats.skin));
    }else{
      // the lip: from the cone's cut ring, rolling forward and in, to the opening (W x H of the nacelle's section,
      // its centre `inletY` x the section's height up), then the duct back into the nacelle
      const zc=-eCut*P.tailLen, yc=s0.cy-P.tailDrop*eCut+P.inletY*s0.bT, lip=Math.max(0.002,P.inletLip);
      const kOut=Math.sqrt(Math.max(0,1-Math.pow(eCut,2.2)));
      // PETREL-LS: a BAND of even width - the opening is the cut ring's own section drawn in by `inletBand` all round
      // (the same azimuths, so the lip's loops run parallel to the edge); else a fraction of the section, as before
      const band=Math.max(0,+P.inletBand||0), outer=secAt(eCut,kOut,holdT>0?kyOf(kOut):null);
      const inner=band>0?{...outer,a:Math.max(0.01,outer.a-band),bT:Math.max(0.01,outer.bT-band),bB:Math.max(0.01,outer.bB-band),
                           yw:outer.yw*Math.max(0.01,outer.a-band)/Math.max(1e-6,outer.a)}:secAt(eCut,IW,IH);
      const mid={...inner,a:inner.a+lip*0.9,bT:inner.bT+lip*0.9,bB:inner.bB+lip*0.9};
      const roll=band>0?{...outer,a:0.5*(outer.a+inner.a)+lip*0.5,bT:0.5*(outer.bT+inner.bT)+lip*0.5,bB:0.5*(outer.bB+inner.bB)+lip*0.5}
                       :secAt(eCut,(kOut+IW)/2+lip/s0.a*0.5,(kyOf(kOut)+IH)/2+lip/s0.bT*0.5);
      const lipRings=[rings[rings.length-1],
        ringOf(roll,(s0.cy-P.tailDrop*eCut+yc)/2,zc-lip*0.9),
        ringOf(mid,yc,zc-lip*1.2),
        ringOf(inner,yc,zc-lip*0.4),
        ringOf(inner,yc,zc+lip*0.6)];
      group.add(new THREE.Mesh(loftRings(rings.concat(lipRings.slice(1)).reverse(),null),mats.skin));
      // the duct, dark inside, ending on the engine's cooling face
      const L=Math.max(0.02,P.inletDuct), duct=[];
      for(let i=0;i<=4;i++) duct.push(ringOf({...inner,a:inner.a*(1-0.08*i/4),bT:inner.bT*(1-0.08*i/4),bB:inner.bB*(1-0.08*i/4)},yc,zc+lip*0.6+L*i/4));
      group.add(new THREE.Mesh(loftRings(duct.slice().reverse(),null),mats.dark||mats.inner||mats.host));
      const back=[duct[duct.length-1],ringOf({...inner,a:0.004,bT:0.004,bB:0.004},yc,zc+lip*0.6+L)];
      group.add(new THREE.Mesh(loftRings(back.slice().reverse(),null),mats.dark||mats.inner||mats.host));
    }
    if(P.pylon){
      const w=s0.a*0.42,h=s0.bT*1.5;
      const m=new THREE.Mesh(new THREE.BoxGeometry(w*2,h,P.tailLen*0.75),mats.host);
      m.position.set(0,s0.cy-h*0.55,-P.tailLen*0.42); group.add(m);
      const wg=new THREE.Mesh(new THREE.BoxGeometry(3.2,0.10,1.1),mats.host);
      wg.position.set(0,s0.cy-h*0.95,-P.tailLen*0.45); group.add(wg);
    }
  }
}

/* ============================ NOSE CONE + SHAFT ============================ */
function spinProfile(u){
  const k=lerp(1.0,2.8,clamp(P.spinRound,0,1)), e=lerp(1.0,0.5,clamp(P.spinRound,0,1));
  return Math.pow(Math.max(0,1-Math.pow(u,k)),e);
}
function coneBaseZ(){ return zEnd()+P.noseOff; }
function axisXY(){ return {x:P.apOffX, y:spineY(zEnd())+P.apOffY}; }
function bladePlaneZ(){ return coneBaseZ()+P.spinLen*clamp(P.bladeStation,0.02,0.95); }
function coneRadiusAtBlade(){ return P.spinR*spinProfile(clamp(P.bladeStation,0.02,0.95)); }

function buildNose(group,mats){
  const d=clamp(P.detail,0.35,2), ax=axisXY(), z0=coneBaseZ();
  const NS=Math.max(10,Math.round(16*d)), SA=Math.max(20,Math.round(40*d)), rings=[];
  for(let i=0;i<NS;i++){
    const u=i/(NS-1), r=P.spinR*spinProfile(u), z=z0+u*P.spinLen, ring=[];
    for(let j=0;j<SA;j++){const th=j/SA*TAU;
      ring.push(new THREE.Vector3(ax.x+Math.cos(th)*r,ax.y+Math.sin(th)*r,z));}
    rings.push(ring);
  }
  group.add(new THREE.Mesh(loftRings(rings,null),mats.prop));
  group.add(new THREE.Mesh(fan(rings[0],new THREE.Vector3(ax.x,ax.y,z0),true,null),mats.prop));
  const sr=Math.min(P.shaftR,P.spinR*0.9), zA=z0-P.shaftLen, a=[],b=[];
  const SS2=Math.max(14,Math.round(24*d));
  for(let j=0;j<SS2;j++){const th=j/SS2*TAU;
    a.push(new THREE.Vector3(ax.x+Math.cos(th)*sr,ax.y+Math.sin(th)*sr,z0));
    b.push(new THREE.Vector3(ax.x+Math.cos(th)*sr*1.3,ax.y+Math.sin(th)*sr*1.3,zA));}
  group.add(new THREE.Mesh(loftRings([a,b],null),mats.steel));
  group.add(new THREE.Mesh(fan(b,new THREE.Vector3(ax.x,ax.y,zA),true,null),mats.steel));
}

/* ============================ BLADES ============================ */
function naca(m,p,t,x){
  const yt=5*t*(0.2969*Math.sqrt(x)-0.1260*x-0.3516*x*x+0.2843*x*x*x-0.1036*x*x*x*x);
  let yc,dy;
  if(x<p){yc=m/(p*p)*(2*p*x-x*x); dy=2*m/(p*p)*(p-x);}
  else{yc=m/((1-p)*(1-p))*((1-2*p)+2*p*x-x*x); dy=2*m/((1-p)*(1-p))*(p-x);}
  const th=Math.atan(dy);
  return [x-yt*Math.sin(th),yc+yt*Math.cos(th),x+yt*Math.sin(th),yc-yt*Math.cos(th)];
}
function airfoilLoop(m,t,NPT){
  const up=[],lo=[];
  for(let i=0;i<NPT;i++){
    const x=0.5*(1-Math.cos(i/(NPT-1)*Math.PI));
    const [xu,yu,xl,yl]=naca(m,0.42,t,x);
    up.push([xu,yu]); lo.push([xl,yl]);
  }
  return up.concat(lo.slice(1,NPT-1).reverse());
}
function propGeometry(){
  const R=P.propD/2, d=clamp(P.detail,0.35,2);
  const rh=coneRadiusAtBlade()*0.82;             // root buried inside the cone
  const NPT=Math.max(10,Math.round(16*d));
  const NS=Math.max(14,Math.round(22*d)), stations=[], rings=[];
  const V=P.tas/3.6, n=P.rpm/60;
  const Pgeo=V/Math.max(n,1)/(1-clamp(P.slip,0,40)/100);
  const uc=1-clamp(P.tipRound,0.01,0.35);        // where the rounded tip cap starts
  for(let i=0;i<NS;i++){
    const q=i/(NS-1);
    const u=0.5-0.5*Math.cos(Math.PI*q);          // dense at root cuff and tip
    const r=lerp(rh,R,u);
    let c=lerp(P.rootChord,P.tipChord,smooth(u))*(1+P.chordBulge*Math.sin(Math.PI*u));
    let t=lerp(P.thickRoot,P.thickTip,u);
    let scale=1;
    if(u>uc){ const q=(u-uc)/(1-uc); scale=Math.sqrt(Math.max(0,1-q*q)); }
    const beta=Math.atan2(Pgeo,TAU*r);
    const loop=airfoilLoop(P.camb,t,NPT);
    const cuffU=clamp(P.cuff,0.001,0.6);
    const blend=u<cuffU?Math.pow(1-u/cuffU,1.7):0;
    const shank=clamp(P.shankR,0.012,coneRadiusAtBlade()*0.92);
    const sw=P.sweep*R*u*u, ring=[];
    const cEff=Math.max(c*scale,0.0015);
    const L=loop.length;
    const pts=new Array(L);
    for(let j=0;j<L;j++) pts[j]=[(loop[j][0]-0.35)*cEff, loop[j][1]*cEff];
    if(blend>0){
      /* Blend to the round shank by arc-length position, not by index. The
         airfoil loop is cosine-spaced from the leading edge, so an index-based
         mapping sends the LE to the far side of the circle and the section
         twists through itself — that was the root pinch. Index 0 is the LE,
         and the loop runs LE -> upper -> TE -> lower, i.e. clockwise, so the
         target angle starts at pi and decreases. */
      const seg=new Array(L); let tot=0;
      for(let j=0;j<L;j++){
        const a=pts[j], b=pts[(j+1)%L];
        seg[j]=Math.hypot(b[0]-a[0],b[1]-a[1]); tot+=seg[j];
      }
      let acc=0;
      for(let j=0;j<L;j++){
        const ang=Math.PI-(acc/Math.max(tot,1e-9))*TAU; acc+=seg[j];
        pts[j][0]=lerp(pts[j][0],Math.cos(ang)*shank,blend);
        pts[j][1]=lerp(pts[j][1],Math.sin(ang)*shank,blend);
      }
    }
    const cb=Math.cos(beta),sb=Math.sin(beta);
    for(let j=0;j<L;j++){
      const xc=pts[j][0], yc=pts[j][1];
      ring.push(new THREE.Vector3(xc*cb-yc*sb+sw,r,xc*sb+yc*cb));
    }
    rings.push(ring); stations.push({r,c:cEff,t:t*cEff});
  }
  return {geom:loftRings(rings,null),
          root:fan(rings[0],new THREE.Vector3(0,rh,0),true,null),
          tip:fan(rings[NS-1],new THREE.Vector3(0,R,0),false,null),
          stations,Pgeo,rh};
}

// ---------------------------------------------------------------------------
// THE COWL IS WRAPPED AROUND AN ENGINE (chantier 4).
//
// The presets encode this implicitly and always did — the C172 row is a "wide
// flat barrel" BECAUSE it covers a flat four, and the Spitfire row is faired
// BECAUSE it covers a V12. That reasoning lived in the numbers. This makes it
// a rule, and it is the one G20d already established for the wheel spat:
//
//     the fairing is the GREATER of two shapes — the streamlined form it
//     wants to be, and the thing inside it plus clearance
//
// A spat shallower than its tyre had the wheel punch through it. A cowl
// shallower than its engine has the cylinders punch through it, which is the
// same defect and takes the same cure.
//
// `env` is _eng_gen.js's envelope (metres, about the THRUSTLINE — G4.7's
// datum ruling, and the reason the cowl does not reference the firewall's
// centre). Returns the fields it would set; it does not write P itself, so a
// caller can show the builder what fitting the engine would cost before it
// happens.
function cowlFitEngine(env, opt) {
  if (!env) return null;
  const o = opt || {};
  const gap = o.clearance == null ? 0.030 : o.clearance;   // m, all round
  const nose = o.noseGap == null ? 0.055 : o.noseGap;      // ahead of the case
  // The envelope is the BARE engine (see _eng_gen.js): induction and the
  // accessories above it are not in it, so the clearance is doing double duty
  // over the deck and is deliberately generous there.
  const deck = o.deckGap == null ? gap * 2.2 : o.deckGap;
  // `aftW` AND `aftH` ARE HALF-DIMENSIONS — the superellipse's semi-axes (see
  // sectionAtZ, where `a` lerps from aftW and the panel labels them "Half-width
  // at firewall"). The first cut of this function handed them FULL width and
  // height and built every cowl at twice the size it needed; measuring the
  // emitted section rather than trusting the parameter name is what caught it,
  // and the check now does exactly that.
  // Measured over the SILHOUETTE where the engine publishes one — the points
  // actually occupied, looking down the crank axis. A bounding box would make
  // a radial demand a cowl big enough for the empty corners between its
  // cylinders, which is how a round engine ends up in a square cowl.
  const hull = env.hull && env.hull.length ? env.hull
    : [[env.x0, env.y0], [env.x0, env.y1], [env.x1, env.y0], [env.x1, env.y1]];
  let hx = 0, hyT = 0, hyB = 0;
  for (const [x, y] of hull) {
    hx = Math.max(hx, Math.abs(x));
    hyT = Math.max(hyT, y);
    hyB = Math.min(hyB, y);
  }
  const want = {
    aftW: hx + gap,
    aftH: Math.max(hyT + deck, Math.abs(hyB) + gap),
    cowlLen: env.length + nose,
  };
  // what the cowl currently is, so a caller can report the difference rather
  // than silently resize the builder's aeroplane
  const now = { aftW: P.aftW, aftH: P.aftH, cowlLen: P.cowlLen };
  const fits = now.aftW >= want.aftW - 1e-9 &&
               now.aftH >= want.aftH - 1e-9 &&
               now.cowlLen >= want.cowlLen - 1e-9;
  return { want, now, fits,
           grow: { aftW: Math.max(0, want.aftW - now.aftW),
                   aftH: Math.max(0, want.aftH - now.aftH),
                   cowlLen: Math.max(0, want.cowlLen - now.cowlLen) } };
}

// TWO INTENTS, and they are genuinely different jobs.
//
// CLEAR the engine: only ever grow. A builder who wants a big loose cowl on a
// small engine is not making a mistake; one whose cylinders are outside the
// cowl is. This is the safety rule and it is what a slider change should call.
function cowlApplyEngine(env, opt) {
  const r = cowlFitEngine(env, opt);
  if (!r) return null;
  P.aftW = Math.max(P.aftW, r.want.aftW);
  P.aftH = Math.max(P.aftH, r.want.aftH);
  P.cowlLen = Math.max(P.cowlLen, r.want.cowlLen);
  return r;
}

// SIZE to the engine: set, not max. This is the one that makes an inline six
// narrow — grow-only cannot, because the cowl it starts from is already wider
// than the engine, and the result was a slim engine in a fat barrel. Changing
// the ENGINE should re-cut the cowl around it; that is the whole claim of the
// two being connected, and it needs an intent that can shrink.
function cowlSizeToEngine(env, opt) {
  const r = cowlFitEngine(env, opt);
  if (!r) return null;
  P.aftW = r.want.aftW;
  P.aftH = r.want.aftH;
  P.cowlLen = r.want.cowlLen;
  return r;
}

// THE COOLING OPENINGS (ENGINE-COOLING, futureDesigns/ENGINE-COOLING-2026-11.md): what this cowl, as drawn, opens to the
// air, in m2 - read off the same P, apertures, scoop, cone and gills the builders draw, after prepareLid. Which way each
// one faces is the core's question (genCoolOpen: the cowl's +z is the propeller's side, a pusher's faces aft); this only
// measures. `face` the front apertures (the central one net of the spinner's disc), `scoop` the scoop's open mouth
// inside its lip and inset, `scoopRev` 1 when its mouth is turned round (faces -z), `nacInlet` a nacelle cone's inlet
// (G3914, faces -z), `exit` the lowered bottom's crescent at the aft edge, `gills` the side gills' slots, both sides.
function coolOpenings(aps,fw){
  const area=(a,b,n)=>{ if(!(a>0&&b>0)) return 0; let s=0; const N=96;
    for(let i=0;i<N;i++){ const p=superPt(i/N*TAU,a,b,n), q=superPt((i+1)/N*TAU,a,b,n); s+=p[0]*q[1]-q[0]*p[1]; }
    return Math.abs(s)/2; };
  const out={face:0,scoop:0,scoopAlt:0,scoopRev:P.scoopRev?1:0,nacInlet:0,exit:0,gills:0};
  const L=aps||apertureList();
  L.forEach((o,i)=>{ let A=area(o.w,o.h,o.n);
    if(i===0&&(P.apMode===1||P.apMode===3)) A=Math.max(0,A-Math.PI*Math.pow(Math.max(0,+P.spinR||0),2));
    out.face+=A; });
  if(P.scoopOn){
    const th0=Math.max(0.002,P.scoopLipH), inset=Math.max(0,(1-clamp(P.scoopAp,0.05,0.99))*P.scoopH-th0);
    const bI=Math.max(0,P.scoopH-th0-inset), nn=sqExp(P.scoopSq);
    // ONLY THE PART OF THE MOUTH OUTSIDE THE SKIN is open to the air (the user 12 Nov: a scoop drawn into a deep cowl is
    // a notch, whatever its rows say): the mouth's station and centre as buildScoop draws them (the turned mouth at the
    // firewall end, a top scoop above the spine, a following one on the keel or the deck line), its opening sampled
    // against the cowl's own section there
    // (`scoopAlt`: the same scoop with its mouth at the OTHER end - what a push-pull's aft cowl wears when its scoop is
    // turned on its own, cw_scoopAft)
    const ze=zEnd(), top=!!P.scoopTop, zM0=P.cowlLen+P.lidLen*0.35, z1=zM0-(P.scoopZ||0)*(zM0-P.scoopLen);
    const sm=sectionAtZ(P.cowlLen*0.5), H=P.scoopH;
    // the mouth's half-width as buildScoop draws it: the fixed scoopW, or (FIT-PROCEDURE's scoopWFit) that share of the
    // cowl's bottom half-width at the mouth's station (the taper is 1 at the mouth)
    const wFit=+P.scoopWFit||0;
    const openAt=rev=>{
      const zm=rev?z1-P.scoopLen:z1;
      const skM=wFit>0?sectionAtZ(clamp(zm,0,ze)):null, aM=wFit>0?wFit*skM.a*(skM.wB||1):P.scoopW;
      const aI=Math.max(0,aM-th0-inset), A0=area(aI,bI,nn);
      let cy;
      if(P.scoopFollow>0){ const sk=sectionAtZ(clamp(zm,0,ze)), inH=scoopIn(H); cy=top?(sk.cy+sk.bT)-inH+H:(sk.cy-sk.bB)+inH-H; }   // (WS-519: buildScoop's depth)
      else cy=top?spineY(ze*0.6)+sm.bT*P.scoopDrop+H*P.scoopRake:spineY(ze*0.6)-sm.bB*P.scoopDrop-H*P.scoopRake;
      const inSkin=zm>=0&&zm<=ze, G=48; let tot=0, open=0;
      for(let i=0;i<G;i++) for(let j=0;j<G;j++){
        const u=(i+0.5)/G*2-1, v=(j+0.5)/G*2-1;
        if(Math.pow(Math.abs(u),nn)+Math.pow(Math.abs(v),nn)>1) continue;
        tot++; if(!inSkin||sectF(u*aI,cy+v*bI,zm)>=1) open++;
      }
      return A0*(tot?open/tot:0);
    };
    out.scoop=openAt(!!P.scoopRev); out.scoopAlt=openAt(!P.scoopRev);
  }
  // WS-518: SCOOP 2, the mirrored pair - each mouth's open part outside the skin, sampled as scoop 1's is, x 2. Facing as
  // scoop 1: added to its keys; facing the other way: its own (scoopOpp / scoopOppAlt, the core counts it the other way)
  if(+P.scoop2On>0){
    const Q=scoop2Q(), K=Q.K, Hk=s2('H')*K, ze=zEnd();
    const th0=Math.max(0.002,s2('LipH')), inset=Math.max(0,(1-clamp(s2('Ap'),0.05,0.99))*Hk-th0);
    const aI=Math.max(0,s2('W')*K-th0-inset), bI=Math.max(0,Hk-th0-inset), nn=sqExp(s2('Sq')), A0=area(aI,bI,nn);
    // (each facing's mouth where buildScoopPair draws it: the stretch's z0 turned, z1 not)
    const pairAt=rev=>{
      const SP=scoop2Span(Q,rev), zm=rev?SP.z0:SP.z1, inSkin=zm>=0&&zm<=ze, F=scoop2Centre(Q.th,clamp(zm,0,ze),Hk,K,1,Q.dep), G=48;
      let tot=0, open=0;
      for(let i=0;i<G;i++) for(let j=0;j<G;j++){
        const u=(i+0.5)/G*2-1, v=(j+0.5)/G*2-1;
        if(Math.pow(Math.abs(u),nn)+Math.pow(Math.abs(v),nn)>1) continue;
        tot++;
        const x=F.C[0]+F.T[0]*u*aI-F.N[0]*v*bI, y=F.C[1]+F.T[1]*u*aI-F.N[1]*v*bI;
        if(!inSkin||sectF(x,y,zm)>=1) open++;
      }
      return 2*A0*(tot?open/tot:0);
    };
    if(Q.rev===!!P.scoopRev){ out.scoop+=pairAt(Q.rev); out.scoopAlt+=pairAt(!Q.rev); }
    else { out.scoopOpp=pairAt(Q.rev); out.scoopOppAlt=pairAt(!Q.rev); }
    out.scoopN=(P.scoopOn?1:0)+2;
  }
  if(Math.round(P.aftMode)===1&&P.inletOn){
    const s0=sectionAtZ(0);
    const IW=clamp(P.inletW,0.12,0.85), IH=clamp(P.inletH,0.12,0.85), kc=Math.max(IW,IH);
    const e=Math.pow(Math.max(0,1-kc*kc),1/2.2);
    const a=Math.max(s0.a*IW,0.012), bT=Math.max(s0.bT*IH,0.012), bB=Math.max(s0.bB*IH,0.012);
    out.nacInlet=0.5*(area(a,bT,lerp(s0.nT,2,e))+area(a,bB,lerp(s0.nB,2,e)));
  }
  if(P.exitGap>0) out.exit=Math.max(0,+P.aftW||0)*P.exitGap;
  if(P.gillOn>0){ const F=gillsFit(); if(F.ok){ out.gills=2*Math.max(2,Math.round(P.gillN))*Math.max(0.002,P.gillLip)*F.H*0.8;
    // HEAT-NET H1e (the user, 23 Dec: "consider the whole plate area as an extraction surface"): both panels' plate, L x H -
    // the network's gills (advisory); today's law keeps the slots above
    out.gillsPlate=+(2*F.L*F.H).toFixed(5); } }
  // the head cylinders' INLETS (cylInlet; the user, 16 Nov: "they'll have to be accounted for in the heat balance"): two
  // round mouths facing the propeller - in `face` with the cowl's own, and on their own key
  out.cylInlet=0;
  if(+P.cylOn>0&&+P.cylProfile>0&&+P.cylInlet>0&&+P.cylR>0){
    const zF=cylSpan()[1], RF=cylRad(zF-1e-6), ri=Math.max(0,RF-Math.min(0.35*RF,Math.max(0.006,0.12*RF)));
    out.cylInlet=2*area(ri,ri*cylVert(),cylN()); out.face+=out.cylInlet;
  }
  for(const k of ['face','scoop','scoopAlt','nacInlet','exit','gills','cylInlet']) out[k]=+out[k].toFixed(5);
  Object.assign(out, coolRing(fw));
  // WS-522: the cut-outs, one entry each (the key only when a hole opens the skin: every cowl before keeps its object)
  if(+P.holeN>0){ const cuts=cutOpenings(); if(cuts.length) out.cutouts=cuts; }
  for(const k of ['scoopOpp','scoopOppAlt']) if(out[k]!=null) out[k]=+out[k].toFixed(5);
  return out;
}

// HEAT-NET H1b (WS-520 1 and 1b, the user 22 Dec): THE RING AND THE BAND, the cowl's way out at its firewall end.
//   ring = the cowl's section at z = 0 AS DRAWN (surfPoint: the lowered bottom, the vertical offset, the lobes) OUTSIDE
//          the firewall's outline - a set difference along rays from the firewall's centre (the cowl frame's origin),
//          so a cowl wider but flatter than its firewall counts only its real gaps and never goes negative; 0 when the
//          cowl sits at or inside its firewall.
//   band = the cowl's aft PERIMETER x the longitudinal gap between its aft edge and the firewall (the user: "if there's
//          a gap of say 2 cm ... that needs to be taken into account as an outlet/inlet surface too").
//   cap  = ring + band never pass the cowl's own aft section (the air inside cannot leave by more than it has; A0 Q5).
// `fw` (from the cage, per face): { halfW, halfH, nT, nB, gap } - the face's half-sizes and the superellipse exponents
// fitted to its outline (_cage_cowl.js fitSection), centred on the origin. Without the half-sizes (a face off the body:
// a nacelle, a pylon) the bench's own stub (aftMode 0) is the firewall, `gap` still read (no `fw`: 0); a tail cone
// (aftMode 1) carries the shell on aft, so there is no aft edge: 0 and 0.
// Returns { ring, band, perim, aftA, gap } in m2 / m.
function coolRing(fw){
  const NP=192, NR=360, poly=[];
  for(let i=0;i<NP;i++) poly.push(surfPoint(i/NP*TAU,0));
  let per=0, ar=0;
  for(let i=0;i<NP;i++){ const p=poly[i], q=poly[(i+1)%NP]; per+=Math.hypot(q[0]-p[0],q[1]-p[1]); ar+=p[0]*q[1]-q[0]*p[1]; }
  ar=Math.abs(ar)/2;
  let sect=null, gap=0;
  if(fw&&fw.halfW>0&&fw.halfH>0){
    sect={a:fw.halfW,bT:fw.halfH,bB:fw.halfH,nT:fw.nT>0?fw.nT:2,nB:fw.nB>0?fw.nB:2,yw:0};
    gap=Math.max(0,+fw.gap||0);
  } else if(Math.round(P.aftMode)===0){
    sect={a:P.aftW,bT:P.aftH*P.stubDeckH,bB:P.aftH*P.stubKeelH,nT:sqExp(P.stubSqTop),nB:sqExp(P.stubSqBot),yw:clamp(P.stubWaist,-0.85,0.85)*P.aftH};
    gap=fw?Math.max(0,+fw.gap||0):0;
  }
  if(!sect) return {ring:0,band:0,perim:+per.toFixed(5),aftA:+ar.toFixed(5),gap:0};
  const fp=[]; for(let i=0;i<NP;i++) fp.push(sectPt(i/NP*TAU,sect));
  // the farthest crossing of the ray (c, s) from the origin with a closed outline
  const rayR=(L,c,s)=>{ let best=0;
    for(let i=0;i<L.length;i++){ const p=L[i], q=L[(i+1)%L.length], dx=q[0]-p[0], dy=q[1]-p[1], den=c*dy-s*dx;
      if(Math.abs(den)<1e-12) continue;
      const t=(p[0]*dy-p[1]*dx)/den, u=(p[0]*s-p[1]*c)/den;
      if(t>0&&u>=0&&u<=1&&t>best) best=t; }
    return best; };
  let ring=0; const dphi=TAU/NR;
  for(let i=0;i<NR;i++){ const ph=(i+0.5)*dphi, c=Math.cos(ph), s=Math.sin(ph), rc=rayR(poly,c,s), rf=rayR(fp,c,s);
    if(rc>rf) ring+=0.5*(rc*rc-rf*rf)*dphi; }
  let band=per*gap;
  if(ring+band>ar&&ring+band>0){ const f=ar/(ring+band); ring*=f; band*=f; }
  return {ring:+ring.toFixed(5),band:+band.toFixed(5),perim:+per.toFixed(5),aftA:+ar.toFixed(5),gap:+gap.toFixed(4)};
}

// THE HEADS IN THE WIND (ENGINE-COOLING 3, the user 12 Nov: "on the Client Cub the cylinder heads themselves stick out of
// the cowl ... we should account for them"): the engine's cylinders (_eng_gen engResolve's `place`) as THIS cowl's skin
// sees them - each cylinder's frontal strip (its base on the case to its head's tip, a head's width across) sampled; a
// point outside the skin, or ahead of the cowl's end, is in the air (behind the firewall it is in the fuselage).
// `toCowl(x, y, z)` maps the engine's own frame (z 0 the flange, aft negative) into the cowl's; with none (no cowl at
// all) every head is out. Returns m2 of frontal: { out, all }; null for an engine with no cylinders.
function coolHeads(R, toCowl){
  const L=R&&R.place;
  if(!L||!L.ang||!L.ang.length||!(L.cylLen>0)||!(L.headR>0)) return null;
  const ze=toCowl?zEnd():0, NR=12, NT=6;
  // WS-522: a head in a cut-out is in the wind (its frontal counted out, and apart as `cut`, per cylinder in `cyl`)
  const HL=toCowl?holeList():[], cyl=HL.length?[]:null;
  let out=0, all=0, cut=0;
  for(let i=0;i<L.ang.length;i++){
    const cy=cyl?{ i, out:0, cut:0, item:null }:null;
    const a=L.ang[i], s=Math.sin(a), c=Math.cos(a), px=Math.cos(a), py=-Math.sin(a), z=L.zOf(L.stn[i]);
    const dA=(L.cylLen/NR)*(2*L.headR/NT);
    for(let u=0;u<NR;u++) for(let v=0;v<NT;v++){
      const r=L.r0+(u+0.5)/NR*L.cylLen, t=-L.headR+(v+0.5)/NT*2*L.headR;
      all+=dA;
      if(!toCowl){ out+=dA; continue; }
      const q=toCowl(s*r+px*t, c*r+py*t, z);
      if(q[2]<0) continue;
      if(!cyl){ if(q[2]>ze||sectF(q[0],q[1],q[2])>=1) out+=dA; continue; }
      const hk=q[2]<=ze?holeAtPt(HL,q[0],q[1],q[2]):-1;
      if(hk>=0||q[2]>ze||sectF(q[0],q[1],q[2])>=1){ out+=dA; cy.out+=dA;
        if(hk>=0){ cut+=dA; cy.cut+=dA; if(cy.item==null) cy.item=HL[hk].item; } }
    }
    if(cy) cyl.push({ i, out:+cy.out.toFixed(5), cut:+cy.cut.toFixed(5), item:cy.item });
  }
  if(cyl) return { out:+out.toFixed(5), all:+all.toFixed(5), cut:+cut.toFixed(5), cyl };
  return { out:+out.toFixed(5), all:+all.toFixed(5) };
}

const COWL_API = { holeList, holeAtPt, cutOpenings, holesDrawn, trimHoles, fireRing, loftRings, cutCylJoin, cylNorm, cylShape, surfPointU, buildCylinders, buildCylFillet, cylMerge, coolOpenings, coolHeads, gillsFit, buildGills, buildGrille, buildCap, buildLamps, buildBlinkers, exitAt, inExCut, TAU, P, MATERIALS, PRESETS, lerp, clamp, smooth, sqExp, superPt, angDiff, SEG, zEnd, lidRadius, spineY, bez, mkCurve, eSqAftTop, eSqAftBot, eDeckH, eKeelH, eWaist, prepareLid, seamInset, sectionAtZ, sectPt, lobeAt, surfPoint, sectF, pierceZ, equalise, prepareMesh, apertureList, fitAperture, apG, buildSurface, aftStart, fwGeom, fwLipProfile, sectNormal2, buildFirewallLip, lipProfile, buildLips, buildDetail, cowlNormalAt, loftRings, fan, buildScoop, buildAft, spinProfile, coneBaseZ, axisXY, bladePlaneZ, coneRadiusAtBlade, buildNose, naca, airfoilLoop, propGeometry, cowlFitEngine, cowlApplyEngine, cowlSizeToEngine, buildScoop1, buildScoopPair, scoop2Q, scoop2Span, scoop2Station, scoop2Height, coolRing };
if (typeof module !== 'undefined') module.exports = COWL_API;
if (typeof window !== 'undefined') window.COWL_GEN = COWL_API;
