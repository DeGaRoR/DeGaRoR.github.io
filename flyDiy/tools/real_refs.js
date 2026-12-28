// real_refs.js (REAL-FIGURES, 2026-11-07) — THE REFERENCE ROWS, THE PLANES, THE HISTORY: the data tools/real_check.js
// reads. Kept apart from the runner so a figure is changed in one place, with its source beside it.
//
// A REFERENCE ROW is one published figure WITH THE CONDITIONS IT WAS STATED AT:
//   { v: value | [lo, hi],          the figure (a range when the source gives one, e.g. "1000-1400 fpm")
//     tol: 0.05,                    the book's own scatter around v (POH editions scatter ~5 %; brochure 10 %)
//     kg: 'gross' | number | [lo, hi] | 'solo' | 'unknown',
//                                   the weight it was stated at: 'gross' = the row's mtow; 'solo' = empty + one 77 kg
//                                   pilot + half fuel; 'unknown' = anywhere from one light pilot with reserves to gross
//                                   (the RANGE the user asked for: an unknown condition is a band, not a guess)
//     flaps: 'up' | deg | 'unknown', surface: 'paved' | 'grass' | 'water' | 'unknown', alt: 0 (m), oat: 15 (C),
//     rpm: 0.92,                    a level-speed row flown at a lower rpm limit: the fraction of the rated speed
//     power: 0.85,                  the fraction of the RATED (take-off) power the figure was flown at, where the source
//                                   states less than full power (a climb at max continuous, a de-rated take-off); absent = 1
//     prop: 'idle' | 'none' | 'unknown',   a GLIDE row only: the propeller in the figure - 'idle' a flown handbook glide
//                                   (windmilling or stopped), 'none' a computed clean polar or a glider, 'unknown' a
//                                   brochure ratio nobody qualifies. The probe glides propeller-off: an 'idle' row is not
//                                   like for like until the idle propeller's drag is modelled (PHYSICS-AUDIT step 4)
//     src: 'where it comes from' }
// Every row is sea level ISA and rated power unless it says otherwise. real_check's airframe reading solves a row at
// its `alt` and its `power` (PHYSICS-AUDIT step 0, 21 Nov 2026: until then both were recorded and not read).
//
// THE INDICATORS (the keys of `rows`):
//   empty  kg       the empty weight (no load band: the frame's mass model)
//   Vs1    km/h     the clean stall, power off (CAS where the source says so)
//   V75    km/h     level speed at 75 % power (TAS)
//   Vmax   km/h     level speed at full power
//   roc    m/s      the best rate of climb
//   LD     -        the best glide ratio
//   TO     m        the take-off ground roll (land)          TO50  m   to 50 ft (land)
//   LDG    m        the landing ground roll                  LDG50 m   from 50 ft
//   TOW    m        the take-off run on water                TOW50 m   to 50 ft off water   TOWs s  time to lift-off
//
// THE POH TECHNIQUE (`poh`): the test pilot's schedule, as ratios to the build's OWN stall at the load flown (so a
// build with a bigger wing is flown at its own speeds, not the type's absolute ones): vr (rotate / Vs1 at the take-off
// flap), vy (climb / Vs1), flapTO / flapLDG (degrees; converted to the build's own travel), brake (the pilot's brake
// fraction for a "maximum braking" landing roll). The sweep explores around these.
'use strict';

const KT = 1.852, MPH = 1.609344, FPM = 0.00508, FT = 0.3048, LB = 0.45359237;

// ---------------------------------------------------------------------------------------------------------------------
// THE REAL AEROPLANES
// ---------------------------------------------------------------------------------------------------------------------
const REFS = {
  // ROLLADEN-SCHNEIDER LS4 (the Standard Class sailplane, 1980; the LS4-a / -b's 2 x 85 L of water and 525 kg; the
  // user 16 Nov: "add the LS4 to the candidate lists proudly"). Wikipedia (the LS4's own specifications): 15 m, 10.5 m2,
  // AR 21.4, 238 kg empty, 472 kg max (the LS4; 525 the LS4-b's flight manual), best glide 40.5 at 100 km/h, min sink
  // 0.61 m/s at 75 km/h, stall 68 km/h, VNE 270, 140 L of water (the LS4-a +15 L a wing). An unpowered aeroplane: no
  // climb, no take-off run, no top speed. The L/D row WAITS FOR THE DRAG STUDY (ours ~19: the body's drag build-up).
  ls4: {
    name: 'Rolladen-Schneider LS4 (LS4-b)', mtow: 525, empty: 238, fuelL: 0, S: 10.5,
    src: 'Wikipedia (Rolladen-Schneider LS4): 15 m, 10.5 m2, 238 kg empty, 472 kg (LS4) / 525 kg (LS4-b, the flight manual), L/D 40.5 at 100 km/h, min sink 0.61 m/s at 75 km/h, stall 68 km/h, VNE 270 km/h, 140 L water (+15 L a wing on the LS4-a)',
    // THE TRAIL (LS4 READY, 16 Nov): the article re-read here on 2026-11-16 - span 15 m, 10.5 m2, empty 238 kg, max take-off
    // 472 kg, 140 L of water, stall 68 km/h, L/D 40.5 at 100 km/h, sink 0.61 m/s at 75 km/h, as the rows say. The article
    // does NOT give 525 kg (its only "525" is the empty weight in pounds): the LS4-b's 525 kg is the LS4 session's reading
    // of the flight manual, not seen here - kept as the type's gross (mtow, no row), named thin until a source is read
    variant: 'Rolladen-Schneider LS4-b (Standard Class, 15 m, engineless; the build: the LS4-alike card, a light 15 m glider in its outline)',
    sources: {
      wiki:   { what: 'Wikipedia "Rolladen-Schneider LS4", Specifications (citing the Sailplane Directory and the LS-Flugzeugbau site): 15 m, 10.5 m2, empty 238 kg, max take-off 472 kg, 140 L water, stall 68 km/h, VNE 270 km/h, L/D 40.5 at 100 km/h, min sink 0.61 m/s at 75 km/h',
                quality: 'encyclopedia', read: '2026-11-16', url: 'https://en.wikipedia.org/wiki/Rolladen-Schneider_LS4' },
      manual: { what: 'the LS4-b flight manual as the LS4 session cited it (a77779c15): max take-off 525 kg. Not read in REAL-FIGURES; the encyclopedia gives 472 kg for the LS4',
                quality: 'thin', read: '2026-11-16', noUrl: 'cited on the Archaeopteryx / LS4 branch without a link or a copy' },
    },
    poh: { vr: 1.10, vy: 1.30, flapTO: 0, flapLDG: 0, brake: 0.3, note: 'a sailplane: no flaps (the airbrakes on the approach), launched by winch or aerotow - no engine' },
    rows: {
      empty: { v: 238, tol: 0.05, src: '238 kg (Wikipedia)', from: 'wiki' },
      Vs1:   { v: 68, tol: 0.05, kg: 'unknown', flaps: 'up', src: 'stall 68 km/h (Wikipedia; the weight unstated)', from: 'wiki' },
      LD:    { v: 40.5, tol: 0.10, kg: 'unknown', src: 'best glide 40.5 at 100 km/h (Wikipedia) - WAITING FOR THE DRAG STUDY', from: 'wiki' },
    } },
  // PIPER J-3C-65 CUB. The 1940s Piper sheet does not state the weight its figures were flown at; the usual reading is
  // gross (1220 lb), but a club J-3 is mostly flown solo from the rear seat. The surface is unstated: a grass type.
  cub: {
    name: 'Piper J-3C-65 Cub (A-65)', mtow: 550, empty: 345, fuelL: 45, S: 16.6,
    src: 'Piper J-3C-65 sheet / POH reprint: gross 1220 lb, empty 765 lb, stall 38 mph, cruise 73-75 mph, top 87 mph, climb 450 fpm, TO run 370 ft, ldg roll 290 ft (perf_study REAL.cub)',
    poh: { vr: 1.15, vy: 1.30, flapTO: 0, flapLDG: 0, brake: 0.6, note: 'no flaps on a J-3 (the build has them: the game pilot uses them)' },
    rows: {
      empty: { v: 345, tol: 0.03, src: '765 lb' },
      Vs1:   { v: 38 * MPH, tol: 0.05, kg: 'unknown', flaps: 'up', src: '38 mph (IAS on a 1940s ASI)' },
      V75:   { v: [73 * MPH, 75 * MPH], tol: 0.05, kg: 'unknown', src: 'cruise 73-75 mph at ~2150 rpm' },
      Vmax:  { v: 87 * MPH, tol: 0.05, kg: 'unknown', src: '87 mph' },
      roc:   { v: 450 * FPM, tol: 0.05, kg: 'unknown', src: '450 fpm' },
      LD:    { v: 9.5, tol: 0.10, kg: 'unknown', prop: 'none', src: 'common figure - Loftin\'s computed (L/D)max 9.6 (NASA SP-468), the propeller not in it' },
      TO:    { v: 370 * FT, tol: 0.10, kg: 'unknown', flaps: 0, surface: 'unknown', src: '370 ft' },
      LDG:   { v: 290 * FT, tol: 0.10, kg: 'unknown', flaps: 0, surface: 'unknown', src: '290 ft' },
    } },
  // JODEL D.112 (A-65). Thin book: Wikipedia D.11 + aircraft-catalog. The stall row is the RULING of 2026-09-21 (the
  // catalogue's 35 mph needs CL 2.54: refused; the club's 60-65 km/h, an indicated figure) - kept as a range.
  d112: {
    name: 'Jodel D.112 (A-65)', mtow: 530, empty: 320, fuelL: 45, S: 12.7,
    src: 'Wikipedia D.11 / aircraft-catalog D.112: 320 / 530 kg, 12.7 m2, cruise 100 mph, Vmax 124 mph, climb "800 fpm / 2 m/s"; club stall 60-65 km/h (perf_study REAL.d112)',
    poh: { vr: 1.15, vy: 1.30, flapTO: 0, flapLDG: 0, brake: 0.6, note: 'a D.112 has no flaps (the build has them)' },
    rows: {
      empty: { v: 320, tol: 0.05, src: '320 kg' },
      Vs1:   { v: [60, 65], tol: 0.05, kg: 'unknown', flaps: 'up', src: 'the club figure 60-65 km/h (catalogue 35 mph refused, CL 2.54)' },
      V75:   { v: [150, 161], tol: 0.05, kg: 'unknown', src: 'cruise 150-160 km/h / 100 mph' },
      Vmax:  { v: [175, 124 * MPH], tol: 0.05, kg: 'unknown', src: 'perf_study REAL.d112 175 km/h; its own source line says 124 mph (200 km/h): both kept' },
      roc:   { v: [2.0, 800 * FPM], tol: 0.05, kg: 'unknown', src: '"800 fpm / 2 m/s" in one line: both kept' },
      LD:    { v: 10, tol: 0.10, kg: 'unknown', prop: 'unknown', src: 'common figure' },
      TO:    { v: 200, tol: 0.10, kg: 'gross', flaps: 0, surface: 'grass', src: '200 m at gross (catalogue)' },
      LDG:   { v: 150, tol: 0.15, kg: 'unknown', flaps: 0, surface: 'grass', src: 'catalogue' },
    } },
  // CESSNA 172R (IO-360-L2A 160 hp) - the POH, which DOES state its conditions: 2450 lb, SL ISA, paved level dry,
  // flaps 0-10 deg for the take-off, flaps 30 deg and maximum braking for the landing.
  c172r: {
    name: 'Cessna 172R (IO-360-L2A 160 hp)', mtow: 1111, empty: 736, fuelL: 212, S: 16.2, powerHP: 160,
    src: 'Cessna 172R POH (1996+), section 4-5: Vs1 44 KIAS / 51 KCAS flaps up at 2450 lb, Vs0 47 KCAS, Vr 55 KIAS, Vy 79 KIAS, 720 fpm, ground roll 945 ft / 50 ft 1685 ft (flaps 0-10, paved), landing roll 550 ft / 50 ft 1295 ft (flaps 30, max braking, paved); 75 % cruise ~118 KTAS at SL',
    poh: { vr: 1.10, vy: 1.50, flapTO: 10, flapLDG: 30, brake: 0.8, note: 'Vr 55 KIAS = 1.10 Vs1 (CAS), Vy 79 KIAS = 1.5 Vs1' },
    rows: {
      empty: { v: [721, 744], tol: 0.02, src: 'standard empty 1590-1639 lb (Plane & Pilot / spec summaries; the 7 Nov row\'s 736 kg = 1623 lb sits inside)' },
      Vs1:   { v: 51 * KT, tol: 0.03, kg: 'gross', flaps: 'up', src: '51 KCAS at 2450 lb, most forward CG' },
      // (PHYSICS-AUDIT 21 Nov: the 118 KTAS "read off" the cruise table, which starts at 2000 ft, is not consistent with
      //  the POH's own specifications page - 123 kt at sea level on full power, 122 KTAS at 80 % at 8000 ft: a fixed pitch
      //  holds its efficiency over that range, so speed goes with (power / density)^(1/3): 123 x 0.75^(1/3) = 112 and
      //  122 x (0.75 / 0.80 x 0.786)^(1/3) = 110 KTAS at 75 % at sea level. The row is that range)
      V75:   { v: [110 * KT, 112 * KT], tol: 0.05, kg: 'gross', src: '75 % at sea level, 110-112 KTAS: derived from the POH specifications page (123 kt at sea level at full power; 122 KTAS at 80 % at 8000 ft) by (power / density)^(1/3); the POH cruise table starts at 2000 ft. It was 118 KTAS, read off that table' },
      Vmax:  { v: 123 * KT, tol: 0.05, kg: 'gross', src: '123 kt at sea level (POH specifications page; it was 124)' },
      roc:   { v: 720 * FPM, tol: 0.03, kg: 'gross', src: '720 fpm at SL, 2450 lb' },
      LD:    { v: 9.0, tol: 0.10, kg: 'gross', prop: 'idle', src: 'max glide 9:1 (POH section 3: 1.5 nm per 1000 ft at 65 KIAS, propeller windmilling)' },
      TO:    { v: 945 * FT, tol: 0.03, kg: 'gross', flaps: 10, surface: 'paved', src: '945 ft' },
      TO50:  { v: 1685 * FT, tol: 0.03, kg: 'gross', flaps: 10, surface: 'paved', src: '1685 ft' },
      LDG:   { v: 550 * FT, tol: 0.05, kg: 'gross', flaps: 30, surface: 'paved', src: '550 ft, max braking' },
      LDG50: { v: 1295 * FT, tol: 0.05, kg: 'gross', flaps: 30, surface: 'paved', src: '1295 ft' },
    },
    // THE BALANCE (CESSNA-FINAL 8 Nov; data, not scored): the POH's envelope in inches aft of the firewall (section 2:
    // forward 35.0 in at 1950 lb or less to 40.0 at 2450 lb, aft 47.3 at all weights - a manualslib copy, via a search
    // extract) on the TCDS 3A12 MAC (58.8 in from 25.9 in: a forum's citation, THIN) = 24.0-36.4 % MAC at 2450 lb,
    // 15.5-36.4 % at 1950 lb. (A typical weighed 172R's empty arm, ~39-40 in = ~23 % MAC, is an ESTIMATE, not a row.)
    cg: { fwdIn: [[1950, 35.0], [2450, 40.0]], aftIn: 47.3, macIn: 58.8, lemacIn: 25.9, atGrossMAC: [24.0, 36.4],
          src: 'POH section 2 (manualslib copy, search extract) + the TCDS 3A12 MAC via a forum citation (thin)' },
    // THE TAIL (CESSNA-TAIL): what the real 172 carries, for the question "is the official Cessna's stab 20-25 % small"
    tail: { Sh: [3.30, 3.35], hSpan: 3.40, elevFrac: 0.44, Sv: 1.6,
            src: 'C172-STUDY 2026-09-20 type sheet: stab span 11 ft 4 in, horizontal tail 35.7 ft2 with 15.7 ft2 of elevator (0.44); a design analysis (pdfcoffee "Cessna 172 Design") gives 21.56 ft2 stabilizer + 14.53 ft2 elevators = 36.1 ft2 (3.35 m2). Neither is the TCDS: the TCDS (3A12) gives travel, not areas' } },
  // CESSNA 172 ON WIPLINE 2350 FLOATS. The water figures do NOT say the weight, the engine or the prop. GATE HYDROTRIM's
  // brief: ~300-450 m, 20-35 s (Wipaire ~335-365 m for 160-180 hp 172s); Wipaire's 2350 page lists 1645 ft / 50 ft
  // 2463 ft and 749 fpm for "the 172" (configuration unstated). Both kept: the band runs 335-501 m.
  c172f: {
    // (CESSNA-FINAL 8 Nov, FLAGSHIP: the weights re-read off WIPAIRE'S OWN Cessna 172 Skyhawk Product & Modification Guide
    // (wipaire.com, rev 1/18; flydiy-notes evidence 2026-11-08/flagship/cessna-final/): the 172R / S on Wipline 2350s at
    // 2,550 lb (1,157 kg) on its stock engine and the McCauley 1A200/WFA8243 (82 x 43 in); the seaplane system 305 lb
    // (138 kg), its EXCHANGE weight 168 lb (76 kg: the float installation less the land gear) - so the empty weight is
    // the 172R's 721-744 kg + 76 = 797-820 kg (it was 736 + 150, an estimate). The guide has NO performance table: the
    // water figures stay the 2350 web page's, configuration unstated)
    name: 'Cessna 172R/S on Wipline 2350 floats (stock engine, McCauley 82 x 43)', mtow: 1157, empty: 736 + 76, fuelL: 212, S: 16.2, powerHP: 160,
    src: 'Wipaire Cessna 172 Product & Modification Guide rev 1/18 (172R, S: 2,550 lb / 1,157 kg, stock engine, McCauley 1A200/WFA8243; seaplane system 305 lb / 138 kg, exchange 168 lb / 76 kg; float 19 ft 7 in x 2 ft 5 in x 1 ft 11 in, 2,570 lb displacement a float); water figures: wipaire.com 2350 tag page (search extract): water run 1645 ft, over 50 ft 2463 ft, ROC 749 fpm, configuration unstated; GATE HYDROTRIM brief 20-35 s',
    poh: { vr: 1.00, vy: 1.50, flapTO: 20, flapLDG: 30, brake: 0, note: 'the floatplane supplement: flaps 20, the stick back through the hump, lift-off ~50 KIAS' },
    rows: {
      empty: { v: [721 + 76, 744 + 76], tol: 0.02, src: 'the 172R standard empty 721-744 kg + Wipaire\'s seaplane exchange weight 76 kg (168 lb; the guide rev 1/18)' },
      Vs1:  { v: 51 * KT, tol: 0.05, kg: 'gross', flaps: 'up', src: 'the landplane 51 KCAS (floats add ~nothing to CLmax)' },
      roc:  { v: [660 * FPM, 749 * FPM], tol: 0.05, kg: 'unknown', src: 'Wipaire 749 fpm; 660 fpm on another Wipaire page' },
      TOW:  { v: [335, 501], tol: 0.05, kg: 'unknown', flaps: 'unknown', surface: 'water', src: 'Wipaire ~335-365 m (160-180 hp) to 1645 ft (unstated)' },
      TOWs: { v: [20, 35], tol: 0.05, kg: 'unknown', flaps: 'unknown', surface: 'water', src: 'HYDROTRIM brief 20-35 s' },
      TOW50: { v: 2463 * FT, tol: 0.10, kg: 'unknown', flaps: 'unknown', surface: 'water', src: 'Wipaire 2463 ft (unstated)' },
    } },
  // PIPER PA-18 SUPER CUB ON FLOATS - Wipaire's PA-18/PA-12 guide, Wipline 2100 AMPHIBIANS, O-320 160 hp: two columns,
  // the standard gross (1776 lb with the floats) and the 2000 lb kit. The build is an O-320 150 hp on EDO-style floats
  // (the 150 hp row is the registry's): engine within 7 %, float type differs (seaplane vs amphibian: ~150 lb lighter).
  pa18f: {
    name: 'Piper PA-18 Super Cub on floats (O-320)', mtow: 806, empty: 520, fuelL: 136, S: 16.6, powerHP: 160,
    src: 'Wipaire PA-18/PA-12 Product & Modification Guide (Wipline 2100 amphibian, O-320 160 hp): gross 1776 lb: TO run land 588 ft, water 776 ft, over 50 ft water 1294 ft, ROC 925 fpm; at 2000 lb: water 1174 ft, 50 ft 1956 ft, ROC 756 fpm',
    poh: { vr: 1.00, vy: 1.35, flapTO: 15, flapLDG: 30, brake: 0, note: 'PA-18 on floats: half flap off the water' },
    rows: {
      // (PHYSICS-AUDIT 21 Nov: 43 mph is the PA-18-150's stall with the flaps DOWN (Jane's, as Wikipedia reproduces it:
      //  "43 mph (37 kn) flaps down"); the clean stall is 41 kt (AOPA's fact sheet) to 43 KIAS (a TCDS A-759 listing).
      //  The row was 43 mph "flaps up": CL 2.1 at 806 kg on 16.6 m2)
      Vs1:  { v: [41 * KT, 43 * KT], tol: 0.05, kg: 'gross', flaps: 'up', src: 'PA-18-150 landplane, clean: 41 kt (AOPA fact sheet) to 43 KIAS (a TCDS A-759 listing); the 43 mph of the Piper sheet is flaps down' },
      roc:  { v: 925 * FPM, tol: 0.05, kg: 806, src: 'Wipaire 925 fpm at 1776 lb (amphibian, 160 hp)' },
      roc2: { v: 756 * FPM, tol: 0.05, kg: 907, key: 'roc', src: 'Wipaire 756 fpm at 2000 lb' },
      TOW:  { v: 776 * FT, tol: 0.05, kg: 806, flaps: 'unknown', surface: 'water', src: 'Wipaire 776 ft at 1776 lb' },
      TOW2: { v: 1174 * FT, tol: 0.05, kg: 907, key: 'TOW', flaps: 'unknown', surface: 'water', src: 'Wipaire 1174 ft at 2000 lb' },
      TOW50: { v: 1294 * FT, tol: 0.05, kg: 806, flaps: 'unknown', surface: 'water', src: 'Wipaire 1294 ft at 1776 lb' },
    } },
  // EDRA / SCODA SUPER PETREL LS (912 iS). Brochure figures - the maker's own and the web summaries disagree on the
  // stall (56 km/h Wikipedia / 37 kt = 68 km/h maker) and quote 1000-1400 fpm: all solo-ish (HULL-B76 found the stall
  // and climb meet at 475 kg, one aboard, half fuel). No flaps on a Petrel.
  petrel: {
    // REPLACED 10 Nov (the user, superpetrelusa.com/specs/specifications - the maker's LS "400 SERIES" page, the 912iS
    // "Sport" column): the earlier row (Wikipedia 320 kg empty, a 1000-1400 fpm range that mixed the 914 Turbo in) was
    // wrong on the empty mass by 66 kg and on the climb by the turbo's 400 fpm
    name: 'Super Petrel LS (Rotax 912 iS, 100 hp)', mtow: 649, empty: 386, fuelL: 91, S: 15.0, powerHP: 100,
    src: 'Super Petrel USA, LS specifications (superpetrelusa.com/specs/specifications, the 912iS-100 HP column, read 10 Nov 2026): empty 850 lb standard, gross 1,430 lb land / 1,320 lb water, max cruise 100 kt, VNE 113 kt, stall 37 kt, climb 1000 fpm, glide 10:1, take-off ground/water 262/394 ft, landing ground/water 394/328 ft, 24 US gal usable; 20.83 ft long, 8.30 ft high, 29.20 ft span, 161.48 ft2, cabin 46 in',
    poh: { vr: 1.10, vy: 1.35, flapTO: 0, flapLDG: 0, brake: 0.6, note: 'no flaps' },
    rows: {
      empty: { v: 850 * LB, tol: 0.05, src: 'empty weight (standard) 850 lb - maker sheet' },
      Vs1:   { v: 37 * KT, tol: 0.05, kg: 'unknown', flaps: 'up', src: 'stall 37 kt - maker sheet (weight not stated)' },
      Vmax:  { v: 100 * KT, tol: 0.05, kg: 'unknown', power: 69 / 73.5, src: 'max cruise 100 kt (the 912iS at max continuous, 69 of its 73.5 kW) - maker sheet' },
      roc:   { v: 1000 * FPM, tol: 0.05, kg: 'unknown', src: 'max climb rate 1000 ft/min (912iS; the 914 Turbo is 1400) - maker sheet' },
      LD:    { v: 10, tol: 0.10, kg: 'unknown', prop: 'unknown', src: 'glide ratio 10:1 - maker sheet' },
      TO:    { v: 262 * FT, tol: 0.10, kg: 'unknown', flaps: 0, surface: 'paved', src: 'take-off ground 262 ft - maker sheet' },
      TOW:   { v: 394 * FT, tol: 0.10, kg: 'unknown', flaps: 0, surface: 'water', src: 'take-off water 394 ft - maker sheet' },
      LDG:   { v: 394 * FT, tol: 0.10, kg: 'unknown', flaps: 0, surface: 'paved', src: 'landing ground 394 ft (water 328 ft) - maker sheet' },
    } },
  // CHINOOK PLUS 2 (582) - an ultralight sheet, flown one-up (perf_study REAL.chinook's ruling)
  chinook: {
    name: 'Chinook Plus 2 (Rotax 582)', mtow: 476, empty: 209, fuelL: 38, S: 14.35,
    src: 'ASAP Chinook Plus 2 sheet / pilotmix (perf_study REAL.chinook): stall 35 mph, cruise 83 mph, max 95, 1200 fpm, TO 200 ft, ldg 300 ft',
    poh: { vr: 1.15, vy: 1.35, flapTO: 0, flapLDG: 0, brake: 0.6 },
    rows: {
      empty: { v: [380 * LB, 460 * LB], tol: 0.03, src: '380 lb (503) - 460 lb (582, pilotmix) empty' },
      Vs1:   { v: 35 * MPH, tol: 0.05, kg: 'unknown', flaps: 'up', src: '35 mph (32 with flaperons)' },
      V75:   { v: [72 * MPH, 83 * MPH], tol: 0.05, kg: 'unknown', src: 'cruise 72-83 mph' },
      Vmax:  { v: 95 * MPH, tol: 0.05, kg: 'unknown', src: '95 mph' },
      roc:   { v: [1000 * FPM, 1200 * FPM], tol: 0.05, kg: 'unknown', src: '1000 / 1200 fpm' },
      LD:    { v: 10, tol: 0.10, kg: 'unknown', prop: 'unknown', src: '10:1' },
      TO:    { v: [200 * FT, 250 * FT], tol: 0.05, kg: 'unknown', flaps: 0, surface: 'grass', src: '200 / 250 ft' },
      LDG:   { v: 300 * FT, tol: 0.10, kg: 'unknown', flaps: 0, surface: 'grass', src: '300 ft' },
    } },
  // SMALL-ENGINES (FLAGSHIP, 24 Nov; the user's Minimax and Lazair on the small end's engines). Brochure figures that
  // state no weight: bands. The sources disagree and the rows say so.
  minimax1100r: {
    name: 'Mini-MAX 1100R (Hirth F-33 / Polini Thor / Simonini Mini 3 class)', mtow: 254, empty: 115, fuelL: 19, S: 10.45,
    src: 'Team Mini-Max kit page + flyminimax.com/1100r + pilotmix.com/mini-max-1100r: 25 ft span, 112.5 ft2, empty 230-267 lb, gross 560 lb, stall 28-31 mph, cruise 65 mph, top 70-75 mph, Vne 100 mph, climb 1000 fpm (the 1100F on a Hirth: 650 fpm), TO roll < 100 ft, landing roll 210 ft',
    variant: 'Mini-MAX 1100R, single seat, mid wing, the official small two-strokes (Hirth F-33, Polini Thor 202 / 250 / 303, Simonini Mini 3)',
    sources: {
      maker: { what: 'Team Mini-Max / Mini-Max USA, the 1100R kit page: span, area, empty, gross, climb, stall, speeds, distances', quality: 'maker', read: '2026-11-24', url: 'https://flyminimax.com/1100r' },
      pilotmix: { what: 'pilotmix.com Mini-MAX 1100R: the same figures, a second listing', quality: 'thin', read: '2026-11-24', url: 'https://www.pilotmix.com/mini-max-1100r' },
    },
    poh: { vr: 1.15, vy: 1.30, flapTO: 0, flapLDG: 0, brake: 0.5 },
    rows: {
      empty: { v: [230 * LB, 267 * LB], tol: 0.03, src: '230-267 lb (flyminimax.com kit page; teammini-max.com 267 lb)', from: 'maker' },
      Vs1:   { v: [28 * MPH, 31 * MPH], tol: 0.05, kg: 'unknown', flaps: 'up', src: 'stall 28-31 mph', from: 'maker' },
      V75:   { v: 65 * MPH, tol: 0.08, kg: 'unknown', src: 'cruise ~65 mph', from: 'maker' },
      Vmax:  { v: [70 * MPH, 75 * MPH], tol: 0.05, kg: 'unknown', src: 'top speed 70 / 75 mph (two listings)', from: 'maker' },
      roc:   { v: [650 * FPM, 1000 * FPM], tol: 0.05, kg: 'unknown', src: '1000 fpm (the maker, its engine unstated); 650 fpm on the Hirth 1100F (an older listing)', from: 'maker' },
      TO:    { v: [70 * FT, 100 * FT], tol: 0.10, kg: 'unknown', flaps: 0, surface: 'grass', src: 'take-off roll < 100 ft', from: 'maker' },
      LDG:   { v: 210 * FT, tol: 0.10, kg: 'unknown', flaps: 0, surface: 'grass', src: 'landing roll 210 ft', from: 'maker' },
    } },
  lazair: {
    name: 'Ultraflight Lazair Series II (2 x Rotax 185, 9.5 hp)', mtow: 204, empty: 90, fuelL: 10, S: 13.3,
    variant: 'Ultraflight Lazair Series II, two Rotax 185 9.5 hp on the wing, direct drive',
    sources: {
      wiki: { what: 'en.wikipedia.org Ultraflight Lazair, Series II specifications', quality: 'encyclopedia', read: '2026-11-24', url: 'https://en.wikipedia.org/wiki/Ultraflight_Lazair' },
      allaero: { what: 'all-aero.com, Ultraflight Manufacturing Lazair (the Rotax 185 version)', quality: 'thin', read: '2026-11-24', url: 'https://all-aero.com/2025/04/27/ultraflight-manufacturing-lazair' },
      pp: { what: 'Plane & Pilot, Ultralight April 2020, the vintage series: UltraFlight Lazair', quality: 'review', read: '2026-11-24', url: 'https://planeandpilotmag.com/ultralight-april-2020-sixth-in-the-vintage-series-ultraflight-lazair/' },
      pilotmix: { what: 'pilotmix.com Lazair: stall, cruise, Vne', quality: 'thin', read: '2026-11-24', url: 'https://www.pilotmix.com/lazair' },
    },
    src: 'en.wikipedia.org/wiki/Ultraflight_Lazair (Series II: 2 x Rotax 185 9.5 hp, 36 ft 4 in, 143 ft2, empty 210 lb, MTOW 450 lb) + all-aero.com (the Rotax 185 Lazair: empty 183 lb, ~400 fpm, TO ~100 ft, stall 17-22 mph, L/D 12-13) + planeandpilotmag.com Apr 2020 (Series 2 and 3 climbed ~450-500 fpm; an owner: 200-250 fpm on 185s); pilotmix.com/lazair: stall 25 mph, cruise 40 mph, Vne 65 mph',
    poh: { vr: 1.15, vy: 1.35, flapTO: 0, flapLDG: 0, brake: 0.4 },
    rows: {
      empty: { v: [183 * LB, 210 * LB], tol: 0.03, src: '183 lb (all-aero) - 210 lb (wikipedia)', from: 'allaero' },
      Vs1:   { v: [20 * MPH, 25 * MPH], tol: 0.05, kg: 'unknown', flaps: 'up', src: 'stall 17-22 mph (all-aero), 25 mph (pilotmix)', from: 'allaero' },
      V75:   { v: [35 * MPH, 45 * MPH], tol: 0.08, kg: 'unknown', src: 'cruise ~40 mph (pilotmix)', from: 'pilotmix' },
      roc:   { v: [250 * FPM, 500 * FPM], tol: 0.05, kg: 'unknown', src: '~400 fpm (all-aero), 450-500 fpm (Plane & Pilot), 200-250 fpm (an owner on 185s)', from: 'pp' },
      LD:    { v: [12, 13], tol: 0.10, kg: 'unknown', src: 'best glide 12-13:1 (all-aero)', from: 'allaero' },
      TO:    { v: [80 * FT, 120 * FT], tol: 0.10, kg: 'unknown', flaps: 0, surface: 'grass', src: 'take-off ~100 ft (all-aero)', from: 'allaero' },
    } },
  // PILATUS PC-6/B2-H4 TURBO PORTER (FIT-PROCEDURE, the drafting table 11-16 Nov; tools/drafting/refs/pc6.json - the type
  // certificate prevails). The factsheet's figures are ISA, the STOL technique; its TO50 / LDG50 state no weight.
  // Vs0 (96 km/h, 52 KEAS at gross, full flap) is the factsheet's too - no indicator for it here: it is the card's note
  // ELECTRIC-TRAINER (FLAGSHIP, 18 Nov; the user 17 Nov: the Electric trainer, official, no real names in the game - the
  // reference keeps its sources): the Virus-type electric two-seater, POH-128 rev B00 (June 2020) and EASA TCDS A.573 issue 13
  velis: {
    name: 'Pipistrel Velis Electro (SW 128, E-811 57.6 kW, 2 x 11 kWh)', mtow: 600, empty: 428, fuelL: 0, S: 9.51,
    src: 'EASA TCDS A.573 issue 13 (section B, SW 128) + POH-128-00-40-001 rev B00: 600 kg, 9.51 m2, Vs1 51 KCAS / Vs0 45 KCAS at 600 kg, climb 647 fpm at 48 kW, VH 93 KCAS at 2300 rpm, TO 240 / 448 m, LDG 183 / 537 m (asphalt, SL ISA)',
    variant: 'Pipistrel Velis Electro (Virus SW 128): E-811-268MVLC, P-812-164-F3A 3-blade fixed pitch 1.64 m, two PB345V124E-L packs',
    sources: {
      tcds: { what: 'EASA Type Certificate Data Sheet A.573 issue 13, 19 Nov 2025 (type Virus SW 121, section B SW 128 Velis Electro): MTOW 600 kg, the E-811, the propeller, the dimensions',
              quality: 'typeSheet', read: '2026-11-16', url: 'https://www.easa.europa.eu/en/downloads/20704/en' },
      poh:  { what: 'Pipistrel POH-128-00-40-001 rev B00, June 2020 (Velis Electro): sections 1, 2, 5, 6, 7',
              quality: 'maker', read: '2026-11-16', noUrl: 'recorded by number and revision' },
    },
    poh: { vr: 1.10, vy: 1.47, flapTO: 9, flapLDG: 19, brake: 0.7, note: 'flaps +1 to take off (lift-off 50 KIAS), flaps +2 to land at 60 KIAS, power cut, brakes 1 s after touchdown' },
    rows: {
      empty: { v: 428, tol: 0.05, src: 'design empty 428 kg (POH 1-5)', from: 'poh' },
      Vs1:   { v: 51 * KT, tol: 0.05, kg: 'gross', flaps: 'up', src: '51 KCAS power off, flaps 0, 600 kg (POH 5-8)', from: 'poh' },
      // (PHYSICS-AUDIT 21 Nov: the powers the POH states are read - the E-811's 57.6 kW is its take-off rating)
      Vmax:  { v: 93 * KT, tol: 0.10, kg: 'gross', power: 49.2 / 57.6, rpm: 2300 / 2500, src: 'VH 93 KCAS at 2300 rpm, max continuous 49.2 kW (POH 5-12) - rpm-limited (read at 2300 of the motor\'s 2500 rpm), not the full-power level speed', from: 'poh' },
      roc:   { v: 3.29, tol: 0.08, kg: 'gross', power: 48 / 57.6, src: '647 fpm at VY 75 KIAS, 48 kW MCP, 600 kg (POH 5-11)', from: 'poh' },
      // (REAL-FIGURES, 18 Nov: the ground rolls and the glide - the take-off roll is the pilot-light physics evidence, the
      //  glide the drag sprint's; the figures as the proto row carried them off POH-128)
      TO:    { v: 240, tol: 0.05, kg: 'gross', flaps: 9, surface: 'paved', power: 50 / 57.6, src: 'ground roll 240 m, MPTOP 50 kW, flaps +1, asphalt, SL ISA (POH 5-9)', from: 'poh' },
      TO50:  { v: 448, tol: 0.10, kg: 'gross', flaps: 9, surface: 'paved', src: 'over 50 ft, MPTOP 50 kW, flaps +1, asphalt, SL ISA (POH 5-9)', from: 'poh' },
      LDG:   { v: 183, tol: 0.05, kg: 'gross', flaps: 19, surface: 'paved', src: 'ground roll 183 m, flaps +2, power cut, asphalt, SL ISA (POH 5-17)', from: 'poh' },
      LDG50: { v: 537, tol: 0.10, kg: 'gross', flaps: 19, surface: 'paved', src: 'from 50 ft, flaps +2, power cut, asphalt, SL ISA (POH 5-17)', from: 'poh' },
      LD:    { v: 15, tol: 0.10, kg: 'gross', prop: 'idle', src: 'best glide 15:1 (POH): the propeller as the POH flies it - not prop-free until windmilling is modelled', from: 'poh' },
    } },
  pc6: {
    name: 'Pilatus PC-6/B2-H4 Turbo Porter (PT6A-27, 550 shp)', mtow: 2800, empty: 1250, fuelL: 484, S: 30.15,
    src: 'FOCA TCDS F 56-10 issue 7 (the B2-H4 column) + Pilatus factsheet "PC-6 The world\'s leading STOL" (ISA): 2800 kg, 30.15 m2, flaps 28 / 38 deg, Vs1 58 KEAS / Vs0 52 KEAS at gross, climb 5.13 m/s, max cruise 125 KTAS, TO50 440 m, LDG50 315 m',
    // THE TRAIL (PC6-TRAIL, 16 Nov): the sources as tools/drafting/refs/pc6.json locked them (FIT-PROCEDURE's "references"
    // step, 2026-11-11: "variant locked; TCDS, factsheet, TAR"). That file keeps the TCDS's and the factsheet's titles and
    // issues, not their links: noUrl says so, and no link is guessed here
    variant: 'Pilatus PC-6/B2-H4 Turbo-Porter (the H4 index, SB 149A 1985: MTOW 2800 kg, extended composite tips, span 15.87 m) on the P&WC PT6A-27, 550 shp, Hartzell HC-B3TN-3D three-blade',
    sources: {
      tcds:      { what: 'FOCA Type Certificate Data Sheet F 56-10, issue 7, 20 Sep 2006 (PC-6 series, the B2-H4 column): MTOW 2800 kg, 30.15 m2, the PT6A-27 at 550 shp, fuel, seats, flaps',
                   quality: 'typeSheet', read: '2026-11-11', noUrl: 'tools/drafting/refs/pc6.json records the TCDS by number, issue and date, not its link' },
      factsheet: { what: 'Pilatus factsheet "PC-6 The world\'s leading STOL" (the PC-6/B2-H4, ISA): basic operating 1250 kg, Vs1 58 KEAS / Vs0 52 KEAS at gross, climb 1010 fpm, max cruise 125 KTAS, TO50 440 m, LDG50 315 m (STOL technique)',
                   quality: 'maker', read: '2026-11-11', noUrl: 'tools/drafting/refs/pc6.json records the factsheet by title, not its link' },
      tar:       { what: 'CAA New Zealand Type Acceptance Report TAR 1/21B/14 Rev 1, 8 Sep 2023 (the PC-6 series accepted on the FOCA TC)',
                   quality: 'typeSheet', read: '2026-11-11', url: 'https://www.aviation.govt.nz/assets/aircraft/type-acceptance-reports/Pilatus_PC-6.pdf' },
    },
    poh: { vr: 1.10, vy: 1.30, flapTO: 28, flapLDG: 38, brake: 0.7, note: 'the STOL technique (the factsheet\'s): rotate near the take-off flap\'s stall, full flap and firm braking to land' },
    rows: {
      empty: { v: 1250, tol: 0.08, src: 'basic operating 1250 kg, "depends on configuration" (factsheet)', from: 'factsheet' },
      Vs1:   { v: 58 * KT, tol: 0.05, kg: 'gross', flaps: 'up', src: '58 KEAS at gross (factsheet)', from: 'factsheet' },
      Vmax:  { v: 125 * KT, tol: 0.10, kg: 'unknown', src: 'max cruise 125 KTAS, altitude not stated (factsheet) - max continuous power, read as the full-power level speed', from: 'factsheet' },
      roc:   { v: 5.13, tol: 0.05, kg: 'gross', src: '1010 fpm, 5.13 m/s at gross (factsheet)', from: 'factsheet' },
      TO50:  { v: 440, tol: 0.10, kg: 'unknown', flaps: 28, surface: 'unknown', src: 'over 15 m, STOL technique, ISA (factsheet)', from: 'factsheet' },
      LDG50: { v: 315, tol: 0.10, kg: 'unknown', flaps: 38, surface: 'unknown', src: 'from 15 m, STOL technique, ISA (factsheet)', from: 'factsheet' },
    } },
};

// ---------------------------------------------------------------------------------------------------------------------
// MORE REAL AEROPLANES (REAL-FIGURES-2, 2026-11-08): the planes with a clear real parent in the game. Where a figure is
// THIN (one source, or sources that disagree by more than the band) its src says so and it carries a wide tol or range.
// ---------------------------------------------------------------------------------------------------------------------
Object.assign(REFS, {
  // DOUGLAS DC-3A (2 x P&W R-1830 1200 hp). Figures vary by variant (DC-3 / DC-3A / C-47 / DC-3C): the DC-3A is taken.
  // The top speed is quoted at altitude (230 mph at 8500 ft); a sea-level figure is not published: the band runs from
  // the 215 mph some sheets quote to the altitude figure. No stall or field figures found that state their conditions.
  // (REF-DATA 2026-11-09: the research session's rows, claude/ref-data-dc3-tigermoth reports/evidence/REF-DATA-DC3-TIGERMOTH;
  // its proposed V50 and roc1E indicators are not wired)
  dc3: {
    name: 'Douglas DC-3A (2 x P&W R-1830-S1C3-G 1200 hp)', mtow: 11431, empty: 7650, fuelL: 3111, S: 91.7, powerHP: 2400,
    src: 'A-669 via CAA NZ TAR 16/21B/17 [0.9]: 25,200 lb max (26,200 / 26,900 lb under notes 12 / 10, 13); Francillon (Wikipedia) [0.5]: 95 ft, 64 ft 5 in, 987 ft2, 16,865 lb empty, 822 US gal, 230 mph at 8,500 ft, 1,130-1,140 fpm; AOPA Pilot 6/1994 [0.6] (extract): empty as tested 16,822 lb, Vs1 67 KIAS, Vs0 62 KIAS, Vmc 77 KIAS, single-engine 200 fpm, 157 kt at 50 % / 10,000 ft; C-47 manual climb table at 25,000 lb [0.6 pending] (extract): 1,220 fpm METO, 1,410 fpm take-off power, 425 fpm one engine',
    // Vy: 110 kt IAS (fsvintageair, from the Ozark handbook / T.O. 1C-47 [0.3]) and the Flight International test climb at
    // 110 kt -> 110 / 67 = 1.64 x Vs1 (the current card has 1.40)
    poh: { vr: 1.15, vy: 1.60, climbPowerK: 1050 / 1200, flapTO: 0, flapLDG: 30, brake: 0.6, note: 'a heavy taildragger; flaps up for the take-off (C-47 practice), 1/4-1/2 flap is also used; climb at 105-110 kt IAS (Vy 110, Vx 95); the climb row at METO, 1,050 of 1,200 hp (climbPowerK)' },
    rows: {
      // the DC-3A airline empty weight: two sources 20 kg apart. The old 8,300 kg top was the C-47 / DC-3C (heavier by
      // 220-600 kg: 17,345 lb DC-3C basic empty, AOPA 2005; 18,135 lb C-47B, Francillon)
      empty: { v: [7630, 7650], tol: 0.03, src: '16,822 lb as tested (AOPA 1994 [0.6], extract) / 16,865 lb DC-3A (Francillon [0.5]); a C-47 / DC-3C is 7,870-8,230 kg' },
      Vs1:   { v: 67 * KT, tol: 0.06, kg: 'gross', flaps: 'up', src: '67 KIAS clean (AOPA Pilot 6/1994 spec box, manufacturer data [0.6], extract); IAS, weight not printed (AOPA boxes are at max gross); CL 1.68 at 25,200 lb. A C-47 manual "67 mph TAS" (garbled extract [0.3]) is not taken: CL 2.24 clean' },
      // Vs0 (not an indicator yet): 62 KIAS landing flap (AOPA 1994 [0.6]) - CL 1.96 at 25,200 lb
      Vmax:  { v: 230 * MPH, tol: 0.04, kg: 'gross', alt: 8500 * FT, src: '230 mph (200 kt) at 8,500 ft (Francillon DC-3A [0.5]); the C-47B: 224 mph at 10,000 ft at 26,000 lb. No sea-level figure is published: the row carries its altitude. (Wikipedia\'s "223 kt" is a slip for 230 mph)' },
      // the old V75 row (194-207 mph, altitude unstated) has no source that states a power or an altitude: dropped
      roc:   { v: [1130 * FPM, 1220 * FPM], tol: 0.05, kg: 'gross', power: 1050 / 1200, src: '(read at METO, 1,050 of 1,200 hp: PHYSICS-AUDIT 21 Nov) 1,130-1,140 fpm at 25,200 lb (Francillon [0.5]); 1,220 fpm at METO 1,050 hp, 25,000 lb, ISA SL (C-47 manual climb table [0.6 pending], extract). At take-off power (1,200 hp, 1-minute limit on A-669): 1,410 fpm. Light: ~1,200 fpm at 8,800 kg, 110 kt, 35 in / 2,350 rpm (Flight International [0.6])' },
      LD:    { v: 14.7, tol: 0.08, kg: 'unknown', prop: 'none', src: '(L/D)max 14.7 with CD0 0.0249 (Loftin, NASA SP-468, as commonly quoted [0.5 pending: the table was not reachable]); consistent with AR 9.14 and e 0.75; CD0 ~0.025 also derived from 230 mph at 8,500 ft on 2 x 1,050 hp' },
    } },

  // TOP RUDDER RUCKUS, the airframe sheet (B&B Sport Aviation, Top Rudder's dealer, "RUCKUS - Airframe / Performance
  // Parameters", the user 9 Nov): single place, conventional gear, 254 lb empty, 550 lb gross, 17.5 ft, 28.4 ft, 122 ft2,
  // +4/-2; Vs 24.1 mph, Vso 22, Vr 28, Vx 27, Vy 30, cruise 50 mph, Vmax 54 mph at 37 hp, climb 650 fpm, L/D 4.6 at 35 mph,
  // min sink 580 fpm at 27.3 mph, drag polar CD = 0.13 + 0.088 CL^2; take-off 350 ft, landing 300 ft; 5 gal, 2 gal/h;
  // Vne 100, Va 48 mph. The standard engine the Polini 303 ("stall speeds under 20 mph and a cruise of 50", G. Boney).
  // No weight or surface is stated for the field lengths: the sheet's own (gross, the strip unknown)
  // THE SHEET IS A CALCULATION, NOT A FLIGHT TEST (PHYSICS-AUDIT 21 Nov): on its own polar the 54 mph at 37 hp and the
  // 650 fpm at 30 mph both come out at a propeller efficiency of 0.57 - one constant, at 30 mph and at 54 - and at 30 mph
  // on a 1.6 m disc 0.57 is the actuator disc's IDEAL (no real propeller reaches it); its 24.1 mph stall needs CL 3.0 on
  // 11.33 m2 at 249 kg. The rows stay (they are the only figures) but they are a designer's sheet: a miss on its climb,
  // its stall or its roll is not evidence against the model
  ruckus: {
    name: 'Top Rudder Ruckus, standard (Polini Thor 303, 37-38 hp)', mtow: 249, empty: 115, fuelL: 19, S: 11.33, powerHP: 37,
    src: 'B&B Sport Aviation "RUCKUS - Airframe" sheet (pasted by the user 9 Nov): 254 / 550 lb, 17.5 ft, 28.4 ft, 122 ft2, Vs 24.1 mph, Vso 22, cruise 50, Vmax 54 at 37 hp, 650 fpm, L/D 4.6, TO 350 ft, LDG 300 ft, 5 gal',
    poh: { vr: 28 / 24.1, vy: 30 / 24.1, flapTO: 0, flapLDG: 20, brake: 0.6, note: 'the sheet\'s Vr 28, Vy 30 mph over its 24.1 mph stall; flaperons down for the landing (Vso 22)' },
    rows: {
      empty: { v: 115, tol: 0.05, src: '254 lb (the Part 103 airframe)' },
      Vs1:   { v: 24.1 * MPH, tol: 0.05, kg: 'gross', flaps: 'up', src: 'Vs 24.1 mph' },
      V75:   { v: 50 * MPH, tol: 0.05, kg: 'unknown', src: 'cruise 50 mph' },
      Vmax:  { v: 54 * MPH, tol: 0.05, kg: 'gross', src: 'V(Max) 54 mph at 37 hp' },
      roc:   { v: 650 * FPM, tol: 0.05, kg: 'gross', src: '650 ft/min' },
      LD:    { v: 4.6, tol: 0.10, kg: 'unknown', prop: 'none', src: 'L/D 4.6 at 35 mph (the drag polar CD 0.13 + 0.088 CL^2)' },
      TO:    { v: 350 * FT, tol: 0.10, kg: 'gross', flaps: 0, surface: 'unknown', src: '350 ft' },
      LDG:   { v: 300 * FT, tol: 0.10, kg: 'gross', flaps: 0, surface: 'unknown', src: '300 ft' },
    } },
  // RUPPERT ARCHAEOPTERYX (Ruppert Composite, Switzerland; the foot-launched microlift glider, HB-WXA). The figures are the
  // GLIDER's (the 2005 type; the maker's and the encyclopedia's): the build carries an electric pusher as the Electeryx
  // does, whose drive (~18 kg, futureDesigns/archaeopteryx/STUDY.md section 2) no source weighs - so the empty row is
  // the glider's, and the build reads heavy against it by the drive at least. Climb and take-off are the electric
  // version's (one thin source). Read 15 Nov 2026 through search excerpts (the pages themselves are outside this
  // session's network): what the excerpts state is what is written here.
  archaeo: {
    name: 'Ruppert Archaeopteryx (foot-launched glider; the build: an electric pusher, as the Electeryx)', mtow: 191, empty: 54, fuelL: 0, S: 12.8,
    variant: 'Ruppert Composite Archaeopteryx, the 2005 glider (13.6 m); the electric drive is the Electeryx\'s, unweighed',
    sources: {
      wiki:  { what: 'Wikipedia "Ruppert Archaeopteryx", Specifications (from the Sailplane Directory, the maker\'s site and flight manual): span 13.6 m, empty 54 kg, gross 160 kg, max take-off 191 kg, L/D 28, min sink 0.50 m/s, stall 30-39 km/h, cruise 57 km/h, VNE 130 km/h; pilot 55-100 kg',
               quality: 'encyclopedia', read: '2026-11-15', url: 'https://en.wikipedia.org/wiki/Ruppert_Archaeopteryx' },
      maker: { what: 'Ruppert Composite, archaeopteryx.ch: "the lightest sailplane in the World (61 kg | 134 lbs)", glide ratio 28, sink 0.5 m/s | 98 fpm',
               quality: 'maker', read: '2026-11-15', url: 'http://www.archaeopteryx.ch/en/index.php' },
      fai:   { what: 'FAI CIAM Flyer 3/2011, "The flying capabilities of the Archaeopteryx": unladen 54 kg, span 13.6 m',
               quality: 'review', read: '2026-11-15', url: 'https://www.fai.org/sites/default/files/documents/ciam-flyer_3-2011-email.pdf' },
      ostiv: { what: 'Hesselbarth & Ruppert, "Experiences with the Archaeopteryx", OSTIV 2015: the 54 kg empty includes the 6.7 kg cockpit cladding and the 5.5 kg parachute',
               quality: 'review', read: '2026-11-15', url: 'https://www.pa.op.dlr.de/ostiv/Activities/2015Hesselbarth.pdf' },
      elec:  { what: 'the Electeryx (search excerpt): take-off roll 50 m, climb 2.5 m/s fully charged, 11 min at full throttle',
               quality: 'thin', read: '2026-11-15', url: 'https://all-aero.com/2025/03/28/ruppert-composite-archaeopteryx' },
    },
    poh: { vr: 1.15, vy: 1.30, flapTO: 0, flapLDG: 0, brake: 0.3, note: 'no handbook speeds in the sources: the cub\'s ratios; its flaps are glide-path brakes (45-70 deg), not lift flaps' },
    rows: {
      empty: { v: 54, tol: 0.15, src: '54 kg, parachute and cladding in (the maker now says 61 kg: tol 15 %); the GLIDER\'s', from: ['wiki', 'fai', 'ostiv'] },
      Vs1:   { v: [30, 39], tol: 0.10, kg: 'unknown', flaps: 'unknown', src: 'stall 30-39 km/h (light to heavy pilot)', from: 'wiki' },
      LD:    { v: 28, tol: 0.10, kg: 'unknown', prop: 'none', src: 'glide ratio 28', from: ['wiki', 'maker'] },
      roc:   { v: 2.5, tol: 0.20, kg: 'unknown', src: '2.5 m/s fully charged (the Electeryx)', from: 'elec' },
      TO:    { v: 50, tol: 0.20, kg: 'unknown', flaps: 'unknown', surface: 'unknown', src: 'take-off roll 50 m (the Electeryx)', from: 'elec' },
    } },
  // SOPWITH CAMEL F.1 (Clerget 9B 130 hp). Weights and dimensions agree across sources; the speed is one database's
  // (185 km/h) and the climb is not found stated as a rate: no climb row.
  camel: {
    name: 'Sopwith Camel F.1 (Clerget 9B 130 hp)', mtow: 659, empty: 421, fuelL: 140, S: 21.46, powerHP: 130,
    src: 'historyofwar / aeropedia / flugzeuginfo (search extracts): 28 ft span, 18 ft 9 in, 8 ft 6 in, 231 ft2, 929 lb empty, 1453 lb loaded, max 185 km/h (one source, THIN)',
    poh: { vr: 1.10, vy: 1.30, flapTO: 0, flapLDG: 0, brake: 0, note: 'no flaps, no brakes on a Camel (the build may have them)' },
    rows: {
      empty: { v: 421, tol: 0.03, src: '929 lb' },
      Vmax:  { v: [182, 185], tol: 0.05, kg: 'gross', src: '185 km/h (flugzeuginfo; THIN) / 113 mph' },
    } },
  // (REF-DATA 2026-11-09: the research session's rows - the AAIB 1/2019 flight trial the anchor)
  tigermoth: {
    name: 'de Havilland DH.82A Tiger Moth (Gipsy Major I 130 hp)', mtow: 828, empty: 506, fuelL: 86, S: 22.2, powerHP: 130,
    src: 'AAIB Bulletin 1/2019 G-ADXT flight trial [0.9]: at 1,760 / 1,790 lb, take-off run 300 m, climb 650 / 500 fpm at 66 mph (2,100 / 2,050 rpm), stall 40-45 mph idle (test pilot: 45-49 mph IAS), level at 66 mph with 1,700-1,800 rpm at 2,000 ft DA; Pilot\'s Notes (ABAC c.1950, via RAF Jever [0.6], extract; and quoted by the AAIB): 1,825 lb max (1,770 aerobatic), tare 1,180 lb, stall 40 mph engine off, 2,100 rpm max climb / cruise, 160 mph max; Jackson / Bransom [0.5]: 29 ft 4 in, 23 ft 11 in, 8 ft 9 in, 239 ft2, 1,115 lb empty, 109 mph, 673 fpm, 13,600 ft',
    poh: { vr: 1.10, vy: 1.40, flapTO: 0, flapLDG: 0, brake: 0, note: 'no flaps, no brakes (a tailskid). Climb at 60 mph (club handling notes) to 66 mph (AAIB trials) = 1.33-1.47 x a 45 mph stall' },
    rows: {
      empty: { v: [506, 535], tol: 0.03, src: '1,115 lb basic (Jackson / Bransom [0.5]) to the RAF tare 1,180 lb with service equipment (Pilot\'s Notes via RAF Jever [0.6], extract)' },
      Vs1:   { v: [40 * MPH, 49 * MPH], tol: 0.03, kg: [798, 812], flaps: 'up', src: 'idle stall 40-45 mph, the test pilot "typically 45-49 mph IAS", at 1,760-1,790 lb (AAIB 1/2019 [0.9]); Pilot\'s Notes "engine off 40 mph (35 kt)" on a period ASI ([1.0] as quoted). 40 mph needs CL 1.87 at gross: the CAS stall is in the upper half of the band' },
      V75:   { v: [80 * MPH, 93 * MPH], tol: 0.05, kg: 'unknown', src: 'cruise 80-81 mph at 1,900-1,950 rpm (AAIB 9/98 G-BALX [0.9 est.]; IAOPA 2006 70 kt [0.6]; VH-BCI operator sheet 1,950 rpm [0.5]) to 90-93 mph at 2,100 rpm, max cruising (Jackson [0.5]); no source states a % power' },
      Vmax:  { v: [107 * MPH, 109 * MPH], tol: 0.05, kg: 'gross', src: '109 mph (Jackson / Bransom [0.5]; altitude not confirmed) / 107 mph (Shuttleworth; aero-web DH.82C [0.5])' },
      roc:   { v: [500 * FPM, 673 * FPM], tol: 0.03, kg: [798, 828], src: '650 fpm (G-ACDI, 2,100 rpm) and 500 fpm (G-ANNG, 2,050 rpm) at 1,760 / 1,790 lb, 66 mph (AAIB 1/2019 [0.9]); ~600 fpm at ~gross (IAOPA 2006 [0.6]); 673 fpm (Jackson / Bransom [0.5])' },
      TO:    { v: [200, 300], tol: 0.10, kg: [798, 812], flaps: 0, surface: 'grass', src: '300 m full power at 1,760-1,790 lb (AAIB 1/2019 Table 1 [0.9]; surface and wind not stated, UK grass fields); 200 m to "light on the wheels" at 40 KIAS, Old Sarum dry grass, calm, 15 C, QNH 1026 (AAIB 1/2019 p.61 [0.9]) - the lower bound' },
    },
  },
  // BOEING-STEARMAN PT-17 (Continental R-670-5 220 hp; the build's W-670 is the same engine's civil designation)
  stearman: {
    name: 'Boeing-Stearman PT-17 (Continental R-670 220 hp)', mtow: 1195, empty: 876, fuelL: 174, S: 27.6, powerHP: 220,
    src: 'globalair / tillamookair / historyofwar (search extracts): 32 ft 2 in span, 24 ft 3 in - 24 ft 9 in, 9 ft 2 in - 9 ft 8 in, 297-298 ft2, 1931-1936 lb empty, 2635-2717 lb gross, max 124 (135 one source) mph, cruise 96-106 mph, 840 fpm; stall 55 mph (perf_study REAL.stearman, THIN)',
    poh: { vr: 1.10, vy: 1.30, flapTO: 0, flapLDG: 0, brake: 0.6, note: 'no flaps' },
    rows: {
      empty: { v: [876, 878], tol: 0.03, src: '1931-1936 lb' },
      Vs1:   { v: 55 * MPH, tol: 0.08, kg: 'unknown', flaps: 'up', src: '55 mph (type data, THIN)' },
      V75:   { v: [96 * MPH, 106 * MPH], tol: 0.05, kg: 'unknown', src: 'cruise 96-106 mph' },
      Vmax:  { v: [124 * MPH, 135 * MPH], tol: 0.05, kg: 'gross', src: '124 mph (most) / 135 mph (one)' },
      roc:   { v: 840 * FPM, tol: 0.05, kg: 'gross', src: '840 fpm' },
    } },
  // CESSNA 337 SKYMASTER (2 x Continental IO-360 210 hp). THE GAME'S SKYMASTER-ALIKE IS AN ENGINE-CONFIGURATION ARCHETYPE
  // NEVER HAND-AUTHORED to the type: a light check, a few figures; it is not expected to match.
  skymaster: {
    name: 'Cessna 337 Skymaster (2 x IO-360 210 hp)', mtow: 2100, empty: 1204, fuelL: 352, S: 18.8, powerHP: 420,
    src: 'all-aero CE-337 / findaircraft / globalair (search extracts): 38 ft span, 29 ft 9 in, 201-202.5 ft2, 2615-2787 lb empty, 4400-4700 lb gross, max 172 kt (conditions unstated), 940 fpm, stall 57 kt clean, 1435 ft over 50 ft (337/337A); LIGHT CHECK',
    poh: { vr: 1.10, vy: 1.40, flapTO: 0, flapLDG: 30, brake: 0.8 },
    rows: {
      empty: { v: [1186, 1264], tol: 0.03, src: '2615-2787 lb' },
      Vs1:   { v: 57 * KT, tol: 0.05, kg: 'gross', flaps: 'up', src: '57 kt clean' },
      Vmax:  { v: 172 * KT, tol: 0.08, kg: 'gross', src: '172 kt (conditions unstated)' },
      roc:   { v: 940 * FPM, tol: 0.05, kg: 'gross', src: '940 fpm' },
      TO50:  { v: 1435 * FT, tol: 0.10, kg: 'gross', flaps: 'unknown', surface: 'paved', src: '1435 ft over 50 ft (337/337A)' },
    } },
});

// CUBCRAFTERS CC11-160 CARBON CUB SS (REAL-FIGURES-3, 2026-11-09, A0 for the user: "the STOL Cub against a real Carbon
// Cub"). The closest Carbon Cub with published figures: the light-sport model, 1320 lb gross, the CC340 180 hp (full
// power 5 min, cruise limited to 80 hp by its POH). The Rotax model (the Carbon Cub UL, 916 iS 160 hp, 600-700 kg) has no
// published performance; the EX-3 / FX-3 are 2000 lb, 186 hp aeroplanes. Every figure is a brochure / review figure:
// no weight, surface or flap stated -> weight 'unknown' (a band), THIN where one source.
Object.assign(REFS, {
  carboncub: {
    name: 'CubCrafters Carbon Cub SS (CC340 180 hp)', mtow: 599, empty: 408, fuelL: 91, S: 16.6, powerHP: 180,
    src: 'Plane & Pilot "Carbon Cub SS" (1320 lb gross, 900 lb empty, 24 gal, 2100 fpm, stall 31 mph, cruise 105-110 mph); AOPA "Light-sport brute" 2010 (1320 lb, cruise 80 hp per the POH, full power 5 min); Wikipedia CC11-160 (stall 27 kt full flap out of ground effect, 35 kt flaps up; cruise 104 kt); aeropedia (take-off roll 60 ft, landing roll 245 ft - THIN, the same figures are listed for the EX2); AvPay (climb 1500 fpm)',
    poh: { vr: 1.0, vy: 1.30, flapTO: 50, flapLDG: 45, brake: 0.8, runup: true, stopShort: true, note: 'the STOL take-off (the user, 9 Nov): full flap, the brakes held and the stick full back while the engine comes up to its full rpm (the power eased if the tail lifts), then go; full flap for the landing and the tailwheel short-field stop (FAA-H-8083-3C ch. 14: held three-point, the brakes evenly and firmly from the touchdown, the stick full back; the flaps stay down)' },
    rows: {
      empty: { v: 408, tol: 0.05, src: '900 lb (Plane & Pilot)' },
      Vs1:   { v: 35 * KT, tol: 0.05, kg: 'unknown', flaps: 'up', src: '35 kt flaps up (Wikipedia, THIN)' },
      V75:   { v: [110 * MPH, 104 * KT], tol: 0.05, kg: 'unknown', src: 'cruise 105-110 mph (Plane & Pilot) / 104 kt (Wikipedia); NOTE the POH cruise is power-limited to 80 hp' },
      roc:   { v: [1500 * FPM, 2100 * FPM], tol: 0.05, kg: 'unknown', src: '2100 fpm (CubCrafters via Plane & Pilot), 1500 fpm (AvPay)' },
      // (the user, 9 Nov: "18 m take-off roll is not reasonable. Let's go for 40-50, which seems like decent STOL performance under
      // reasonable take-off conditions" - aeropedia's 60 ft, single-source and listed for the EX2 too, read as a demonstration)
      TO:    { v: [40, 50], tol: 0.05, kg: 'unknown', flaps: 'unknown', surface: 'unknown', src: '40-50 m (the user\'s ruling, 9 Nov: a decent STOL roll in reasonable conditions; aeropedia\'s 60 ft read as a demonstration)' },
      LDG:   { v: 245 * FT, tol: 0.15, kg: 'unknown', flaps: 'unknown', surface: 'unknown', src: '245 ft (aeropedia; THIN)' },
    } },
});

// ---------------------------------------------------------------------------------------------------------------------
// GEOMETRY AND SPECS OF THE REAL AEROPLANES (REAL-FIGURES-2): what the report's two other axes compare.
//   dims:  span, length, height, S (m2), cRoot, cTip, hSpan (stab span), Sh / Sv (tail areas), track (m) - a value or
//          [lo, hi]; absent = not known (never guessed). `lengthNote` when the type's length runs spinner to rudder.
//   specs: engine (name), hp (per engine), nE, propD (m), blades, empty, mtow (kg), fuelL, seats
// ---------------------------------------------------------------------------------------------------------------------
const GEO = {
  minimax1100r: { dims: { span: 7.62, S: 10.45 },
                  specs: { engine: 'Hirth F-33 / Polini Thor / Simonini Mini 3', hp: [28, 38], nE: 1, empty: [104, 121], mtow: 254, seats: 1 } },
  lazair:   { dims: { span: 11.07, S: 13.3 },
              specs: { engine: 'Rotax 185', hp: 9.5, nE: 2, empty: [83, 95], mtow: 204, seats: 1 } },
  velis:    { dims: { span: 10.71, length: 6.47, height: 2.06, S: 9.51, hSpan: 2.18, track: 1.60 },
              specs: { engine: 'Pipistrel E-811-268MVLC', hp: 77, nE: 1, propD: 1.64, blades: 3, empty: 428, mtow: 600, seats: 2 },
              src: 'EASA TCDS A.573 issue 13 section B + POH-128 rev B00 (1-5, 7-8, 7-25)', lengthNote: 'overall (TCDS SW 128)' },
  pc6:      { dims: { span: 15.87, length: 10.9, height: 3.2, S: 30.15, cRoot: 1.9, cTip: 1.9, hSpan: 5.13, track: 3.0 },
              specs: { engine: 'P&WC PT6A-27', hp: 550, nE: 1, propD: [2.515, 2.565], blades: 3, empty: 1250, mtow: 2800, fuelL: [484, 644], seats: 11 },
              src: 'FOCA TCDS F 56-10 issue 7 (the B2-H4 column) + Pilatus factsheet (tools/drafting/refs/pc6.json)', lengthNote: 'overall; the height static, tail down' },
  cub:      { dims: { span: 10.74, length: 6.83, height: 2.03, S: 16.6, cRoot: 1.60, cTip: 1.60, hSpan: 2.90, track: 1.83 },
              specs: { engine: 'Continental A-65', hp: 65, nE: 1, propD: 1.83, blades: 2, empty: 345, mtow: 550, fuelL: 45, seats: 2 },
              src: 'J-3 type sheet (perf_study REAL.cub.dims)' },
  // (JODEL-GEO 9 Nov: the length and height as two sources give them - sprinkle.com's registry sheets 6.20 / 1.90, aeropedia
  // 6.37 / 2.10; the fuel the D.112's single tank ahead of the pilot: 60 L the maker's front tank, 65 L usable in the AAIB's
  // G-BEZZ report - the old 45 L was a thin catalogue's)
  ruckus:   { dims: { span: 8.66, length: 5.33, S: 11.33 },
              specs: { engine: 'Polini Thor 303', hp: [37, 38], nE: 1, propD: 1.6, blades: 2, empty: 115, mtow: 249, fuelL: 19, seats: 1 },
              src: 'B&B Sport Aviation RUCKUS airframe sheet; Polini Thor 303 (polinithor.com: 38 hp at 8000 rpm, 1.6 m)' },
  d112:     { dims: { span: 8.20, length: [6.20, 6.37], height: [1.90, 2.10], S: 12.7, cRoot: 1.72, cTip: 1.20, hSpan: 2.74 },
              specs: { engine: 'Continental A-65', hp: 65, nE: 1, propD: 1.83, blades: 2, empty: 320, mtow: 530, fuelL: [60, 65], seats: 2 },
              src: 'D.112 type sheet; height and stab span off the d112 reference payload (perf_study REAL.d112.dims)' },
  c172r:    { dims: { span: 11.0, length: 8.28, height: 2.72, S: 16.2, cRoot: 1.63, cTip: 1.12, hSpan: 3.40, Sh: [3.30, 3.35], Sv: 1.6, track: 2.53 },
              specs: { engine: 'Lycoming IO-360-L2A', hp: 160, nE: 1, propD: 1.905, blades: 2, empty: [721, 744], mtow: 1111, fuelL: [201, 212], seats: 4 },
              src: '172R type sheet (perf_study REAL.c172.dims) + §6 of REAL-CHECK-2026-11-07', lengthNote: 'spinner to rudder' },
  c172f:    { dims: { span: 11.0, S: 16.2, cRoot: 1.63, cTip: 1.12, hSpan: 3.40, Sh: [3.30, 3.35] },
              specs: { engine: 'Lycoming IO-360 / O-360', hp: [160, 180], nE: 1, propD: 2.083, blades: 2, empty: [797, 820], mtow: 1157, fuelL: [201, 212], seats: 4 },
              // the float itself (Wipaire's guide rev 1/18; data, not scored): the seaplane float 5.97 m long (amphibian 6.07), the
              // hull 0.58 m high and 0.74 m wide, 1,166 kg displacement a float in fresh water, 1,295 kg maximum flotation (FAR
              // 23.751, 80 % reserve, two floats), the seaplane system 138 kg, its exchange weight 76 kg
              floats: { L: 5.97, H: 0.58, B: 0.74, dispKg: 1166, maxFlotKg: 1295, systemKg: 138, exchangeKg: 76 },
              src: 'the 172R airframe + Wipline 2350, Wipaire\'s Cessna 172 Product & Modification Guide rev 1/18 (CESSNA-FINAL 8 Nov): 172R/S gross 2,550 lb (1,157 kg) on the stock engine and the McCauley 1A200/WFA8243 (82 x 43 in = 2.083 m); empty = the 172R\'s 721-744 kg + the seaplane exchange 168 lb (76 kg); it was ESTIMATED 800-900 kg' },
  pa18f:    { dims: { span: 10.73, S: 16.6, cRoot: 1.60, cTip: 1.60 },
              specs: { engine: 'Lycoming O-320', hp: [150, 160], nE: 1, blades: 2, empty: [500, 530], mtow: 806, fuelL: 136, seats: 2 },
              src: 'PA-18-150 sheet (35 ft 2.5 in, 178.5 ft2, 36 US gal); empty = landplane 930 lb + Wipaire seaplane exchange 182 lb' },
  // (HEIGHT-CONV 9 Nov: the Petrel's 2.2-2.33 m is read gear-UP - on the hull. Measured: standing on its wheels 2.74, level
  // 2.88, a blade up 2.78, on the hull 2.33 - the one convention that lands on the maker's figure, as an amphibian's drawing has it)
  petrel:   { dims: { span: 29.20 * FT, length: 20.83 * FT, height: 8.30 * FT, heightAs: 'ground', S: 15.0 },
              specs: { engine: 'Rotax 912 iS', hp: 100, nE: 1, blades: 3, empty: 850 * LB, mtow: 1430 * LB, fuelL: 24 * 3.785, seats: 2 },
              // (the user's 3-view, 10 Nov: 253 in long, 356 in span, 96 in high, 117 in stab span - most likely the XP, the
              // LS's successor: kept out of the scored row)
              src: 'Super Petrel USA LS specifications (400 series): 20.83 ft, 8.30 ft, 29.20 ft, 161.48 ft2, 24 gal usable' },
  chinook:  { dims: { span: 9.75, length: 5.38, height: 1.78, S: 14.35, cRoot: 1.47, cTip: 1.47 },
              specs: { engine: 'Rotax 582', hp: 64, nE: 1, propD: 1.73, blades: 3, empty: [172, 209], mtow: 476, fuelL: 38, seats: 2 },
              src: 'ASAP Chinook Plus 2 sheet (perf_study REAL.chinook.dims)' },
  dc3:      { dims: { span: 28.96, length: [19.43, 19.71], height: 5.16, S: 91.7 },
              specs: { engine: 'P&W R-1830 Twin Wasp', hp: 1200, nE: 2, propD: 3.51, blades: 3, empty: [7650, 8300], mtow: 11431, fuelL: 3111, seats: [21, 32] },
              src: 'DC-3A (search extracts above); Hamilton Standard 23E50 11 ft 6 in; 822 US gal' },
  camel:    { dims: { span: 8.53, length: 5.71, height: 2.59, S: 21.46 },
              specs: { engine: 'Clerget 9B', hp: 130, nE: 1, blades: 2, empty: 421, mtow: 659, seats: 1 },
              src: 'Camel F.1 (search extracts above)' },
  tigermoth:{ dims: { span: 8.94, length: 7.29, height: 2.68, S: 22.2 },
              specs: { engine: 'de Havilland Gipsy Major', hp: 130, nE: 1, blades: 2, empty: 506, mtow: 828, fuelL: 86, seats: 2 },
              src: 'DH.82A (search extracts above); fuel 19 imp gal (THIN)' },
  // (HEIGHT-CONV 9 Nov: the PT-17's 9 ft 2 in is its LEVEL height - the REF_MATCH model, gear down in flying attitude,
  // measures 2.79 m tall after scaling by the span (refs/stearman.json's height anchor x 0.998); standing tail down it is 2.59)
  stearman: { dims: { span: 9.80, length: [7.39, 7.54], height: [2.79, 2.95], heightAs: 'level', S: [27.6, 27.7] },
              specs: { engine: 'Continental R-670 / W-670', hp: 220, nE: 1, blades: 2, empty: [876, 878], mtow: [1195, 1232], fuelL: 174, seats: 2 },
              src: 'PT-17 (search extracts above); fuel 46 US gal (THIN)' },
  ls4:      { dims: { span: 15.0, length: [6.66, 6.83], height: [1.26, 1.43], S: 10.5 },
              specs: { engine: 'none (an engineless sailplane: winch or aerotow)', nE: 0, empty: 238, mtow: 525, fuelL: 0, seats: 1 },
              src: 'Wikipedia "Rolladen-Schneider LS4" (read 2026-11-16): span 15 m, 10.5 m2, length 6.83 m and height 1.26 m (the LS4), the LS4-b\'s fuselage 6.66 m and fin raised to 1.43 m - the ranges hold both; mtow the LS4-b\'s 525 kg (thin, REFS.ls4.sources.manual)' },
  archaeo:  { dims: { span: 13.6, S: 12.8 },
              specs: { engine: 'electric pusher (the Electeryx\'s ~10.5 kW)', hp: 14, nE: 1, empty: 54, mtow: 191, fuelL: 0, seats: 1 },
              src: 'Wikipedia (span 13.6 m, 12.8 m2, AR 14.5; futureDesigns/archaeopteryx/STUDY.md section 1); the motor 10.5 kW (Wikipedia, via the study)' },
  carboncub:{ dims: { span: 10.36, S: 16.6 },
              specs: { engine: 'CubCrafters CC340', hp: 180, nE: 1, blades: 2, empty: 408, mtow: 599, fuelL: 91, seats: 2 },
              src: 'Carbon Cub SS: 34 ft span (Wikipedia CC11-160), wing area as the Cub family (THIN); 1320 lb / 900 lb / 24 gal' },
  skymaster:{ dims: { span: [11.58, 11.63], length: 9.07, height: 2.84, S: [18.7, 18.8] },
              specs: { engine: 'Continental IO-360', hp: 210, nE: 2, blades: 2, empty: [1186, 1264], mtow: [1996, 2132], seats: [4, 6] },
              src: 'Cessna 337 (search extracts above); LIGHT CHECK' },
};
for (const k in GEO) if (REFS[k]) Object.assign(REFS[k], { dims: GEO[k].dims, specs: GEO[k].specs, geoSrc: GEO[k].src, lengthNote: GEO[k].lengthNote || null });

// ---------------------------------------------------------------------------------------------------------------------
// THE PLANES real_check flies. `file`: the build, loaded through the load door (_load_build.js); `card`: an archetype
// card (designBake -> the load door's birth envelope). `ref`: the REFS row. `water`: it takes off from water.
// `official`: on builds/lists/plane_lists.json's official list. `engineNote`: when the build's engine is not the type's.
// ---------------------------------------------------------------------------------------------------------------------
// THE LIST'S FILES ARE THE REPRODUCTIONS (the user via A0, 12 Nov: "yes to all" on FLAGSHIP's plane canon): the Cub is list 1's
// cub_2026-09-20_corrected and the PA-18 floats list 25's; the 1.60 m chord cards stay NEXT (rows 48 / 49: `next`, hidden
// behind the list's file in the report until they replace it).
// listRow (A0, 11 Nov): the plane list's row n (builds/lists/plane_lists.json) of the same TYPE, so GATE PLANELISTS can
// check both sides; null = no list row (jodel_geo, the floats Cessnas, the Ruckus). Where the row's file differs from
// `file` (the Cub 1 / Jodel 2 / PA-18 25 / Petrel 41) or its blob does, see reports/REAL-FIGURES-CANON.md.
const PLANES = {
  // ELECTRIC-TRAINER (FLAGSHIP, 18 Nov): the user's official Electric trainer (row 61), its outside off the Virus three-view
  etrainer: { listRow: 61, label: 'Electric trainer (a Virus-type electric two-seater; the drafting table + POH-128)', short: 'Electric trainer', file: 'builds/candidates/electric_trainer.json', ref: 'velis',
              note: 'the outside fitted to the type three-view at level 2; the drive, packs and cabin from POH-128; its wing buckles at 3.5 g in the sandbag test (REF_MATCH section 7)' },
  // FIT-PROCEDURE (16 Nov): the drafting table's PC-6 on its oleo tailwheel (PC6-OLEO: the 30.5 kg tail gear, CG 7.7 cm aft)
  pc6:      { listRow: 57, label: 'Pilatus PC-6/B2-H4 Turbo Porter (the drafting table, the oleo tailwheel; candidate)', short: 'PC-6 Turbo Porter', file: 'builds/candidates/pc6_drafting_2026-11-11.json', ref: 'pc6', group: 'turboprop',
              // PC6-MTOW (A0 16 Nov): the type's own MTOW loading - every seat, the 492 L wing tank full, the rest as freight on the
              // cabin floor's front (the first row's station, +3050 mm: TCDS 2.52 'the entire cabin may be used as freight space')
              mtowCase: { topAt: [0, 1], label: 'every seat, the wing tanks full, the rest as freight at the cabin front' },
              note: 'fitted to the TCDS and the three-view (DRAFTING_TABLE.md); the factsheet Vs0 96 km/h (full flap, gross) has no indicator' },
  // PC-6 ON WIPLINE 6100 AMPHIBIANS (FIT-PROCEDURE, 17 Nov; the user: "we're gonna benchmark the PC6 and the one with
  // floats ... we didn't find good figures, so we just checked the weight of the floats"): a BENCHMARK, not a validation -
  // no published PC-6 float figures; it reads the land type's reference (the TCDS's limits hold on floats), both halves
  // flown, and the type's own MTOW loading (PLANES.pc6's: the freight at the cabin front)
  pc6f:     { listRow: 58, label: 'Pilatus PC-6 on Wipline 6100 amphibious floats (benchmark: the land reference; no float figures published)', short: 'PC-6 on Wiplines', file: 'builds/candidates/pc6_floats_2026-11-13.json', ref: 'pc6', group: 'seaplane', water: true, land: true,
              // (PHYSICS-AUDIT 21 Nov: a LIGHT check - its performance is read against the LANDPLANE's figures, so it is
              //  measured and shown but left out of the scores and the physics signals)
              light: true,
              mtowCase: { topAt: [0, 1], label: 'every seat, the wing tanks full, the rest as freight at the cabin front' },
              note: 'the drafting table\'s PC-6 on Wiplines (the floats\' weight checked against Wipline\'s 6100 figures); a benchmark beside the land PC-6' },
  cub:      { listRow: 1, label: 'Piper Cub (official)', short: 'Piper Cub', file: 'builds/cub_2026-09-20_corrected.json', ref: 'cub', official: true },
  // (the user, 9 Nov: the J-3's chord, 1.60 m; the shipped file is the calibration datum of 105 checks, so the candidate
  // stands in the report in its place until the user promotes it)
  cub160:   { listRow: 48, supersededBy: 'cub', next: true, label: 'Piper Cub, J-3 chord 1.60 m (candidate; the shipped Cub has 1.70)', short: 'Piper Cub', file: 'builds/candidates/cub_chord160.json', ref: 'cub' },
  jodelg:   { listRow: null, label: 'Jodel D112: the D.112 wing, length and 60 L tank (candidate)', short: 'Jodel D112', file: 'builds/candidates/jodel_geo.json', ref: 'd112' },
  jodel:    { supersededBy: 'jodelg', label: 'Jodel D112 (official)', file: 'builds/jodel_2026-09-20_corrected.json', ref: 'd112', official: true },
  cessna:   { dropped: 'the user 8 Nov: the corrected 172 is the Cessna; B-CESS is dismissed', label: 'Metal Cessna B-CESS (official)', file: 'builds/cessna172r_2026-11-08.json', ref: 'c172r', official: true,
              engineNote: 'the build flies an O-540 235 hp (the type: IO-360 160 hp) on an 18.4 m2 wing (16.2): power-bound rows are not like for like', cgSweep: true },
  cessnaF:  { dropped: 'the user 8 Nov: dismissed; a Cessna on Wipline 2350 floats is to be rebuilt from the corrected 172', label: 'Metal Cessna on floats (official)', file: 'builds/cessna172_floats_2026-11.json', ref: 'c172f', official: true, water: true,
              engineNote: 'O-540 235 hp against the 160-180 hp the references cover' },
  pa18f160: { listRow: 49, supersededBy: 'pa18f', next: true, label: 'PA-18 on floats, chord 1.60 m (candidate; the shipped one has 1.70)', short: 'PA-18 on floats', file: 'builds/candidates/pa18_floats_chord160.json', ref: 'pa18f', water: true,
              engineNote: 'O-320 150 hp against Wipaire\'s 160 hp; EDO-style seaplane floats against Wipline amphibians' },
  pa18f:    { listRow: 25, label: 'PA-18 on floats (official)', short: 'PA-18 on floats', file: 'builds/pa18_floats_2026-10-23.json', ref: 'pa18f', official: true, water: true,
              engineNote: 'O-320 150 hp against Wipaire\'s 160 hp; EDO-style seaplane floats against Wipline amphibians' },
  petrel:   { label: 'Super Petrel V4.1 (claude/hull-types, 7 Nov)', file: 'tools/fixtures/test_copies/superpetrel_V4_1.json', ref: 'petrel', water: true, land: true, supersededBy: 'petrelL',
              branch: 'claude/hull-types', note: 'not on master: run from a worktree of claude/hull-types (its core, its rows)' },
  chinook:  { supersededBy: 'chinookm', label: 'Chinook (official, out of the battery)', file: 'builds/chinook_2026-09-21_corrected.json', ref: 'chinook', official: true },
  // REAL-FIGURES-2 (2026-11-08): the planes with a clear real parent
  // MASS-SCALE / TAIL-RETRACT (2026-11-09, claude/practical-cerf-7fjpwp): the candidates standing in for their cards
  ruckus:   { listRow: 53, label: 'Top Rudder Ruckus Solo 103 (from Rufus)', short: 'Ruckus Solo 103', file: 'builds/candidates/ruckus_std_2026-11-09.json', ref: 'ruckus', group: 'ultralight' },
  ruckusbc: { listRow: 54, label: 'Top Rudder Ruckus Back-Country (from Rufus)', short: 'Ruckus Back-Country', file: 'builds/candidates/ruckus_2026-11-09.json', ref: 'ruckus', group: 'ultralight',
              // (PHYSICS-AUDIT 21 Nov: a LIGHT check - a 64 hp aeroplane read against the 37 hp sheet)
              light: true,
              note: 'scored against the Ruckus reference (the Solo 103 figures): no Back-Country figures sourced yet' },
  dc3r:     { listRow: 12, label: 'DC-3-alike: the radial cowl, mains retracting into the nacelles, airliner-furnished, constant-speed (candidate)', short: 'DC-3', file: 'builds/candidates/dc3_2026-10.json', ref: 'dc3', group: 'historical' },
  chinookm: { listRow: 112, label: 'Chinook, pull-start (no battery, generator or starter; candidate)', short: 'Chinook', file: 'builds/chinook_2026-09-21_corrected.json', ref: 'chinook', group: 'ultralight' },
  tigermothm:{ listRow: 10, label: 'Tiger Moth-alike, no electrics as built (candidate)', short: 'Tiger Moth', file: 'builds/candidates/tigermoth_2026-10.json', ref: 'tigermoth', group: 'biplane' },
  camelm:   { listRow: 11, label: 'Camel-alike, no electrics as built (candidate)', short: 'Camel', file: 'builds/candidates/camel_2026-10.json', ref: 'camel', group: 'biplane' },
  dc3:      { supersededBy: 'dc3r', label: 'DC-3-alike (candidate)', file: 'builds/candidates/dc3_2026-10.json', ref: 'dc3', group: 'historical' },
  stearman: { listRow: 9, label: 'Stearman-alike (candidate)', file: 'builds/candidates/stearman_2026-10.json', ref: 'stearman', group: 'biplane' },
  tigermoth:{ supersededBy: 'tigermothm', label: 'Tiger Moth-alike (candidate)', file: 'builds/candidates/tigermoth_2026-10.json', ref: 'tigermoth', group: 'biplane' },
  camel:    { supersededBy: 'camelm', label: 'Camel-alike (candidate)', file: 'builds/candidates/camel_2026-10.json', ref: 'camel', group: 'biplane' },
  // THE LS4-ALIKE (the Archaeopteryx branch, 16 Nov): the card's build against the LS4-b
  ls4:      { listRow: 97, label: 'LS4-alike (candidate)', file: 'builds/candidates/ls4_2026-11.json', ref: 'ls4', group: 'glider',
              note: 'engineless, 170 L of water, airbrakes, CS-22 strength: 230 kg empty against 238; its glide waits for the drag study' },
  birdman:  { dropped: 'the user 8 Nov: not needed (it is the Chinook as first built)', label: 'Birdman (candidate: the Chinook as found)', file: 'tools/fixtures/test_copies/build_v10_birdman_2026-09-18.json', ref: 'chinook', group: 'ultralight',
              note: 'the user\'s birdman.json before the 21 Sep corrections (the official Chinook is its corrected file)' },
  skymaster:{ dropped: 'the user 8 Nov: not wanted in the set', label: 'Skymaster-alike (archetype card)', card: 'skymaster', ref: 'skymaster', group: 'archetype',
              note: 'an engine-configuration archetype, never hand-authored to the type: a light check' },
  // PETREL-LS (10 Nov): the V4.2, fitted round by round to the maker's three LS drawings (reports/evidence/PETREL-LS-2026-11-10)
  archaeo:  { listRow: 85, label: 'Ruppert Archaeopteryx, HB-WXA (the Archaeopteryx study, 10 Nov; an electric pusher)', short: 'Archaeopteryx', file: 'builds/archaeopteryx_2026-11-10.json', ref: 'archaeo', group: 'ultralight' },
  petrel42: { listRow: 41, label: 'Super Petrel V4.2 (fitted to the maker\'s LS drawings, 10 Nov)', short: 'Super Petrel', file: 'builds/candidates/superpetrel_V4_2.json', ref: 'petrel', water: true, land: true, group: 'seaplane' },
  petrelL:  { label: 'Super Petrel V4.1, land (claude/seaplanes-merge; PROVISIONAL)', file: 'tools/fixtures/test_copies/superpetrel_V4_1.json', ref: 'petrel', land: true, supersededBy: 'petrel42',
              branch: 'claude/seaplanes-merge', provisional: true, note: 'not flyable on water on that branch yet: land figures only, to redo once it flies' },
  c172rf:   { listRow: null, dropped: true, test: true, label: '172R on Wipline 2350 floats, STC prop (G3390, 20 Oct)', short: '172R on Wipline 2350', file: 'tools/fixtures/test_copies/c172r_wipline2350_stcprop_2026-10-20.json', ref: 'c172f', water: true,
              note: 'HYDRO-TRIM\'s stock 172R on the catalogue-exact Wipline 2350s with the STC 82 x 43 prop: the floats Cessna that exists today, until FLAGSHIP\'s rebuild lands' },
  carboncubss: { listRow: 47, label: 'Carbon Cub SS (CC340, built to the type)', short: 'Carbon Cub SS', file: 'builds/candidates/carbon_cub_ss.json', ref: 'carboncub',
              note: 'REAL-FIGURES-3, the user 9 Nov: the CC340 built from the engine dials (the O-320 chassis on the CC340 stroke, 340 in3, 2700 rpm, the new tune 1.09 and build 0.88 dials: 180 hp, 120 kg), a 2-blade carbon 2.03 m, VGs only (no slot, droop or drooped tips), the new STOL flap (plain, to 50 deg), a Super Cub-sized tail, 29 in tundras, 91 L in the wing roots, one 7 in glass PFD/MFD with round ASI / ALT / VSI (builds/candidates/carbon_cub_ss.edits.json)' },
  // (the user, 9 Nov: the STOL Cub is a Cub with a kit, not a Carbon Cub - kept, measured, no longer compared: the Carbon
  // Cub SS is the aeroplane that IS a real one)
  stolcub:  { supersededBy: 'carboncubss', label: 'STOL Cub (official)', short: 'STOL Cub', file: 'builds/candidates/stol_cub_showcase.json', ref: 'carboncub', official: true,
              engineNote: 'a Rotax 915 iS (141 hp turbo) where the Carbon Cub SS has the CC340 180 hp (the Carbon Cub UL\'s 916 iS is the Rotax analogue, unpublished)' },
  c172x:    { supersededBy: 'c172v2', label: 'Cessna 172 corrected (internal)', short: 'Cessna 172 corrected', file: 'tools/fixtures/test_copies/cessna172_2026-09-20_corrected.json', ref: 'c172r',
              note: 'the 20 Sep corrected 172 (IO-360 dials, 16.5 m2): the like-for-like 172R comparison the official B-CESS cannot be' },
  // CESSNA-FINAL (FLAGSHIP, 8 Nov): the corrected 172 + seven build rows - the lowered aft roof, 212 L at the wing root,
  // the DRAWN stab to the 172R's 3.40 m / 3.30 m2 (stSpan 1.19 -> 1.264: the join measures the drawing, spec.tail does not
  // survive a load), 'standard' seats, the 'full' trim (a 172 as delivered), V2-172. No generator change yet (Part 2)
  c172v2f:  { listRow: null, branch: 'claude/cessna-final', label: 'Cessna 172 V2-172 on Wipline 2350 floats (draft)', short: 'V2-172 floats', file: 'builds/cessna172r_floats_2026-11-08.json', ref: 'c172f', water: true,
              note: 'CESSNA-FINAL step 4 (draft): the land V2 + the G3390 float rows, the float system at Wipaire\'s 138 kg; flapless at gross (CG 45 % MAC) until A1' },
  // T-RUEX (27 Dec, A0's (A)): list:50 is the user's own card of 26 Dec - the user 26 Dec, relayed by A0 27 Dec: "replace our truex with this one", "I have only changed the looks ... not necessary to fully recertification" -
  // so the tested Cessna is that file; the 8 Nov file stays for the tools that read it (plane_lists: a hidden test copy)
  c172v2:   { listRow: 50, label: 'Cessna 172 V2-172 (land, build rows)', short: 'Cessna 172 V2-172', file: 'builds/cessna172r_2026-12-26.json', ref: 'c172r',
              note: 'CESSNA-FINAL step 2: the corrected 172 on build rows only; the empty CG still aft (the aluminium generator\'s A1)' },
};

// ---------------------------------------------------------------------------------------------------------------------
// THE HISTORY: every plane ever compared to its real figures, with the numbers measured then (ours / theirs as printed
// in the source), the date, the build and the report. `alive`: the build still exists and real_check can re-run it.
// Units: kg, km/h, m/s, m. `flown` = the game's pilot (the circuit); everything else the bench's probes.
// ---------------------------------------------------------------------------------------------------------------------
const HISTORY = [
  // PERF-STUDY 2026-09-15 §2 (birth spec, before the four chantiers) and §6 (joined, after G428-G431): the 12 cards
  ...[
    ['cub',       'Piper J-3C-65 Cub',      [331, 70, 126, 146, 2.3, 8.9, 224], [354, 65, 126, 145, 2.4, 9.4, 122], 'card (archetype)', 'yes (card; the official Cub is a build since 20 Sep)'],
    ['pietenpol', 'Pietenpol Air Camper',   [326, 71, 123, 144, 2.5, 8.0, 230], [339, 68, 143, 162, 3.2, 9.2, 131], 'card', 'card only if the archetype still exists'],
    ['tigermoth', 'DH.82 Tiger Moth',       [506, 70, null, 114, 0.3, 8.3, 389], [574, 69, 146, 170, 3.0, 8.7, 144], 'card', 'card; a REF_MATCH build in candidates (tigermoth_2026-10)'],
    ['stearman',  'Boeing-Stearman PT-17',  [786, 77, 230, 256, 11.0, 8.7, 80], [894, 77, 158, 183, 3.7, 7.9, 150], 'card', 'card; a REF_MATCH build in candidates (stearman_2026-10)'],
    ['d119',      'Jodel D.119 (card "jodel" until G445.4)', [374, 84, 154, 177, 3.3, 9.3, 248], [348, 84, 182, 203, 4.4, 11.4, 154], 'card', 'no: the card is the D.112 since G445.4'],
    ['c172',      'Cessna 172R',            [412, 94, 181, 207, 4.0, 9.3, 247], [640, 95, 203, 230, 4.0, 11.0, 222], 'card', 'card'],
    ['caravan',   'Cessna 208 Caravan',     [558, 94, 282, 304, 17.2, 11.3, 90], [1179, 143, 282, 308, 5.6, 12.3, 470], 'card', 'card'],
    ['rv',        "Van's RV-7",             [435, 94, 194, 218, 5.7, 9.3, 187], [484, 93, 240, 263, 7.3, 12.5, 188], 'card', 'card'],
    ['savannah',  'ICP Savannah S',         [302, 77, 131, 156, 2.2, 8.2, 238], [370, 77, 144, 166, 2.7, 8.7, 172], 'card', 'card'],
    ['mw5',       'Whittaker MW5',          [283, 61, 110, 128, 3.0, 7.0, 87], [213, 55, 100, 116, 3.2, 6.7, 67], 'card', 'card'],
    ['da62',      'Diamond DA62 (engine differs)', [652, 98, 233, 256, 9.8, 10.9, 139], [973, 129, 237, 264, 4.2, 12.1, 425], 'card', 'card'],
    ['beaver',    'DHC-2 Beaver',           [660, 77, 246, 271, 11.8, 11.3, 87], [1115, 115, 238, 267, 5.2, 11.0, 444], 'card', 'card'],
  ].map(([key, name, a, b, build, alive]) => ({ key, name, date: '2026-09-15', src: 'reports/PERF-STUDY-2026-09-15.md §2 (birth) / §6 (joined, after G428-G431)', build, alive,
          then: { empty: a[0], Vs1: a[1], V75: a[2], Vmax: a[3], roc: a[4], LD: a[5], TO: a[6] },
          after: { empty: b[0], Vs1: b[1], V75: b[2], Vmax: b[3], roc: b[4], LD: b[5], TO: b[6] } })),
  { key: 'cub', name: 'Piper Cub, the user\'s NewCub corrected', date: '2026-09-20', build: 'builds/cub_2026-09-20_corrected.json', alive: 'yes - the official Cub',
    src: 'reports/CUB-STUDY-2026-09-20.md (+ .corrected.txt)', ref: 'J-3C-65 at MTOW 550 kg',
    then: { empty: 352, Vs1: 62, V75: 126, Vmax: 145, roc: 2.5, LD: 9.6, CdS: 0.80, TO: 106, TO50: 160, T0: 1215 },
    flown: { TO: 145, climb: 2.1, LDG: 170, cruise: '113 at thr 0.71' } },
  { key: 'cub', name: 'Piper Cub (accuracy sheet)', date: '2026-09-21', build: 'builds/cub_2026-09-20_corrected.json', alive: 'yes', src: 'reports/ACCURACY-SHEET-2026-09-21.html',
    then: { empty: 354, S: 17.6, Vs1: 62, V75: 123, Vmax: 142, roc: 2.4, LD: 9.4, T0: 1215, TO: 118 }, flown: { TO: 144, climb: 1.9, LDG: 79 }, balance: 'CG 23 %, NP 40 %' },
  { key: 'jodel', name: 'Jodel D.112, the user\'s Jodel1050v1 corrected', date: '2026-09-20', build: 'builds/jodel_2026-09-20_corrected.json', alive: 'yes - the official Jodel',
    src: 'reports/JODEL-STUDY-2026-09-20.md', ref: 'D.112 at MTOW 530 kg (Vs1 then 56)',
    then: { empty: 338, S: 13.8, Vs1: 72, V75: 134, Vmax: 160, roc: 2.0, LD: 9.0, CdS: 0.55, TO: 197, TO50: 272 },
    flown: { TO: 287, climb: 1.6, LDG: 87, cruise: '124 at thr 0.82' }, balance: 'CG 34 %, SM 2 % (G445.7-8: 29 %, 7 %)' },
  { key: 'jodel', name: 'Jodel D.112 (accuracy sheet)', date: '2026-09-21', build: 'builds/jodel_2026-09-20_corrected.json', alive: 'yes', src: 'reports/ACCURACY-SHEET-2026-09-21.html',
    then: { empty: 341, S: 13.8, Vs1: 72, V75: 134, Vmax: 159, roc: 2.0, LD: 9.0, T0: 1039, TO: 183 }, flown: { TO: 262, climb: 1.4, LDG: 243 }, balance: 'CG 27 %, NP 31 %' },
  { key: 'c172x', name: 'Cessna 172, the user\'s build corrected (IO-360 dials, 159 hp)', date: '2026-09-20', build: 'tools/fixtures/test_copies/cessna172_2026-09-20_corrected.json', alive: 'yes - internal ("retired, kept for the gates")',
    src: 'reports/C172-STUDY-2026-09-20.md §1.1', ref: '172R at MTOW 1111 kg',
    then: { empty: 664, S: 16.5, Vs1: 93, V75: 193, Vmax: 220, roc: 3.3, LD: 11.1, CdS: 0.56, TO: 301, TO50: 410 },
    flown: { TO: 428, climb: 2.5, LDG: 227, cruise: '180 at thr 0.83' } },
  { key: 'cessna', name: 'Cessna 172, the user\'s build AS FOUND (= the official B-CESS file), on the io360 row', date: '2026-09-20', build: 'builds/cessna172r_2026-11-08.json (engine swapped to io360_mccauley for the run)', alive: 'yes - the official Metal Cessna (on its own O-540)',
    src: 'reports/C172-STUDY-2026-09-20.md §1.1', ref: '172R at MTOW 1111 kg',
    then: { empty: 632, S: 18.4, Vs1: 89, V75: 194, Vmax: 219, roc: 4.0, LD: 10.4, CdS: 0.65, TO: 215, TO50: 305 },
    flown: { TO: 266, climb: 3.2, LDG: 384, cruise: '173 at thr 0.73' }, note: 'as saved (O-540 235 hp): ROC 6.8 (shakedown), TO 150 (shakedown)' },
  { key: 'c172x', name: 'Cessna 172R (accuracy sheet: the corrected build)', date: '2026-09-21', build: 'tools/fixtures/test_copies/cessna172_2026-09-20_corrected.json', alive: 'yes', src: 'reports/ACCURACY-SHEET-2026-09-21.html',
    then: { empty: 641, S: 16.5, Vs1: 93, V75: 194, Vmax: 221, roc: 3.3, LD: 11.2, T0: 2198, TO: 264, TO50: 370 }, flown: { TO: 308, climb: 2.5, LDG: 206 }, balance: 'CG 35 %, NP 56 %' },
  { key: 'chinook', name: 'Chinook Plus 2, the user\'s birdman corrected', date: '2026-09-21', build: 'builds/chinook_2026-09-21_corrected.json', alive: 'yes - official, out of the battery',
    src: 'reports/CHINOOK-STUDY-2026-09-21.md §1 (at MTOW) + ACCURACY-SHEET (at the sheet\'s 340 kg)',
    then: { empty: 219, S: 13.1, Vs1: 58, V75: 125, Vmax: 140, roc: 5.0, LD: 7.7, T0: 1324, TO: 52 }, flown: { TO: 101, climb: 2.5, LDG: 74 } },
  { key: 'c172f', name: 'Cessna 172R on Wipline 2350 (STC prop, 1157 kg) - water', date: '2026-10-20', build: 'tools/fixtures/test_copies/c172r_wipline2350_stcprop_2026-10-20.json', alive: 'yes (GATE HYDROTRIM\'s)',
    src: 'HANDOVER G3440-G3443 (HYDRO-TRIM), hydro_trim_table.js', then: { TOWs: 30.7, TOW: 442 }, note: 'POH technique; the rig technique 38.8 s / 687 m; the game\'s pilot (float Cessna, cessnaFloatsWOrks) lifts at 22.3 s' },
  { key: 'pa18f', name: 'PA-18 on floats - water', date: '2026-11-03', build: 'builds/pa18_floats_2026-10-23.json (753 kg)', alive: 'yes - official',
    src: 'reports/evidence/FLOATS-CLASSIC/water_runs_node.txt', then: { TOWs: 22.6, TOW: 235 }, note: 'the game\'s pilot, EDO-classic and Wipline styles alike (235 / 236 m); no reference was set then' },
  { key: 'petrel', name: 'Super Petrel B54 (flying boat, no wheels)', date: '2026-11-06', build: 'builds/candidates/superpetrel_V0.json (= b54) on claude/hull-types', alive: 'on claude/hull-types',
    src: 'claude/hull-types reports/PETREL-STUDY-2026-11-06.md', ref: 'at 600 kg',
    then: { empty: 338, S: 14.5, Vs1: 75, V75: 162, Vmax: 184, roc: 3.9, LD: 9.7, CdS: 0.61 }, water: { TOWs: 25.1 } },
  { key: 'petrel', name: 'Super Petrel V2 solo, half fuel (475 kg)', date: '2026-11-06', build: 'V2 card (HULL-B76)', alive: 'on claude/hull-types',
    src: 'claude/hull-types HANDOVER HULL-B76', then: { Vs1: 67, V75: 166, Vmax: 186, roc: 5.5, TO: 74 }, flown: { TO: 119, climb: 4.1, LDG: 290 } },
  { key: 'petrel', name: 'Super Petrel V3 / V4 / V4.1 at gross', date: '2026-11-07', build: 'superpetrel_V3 / V4 / V4_1.json', alive: 'on claude/hull-types (V4.1 the final)',
    src: 'claude/hull-types HANDOVER HULL-B80', then: { empty: '373 / 380 / 380', roc: '3.9 / 4.0 / 4.0', V75: '161 / 164 / 164', Vmax: '183 / 186 / 186', CdS: '0.62 / 0.59 / 0.59', LD: '9.7 / 9.9 / 9.9' },
    flown: { TO: '180 / 183 / 182', climb: '2.7 / 2.7 / 2.9', LDG: '258 / 368 / 363' }, water: { TOWs: '25.7 / 26.6 / 26.3' } },
];

// ---------------------------------------------------------------------------------------------------------------------
// THE CAMPAIGN'S WRITTEN FINDINGS (tools/real_report.js prints them): `_global` under the global view, `_conclusion` and
// `_next` in "Conclusions and next steps", one list per PLANES key in that plane's section. HTML allowed (inline only).
// Rewrite them each campaign; the numbers around them are recomputed by the report every time.
// ---------------------------------------------------------------------------------------------------------------------
const NOTES = {
  _global: [
    '<b>The set</b> (every plane with a clear real parent, after the user\'s cut of 8 Nov): the official Cub, Jodel D112, PA-18 on floats and Chinook; <b>the corrected Cessna 172</b> (the Cessna of the set: the metal B-CESS and its float version are dismissed, a Cessna on Wipline 2350 floats is to be rebuilt from the corrected one) and, until then, HYDRO-TRIM\'s 172R on catalogue-exact Wipline 2350s; the candidates DC-3-alike and the three old biplanes (Stearman-, Tiger Moth- and Camel-alikes, the REF_MATCH recreations); the <b>Super Petrel V4.2</b> (fitted to the maker\'s LS drawings, land and water) and the <b>Top Rudder Ruckus</b> (from Rufus). The Birdman and the Skymaster-alike are out. <b>The canon (the user via A0, 12 Nov, "yes to all")</b>: the Cub and the PA-18 floats are the plane list\'s files (list 1 and 25); their 1.60 m chord cards are NEXT (48 / 49), not shown; the 20 Oct 172R on Wipline floats is a TEST plane (the Cessna-on-floats reproduction will be FLAGSHIP\'s V2 floats draft). <b>Final versions (11 Nov)</b>: every plane is measured on the build file its PLANES row names, all of them committed on claude/practical-cerf-7fjpwp and re-flown on 11 Nov on the core of 2924633a6; the two V2-172 Cessnas keep their 9 Nov run (their files are on claude/alloy-frame). <b>"Our 3 historical ones"</b> are read as the Cub, the Jodel and the Cessna of the original studies.',
    '<b>Geometry is measured on the drawn aeroplane</b> (since 8 Nov): span tip to tip, length spinner to rudder and height standing on the gear at its settled deck angle, off the editor\'s own scene through the load door; the structure\'s figures are shown beside them. A build FILE\'s stations can be stale: the game\'s load door re-measures the tail off the drawing (the Jodel\'s fin sits 0.55 m forward of its file\'s figure, the corrected 172\'s 0.48 m, and the 172\'s stab span reads 3.20 m where its file says 3.41).',
    '<b>Performance</b> is the aeroplane\'s capability (no pilot, or the same pilot on the handbook\'s schedule). What the shipped pilot adds is shown apart: on the landing roll it is most of the error on every plane (REAL-CHECK-2026-11-07 §5).',
  ],
  _conclusion: [
    'The light, faithfully built aeroplanes reproduce their parents closely on all three axes: the <b>Cub</b>, the <b>Jodel</b> and the <b>Chinook</b> sit within a few percent on stall, cruise, top speed, climb and take-off roll, at the weight their book was written for.',
    'The <b>ref-matched recreations</b> (Stearman, Tiger Moth, Camel, DC-3) reproduce their parents\' shape to within 0-5 % on span and length. Their weak side is the <b>mass model</b> on old construction (the Camel +37 % empty, the Tiger Moth +13 %, the DC-3 -15 to -22 %) and a <b>10-25 % climb deficit</b>, with low static margins on the biplanes (1-8 %).',
    'The <b>corrected 172</b> is right on shape (98) and specs (94); its performance (76) loses on the cruise (-11 %), the climb (-10 %), the climb-out to 50 ft (+48 %) and a landing roll the handbook schedule makes 18 % SHORTER than the POH (the brakes or the tyre friction too strong). See reports/CESSNA-DOSSIER-2026-11-08.md.',
    'The model\'s own residuals: climb 10-20 % short on matched engines, the climb-out to 50 ft long, the landing roll the pilot\'s.',
  ],
  _next: [
    '<b>The Cessna</b> (this week): FLAGSHIP\'s final corrected 172 and its Wipline 2350 version, measured with this tool against the 172R POH and Wipaire; the dossier lists every number and the corrections the load door would otherwise undo (edit the cage\'s tail rows, not spec.tail).',
    '<b>The landing brake law</b> (the pilot\'s, not PHYSICS_V): brakes from touchdown with a firmer ramp, the approach re-planned for the load.',
    '<b>The propeller\'s climb-speed efficiency</b> (physics, PHYSICS_V): the 10-20 % climb deficit and the long climb-out.',
    '<b>The pilot\'s climb speed</b> from the measured Vy instead of 1.38 Vs, and a Vx obstacle climb-out (the handbook\'s short-field technique; the sweep has none yet).',
    '<b>The mass model on old construction</b>: the Camel bills 37 % over its empty weight, the DC-3 15-22 % under.',
    '<b>The Petrel, phase 2</b>: the hump trim that dips the boom (0.20 m), the roll oscillation on the water at light loads, the pusher-in-wake propeller loss and the tip float / step / pylon drag (the 16 % speed and glide excess), the rotation (lift-off 1.36 Vs), the rudder\'s hinge line, the leading-edge tank bay to the real spar.',
    '<b>REAL-FIGURES made perennial</b>: each result stamped with its build file\'s hash and the core\'s build so the report flags its own stale rows; GATE REALBAND against a committed baseline; structured reference rows (URL, date read, variant, weight / flap / surface / distance conditions) with a lint; the how-to.',
    '<b>GATE REALBAND</b> on the official planes: the airframe bands and the approach-trim row (REAL-CHECK-2026-11-07 §8).',
  ],
  cub160: ['<b>The Piper Cub with the J-3\'s chord</b> (the user 9 Nov): the shipped Cub\'s wing chord 1.70 -> 1.60 m (the J-3\'s 5 ft 3 in), wing area 17.6 -> 16.5 m² (the J-3\'s 16.6). A candidate (builds/candidates/cub_chord160.json) standing in for the shipped Cub, whose file is the calibration datum of 105 checks: promoting it is the user\'s call.'],
  cub: ['The J-3\'s sheet reads as a gross-weight sheet: stall, climb and the roll meet ours at 530-570 kg. Drawn: 10.70 m span, 6.93 m long (6.83), 2.09 m high three-point (2.03).'],
  jodel: ['<b>The geometry, checked</b> (the user 8 Nov: "I thought I was closer"): the span is right (8.32 m drawn tip to tip, the 17.5-degree outer panels included, against 8.20); the WING is bigger than a D.112\'s: 13.8 m² against 12.7 (+9 %), a 1.80 m root chord against ~1.72 and a square tip of 1.10 where the D.112\'s rounded tip runs ~1.20; and the aeroplane the game draws is <b>5.88 m long against 6.20</b> (-5 %): the load door puts the fin 0.55 m forward of the file\'s station (the 20 Sep study\'s 6.25 m read the file). Height 2.00 m three-point against 2.07 - right. The fin forward also shortens the tail arm (the study\'s small static margin).',
          'The D.112\'s thin book reads as a light-load sheet; the airframe is 5-10 % slow and 7 % heavy. The light Jodel goes around twice and runs out the clock (the approach is not re-planned for the load).'],
  c172x: ['<b>The Cessna of the set</b> (the user 8 Nov). Shape: span 11.02 m, length 8.21 m (8.28), height 2.65 m (2.72), wing 16.5 m² (16.2), the stab 3.11 m² (3.30-3.35) on a 3.20 m span (3.40: the file\'s 3.41 is overwritten by the drawing). Performance: stall exact at gross, cruise -11 %, climb -10 %, the roll -5 to -9 %, the climb-out to 50 ft +48 %, CG at 43 % MAC at gross with four aboard. The full dossier: reports/CESSNA-DOSSIER-2026-11-08.md.'],
  c172v2: ['<b>The V2-172</b> (CESSNA-FINAL on claude/alloy-frame: the corrected 172 + the build rows + A1, the nose section as body, and A4, every drawn seat weighed; measured 9 Nov on that branch\'s core): <b>5 inside / 5 near / 7 outside</b> against the 172R POH, from 2 / 9 / 6 on 8 Nov. In: the empty weight (729 kg, the 172R 721-744), the analytic take-off roll (284 m / 288), the handbook landing from 50 ft (378 / 395). Still out: the climb-out to 50 ft (788 m / 514, +53 %: the pilot levels in ground effect, no Vx climb-out in the sweep, and the propeller at low speed), the landing roll (handbook 139 / 168, game 240), the game\'s climb (3.18 / 3.66), the glide (not like for like). CG 30.8 % MAC light, 40.7 % at gross (the POH\'s aft limit 36.4 %): forward of 8 Nov by 2.3 points, still aft at gross. Its MTOW case is 1127 kg: the empty 729 + four aboard cannot get to 1111 even on a quarter of the fuel.'],
  c172v2f: ['<b>The V2-172 on Wipline 2350s</b> (CESSNA-FINAL step 4, DRAFT): <b>9 / 1 / 0</b> against Wipaire at 920-1157 kg (the 172R on 2350s: 8 / 2 / 0 with the same rows): empty 814 kg against 797-820 (Wipaire\'s exchange weight), the water runs inside, the climb ~10 % better than Wipaire\'s figure. BUT at its own MTOW case it is 1212 kg (over the STC 1157), CG 46 % MAC, it lands flapless, the hump R/W reads 0.27 (HYDROTRIM\'s band tops at 0.21) and the floatplane supplement\'s technique does not lift it off (the no-flap rig: 773 m / 44 s; the game\'s pilot: 613 m / 39 s).'],
  carboncubss: ['<b>The Carbon Cub SS, built to the type</b> (the user 9 Nov): the CC340 from the engine dials (340 in3, 2700 rpm, the <i>tune</i> 1.09 = 10.7 bar and <i>build</i> 0.88 dials: 180 hp, 120 kg), two carbon blades on 2.03 m, VGs only, the STOL flap (a plain hinge to 50 deg, the SS\'s 15/30/50), the aluminium-spar-under-fabric wing at the real size (10.44 m, 16.6 m², NACA 5412 for the USA-35B), a Super Cub-sized tail, 29 in tundras, 91 L in the wing roots, one 7 in glass PFD/MFD with round ASI / ALT / VSI. <b>10 inside / 0 near / 1 outside</b>.',
            'The take-off reference is the user\'s 40-50 m (9 Nov: a decent STOL roll in reasonable conditions; aeropedia\'s 60 ft, single-source, read as a demonstration): airframe 43-54, handbook (full flap, the brakes held to full rpm) 30-42, game 46-60 m. The landing on the tailwheel short-field stop (FAA-H-8083-3C ch. 14): 61-67 m against 75 (63-86). Clean stall 56-62 km/h against 35 kt (65): the wing at its real 16.6 m² (it was 17.6, 47-61 km/h); the rest of the gap is the reference read at an unknown weight. Cruise 167-168 km/h against 177-193.',
            '<b>Out</b>: only the game\'s landing roll (103-113 m: the shipped pilot lands tail-high on its gentle brake law; the user\'s three-point technique is on claude/practical-cerf-7fjpwp). <b>Not taken</b>: the cylinder heads stand in the wind in the drag model (0.083 m², ~8 % of the drag) because the cowl\'s cover is judged on the generator\'s outline, not the drawn bulges - covering them is the Carbon Cub\'s own aero improvement over a Cub, worth about +3 % of cruise, a physics decision.'],
  stolcub: ['Measured against the <b>CubCrafters Carbon Cub SS</b> (CC11-160, 1320 lb light-sport, CC340 180 hp): the closest Carbon Cub with published figures (the Rotax Carbon Cub UL publishes none; the EX-3/FX-3 are 2000 lb, 186 hp). Every Carbon Cub figure is a brochure / review figure with no weight or surface stated, two of them single-source (the 60 ft roll and the 245 ft landing).',
            'Empty 417 kg against 408 (inside). <b>Outside, and why</b>: the clean stall 47-52 km/h against 65 (35 kt flaps up) - the STOL kit\'s full-span slot, VGs, droop and drooped tips are always on, so its CLEAN stall is the SS\'s full-flap one (27 kt = 50 km/h); the cruise 150 km/h against 177-193 - the kit\'s drag (slots, VGs, drooped tips, tundra tyres, the bigger tail) on 141 hp against 180, and the SS\'s figure is at its POH\'s power limit; the climb 5.4-7.0 m/s against 7.6-10.7 - 141 hp against 180 (ours equals the SS\'s low figure at 368 kg, below any load); the take-off roll 30-55 m against 18 (60 ft, THIN: a demonstration figure); the landing roll 22-30 m against 75 (245 ft, THIN, probably a normal landing, ours a full-braking STOL one at 40 km/h).',
            'At MTOW (the passenger and the baggage aft, CG 36 % MAC, margin 9 %) the full-flap approach needs -0.69 of elevator (nose down) against the 0.154 budget: the drawn elevator chord 0.664 already flies clamped at 0.65 (the join\'s own error).'],
  c172rf: ['The float Cessna that exists today (HYDRO-TRIM G3390): the stock 172R airframe of 20 Oct on Wipaire\'s catalogue-exact 2350s with the STC 82 x 43 propeller. A reference point for FLAGSHIP\'s rebuild, measured against Wipaire\'s figures.'],
  pa18f160: ['<b>The float Super Cub at the PA-18\'s chord</b> (1.60 m, was 1.70: a candidate standing in for the shipped build). Wipaire\'s figures are each stated at ONE weight (806 kg, 907 kg): our lighter loads plot short of them simply because they are lighter; the verdict reads the value at the reference\'s weight. The reference is a 160 hp Wipline 2100 amphibian, ours a 150 hp Super Cub on EDO-style floats; the stall row is the landplane\'s.'],
  pa18f: ['Climb 14-21 % short and the water run 50-80 kg "heavy": the propeller item, plus 150 hp against the reference\'s 160.'],
  chinook: ['Airframe only: the game\'s pilot rejects the take-off (GATE ARCHETYPES\' standing red). Drawn 2.19 m high against the sheet\'s 1.78 (the engine on the wing\'s centre section).'],
  stearman: ['Geometry to the centimetre (REF_MATCH). Top speed 12 % under the lower figure, climb 15 % short at gross: the drag of the radial and the wires plus the propeller item. Static margin 4-8 %. Landing roll: the pilot\'s (+200 m over the best schedule).'],
  tigermoth: ['Geometry within 1-7 % (wing area +7 %). Stall, cruise and top speed inside; climb 10-25 % short (thin reference); empty +13 %. Static margin 4-6 %. Landing roll: the pilot\'s (+164 m).'],
  camel: ['Geometry exact (REF_MATCH). <b>Empty 579 kg against 421 (+37 %)</b>: the frame\'s mass model on a 1917 wire-braced scout. Top speed 5 % under the one (thin) figure. Static margin 1-3 % (the real Camel was famously close to neutral). Only one performance figure is sourced: its performance score rests on it.'],
  dc3: ['Span to the centimetre, 19.60 m long (19.43-19.71), the right engines, propellers and fuel. <b>Empty 6480 kg against 7650-8300 (-15 to -22 %)</b>: the mass model, light on a big all-metal airliner. Cruise and top speed ~13 % under figures quoted at altitude (THIN); the climb inside at gross on the airframe and the handbook schedule, 18 % short under the game\'s pilot.',
        '<b>The balance</b>: the CG at 50 % MAC with a light load (margin 15 %) and 66 % with every seat filled (margin 1 %); at that load the game\'s pilot <b>capsized</b> on the landing. A mass-and-balance item for the DC-3 build before it goes official.'],
  petrel42: ['<b>Phase 1 closed (10 Nov)</b>: the airframe fitted to the maker\'s three LS drawings (side, top, front) and its physics lattice checked over the drawing: wings, struts, stab, floats and gear within 1-2 cm; the fin\'s taper, its tail post and the raised stab\'s anchoring fixed in the frame. Empty 388 kg against 386; climb and stall inside the load range. <b>Fast</b>: ~214 km/h at max continuous against the 100 kt max cruise, glide 11.6 against 10 - about a third too little parasite drag (no pusher-in-wake propeller loss, no tip float, step or pylon drag). <b>Balance</b>: SM 14 % at gross, 1-2 % solo. <b>Water</b>: the book technique\'s run 123-139 m against 120 m; the game\'s pilot at gross 344 m and a 353 m landing roll; at the light loads the run decays in a roll oscillation at the hump. At the hump the keel trims ~9.5 deg and the boom dips 0.20 m (the rudder 0.11 m) - open, phase 2.'],
  petrelL: ['The same airframe as the 7 Nov run: flown numbers identical to the hull-types run (TO 192 m, climb 2.42 m/s, landing 457 m at 600 kg). Empty 380 kg against 320 (+19 %; the retract gear and the hull bottom), fuel 72 L against 90. Its drawn length is not used (that branch\'s scene reads 12.5 m: something besides the aeroplane), the structure\'s 5.61 m is. <b>PROVISIONAL</b>: land only until it flies off the water. Solo, a 3-4 % static margin.'],
  dc3r: ['<b>The DC-3 candidate</b> (9 Nov, claude/practical-cerf-7fjpwp): the PROPER-COWLS radial cowl; the nacelles 0.30 m aft (the spinner 2.45 m aft of the nose, the reference model\'s); the mains retracting forward into the nacelles, the wheel stowed half out (TAIL-RETRACT: a taildragger\'s mains, the tailwheel fixed), no doors; airliner seats and full trim; constant-speed propellers. The physics under it: a NACA cowl\'s cooling and the Reynolds number above the calibrated sizes (DRAG-SCALE), the gear\'s own gauge ceiling (MASS-SCALE). The references are the REF-DATA session\'s (the DC-3A type certificate, Francillon, AOPA 1994, a C-47 climb table): Vmax at 8,500 ft, the climb at METO (1,050 of 1,200 hp). Empty 7423 kg against 7630-7650.',
          'Still open: the transport systems (hydraulics, de-icing, a 24 V twin-generator bus: no rows), the retraction kit at 3.5 % of the gross (~330 kg, likely high for an airliner\'s actuators).'],
  tigermothm: ['<b>The Tiger Moth with no electrics</b>, as built (hand-swung, magnetos only), on the braced-spar sizing (BIPLANE-SIZING: a wired plane\'s spars bill their braced moment). Empty 520 kg against 506-535 (the REF-DATA range: 1,115 lb basic to the RAF tare). The references are the AAIB 1/2019 flight trial\'s.'],
  camelm: ['<b>The Camel with no electrics</b> (magnetos only), on the braced-spar sizing: empty 551 kg against 421 - still +31 %. The surplus is the airframe (wings 120, bracing 66, gear 48 kg): a 1917 fighter\'s featherweight build, for which the garage has no construction row yet.'],
  chinookm: ['<b>The Chinook on a pull start</b> (no battery, generator or starter): empty 215 kg against 172-209. The flights do not complete on this branch (the shipped Chinook\'s neither): no flown rows.'],
  jodelg: ['<b>The Jodel with the D.112\'s geometry</b> (the user 9 Nov, JODEL-GEO): span 8.20 m tip to tip, 12.76 m² (12.7), chords 1.72 / 1.70 at the crank / 1.20 at the rounded tip, 6.21 m long (the boom 0.36 m longer), and the D.112\'s single tank ahead of the pilot behind the firewall, 62 L (the maker\'s 60 L front tank, the AAIB\'s G-BEZZ 65 L usable; the nose 8 cm longer to hold it). Geometry 66 -> 100; the static margin 5.5 -> 6.8 %, the design check passes. Still heavy at 343 kg (320): the electrics the D.112 never carried - ELEC-SYSTEMS takes them off (321.6 kg, margin 5.5 % with this geometry).'],
};

module.exports = { REFS, PLANES, HISTORY, NOTES, KT, MPH, FPM, FT, LB };
