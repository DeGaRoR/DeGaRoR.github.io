### cessna172r_2026-11-08 — against the Cessna 172R (IO-360-L2A 160 hp)

Build `builds/cessna172r_2026-11-08.json` through the load door; 159 hp custom Flat (boxer) 4-cyl 5.9 L, S 16.4 m², empty 717 kg, as baked 1069 kg, fuel 153 kg, 4 seats. Reference: Cessna 172R POH (1996+), section 4-5: Vs1 44 KIAS / 51 KCAS flaps up at 2450 lb, Vs0 47 KCAS, Vr 55 KIAS, Vy 79 KIAS, 720 fpm, ground roll 945 ft / 50 ft 1685 ft (flaps 0-10, paved), landing roll 550 ft / 50 ft 1295 ft (flaps 30, max braking, paved); 75 % cruise ~118 KTAS at SL.

| load | mass kg | CG % MAC | SM % | Vs | Vs0 | V75 | Vmax | ROC m/s (Vy) | L/D | CdS | TO grass (analytic) | approach trim de (flap) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| min | 842 | 28 | 25 | 82 | 71 | 213 | 238 | 5.67 (147) | 11.5 | 0.50 | 200 | 0.120 (0.75) |
| typ | 886 | 29 | 24 | 84 | 73 | 212 | 237 | 5.26 (151) | 11.5 | 0.50 | 214 | 0.109 (0.75) |
| mtow | 1115 | 40 | 14 | 94 | 82 | 206 | 234 | 3.59 (155) | 11.5 | 0.50 | 290 | -0.059 (0.75) |

Flown on paved (flat, calm, ISA). game = the pilot as it ships; POH = the same pilot on the handbook schedule.

| load | who | TO roll | Vlof | TO 50 ft | climb m/s @ km/h (thr) | LDG roll | LDG 50 ft | flap flown | outcome |
|---|---|---|---|---|---|---|---|---|---|
| min | game | 196 | 101 | 429 | 5.09 @ 150 (0.95) | 195 | 426 | 1.00 | stopped |
| min | poh | 164 | 93 | 387 | 4.55 @ 131 (0.94) | — | — | 0.75 | clock, 2 GA |
| typ | game | 209 | 101 | 454 | 4.88 @ 147 (0.96) | 202 | 435 | 1.00 | stopped |
| typ | poh | 180 | 95 | 430 | 4.33 @ 131 (0.95) | 120 | 384 | 0.75 | stopped |
| mtow | game | 277 | 101 | 750 | 3.59 @ 143 (1.00) | 232 | 472 | 1.00 | stopped |
| mtow | poh | 277 | 101 | 731 | 3.58 @ 143 (1.00) | 136 | 386 | 0.75 | stopped |

Technique sweep at mtow (1115 kg; 13 flights): best TO roll 251 m (rotate 1 Vs, flap 0.25), best TO 50 ft 642 m, best climb 3.69 m/s (1 x the probe's Vy), best landing roll 102 m (brake 1 at 1/s from 1.2 Vs, approach 1.3 Vs0, the short-field stop).
**The pilot's share** (game − best, at mtow): TO roll +27 m, TO 50 ft +109 m, climb +0.10 m/s, landing roll +130 m.

| indicator | reading | reference (band) | at kg | ours at those kg | verdict | ours equals theirs at |
|---|---|---|---|---|---|---|
| empty kg | ledger | 721–744 (707–759) | — | 717 | **inside** | — |
| Vs1 km/h | airframe | 94 (92–97) | 1111 | 94 | **inside** | 1124 kg (≈ gross) |
| V75 km/h | airframe | 204–207 (194–218) | 1111 | 206 | **inside** | 1121 kg (≈ gross) |
| Vmax km/h | airframe | 228 (216–239) | 1111 | 234 | **inside** | — |
| roc m/s | airframe | 3.66 (3.55–3.77) | 1111 | 3.62 | **inside** | 1105 kg (≈ gross) |
| roc m/s | POH | 3.66 (3.55–3.77) | 1111 | 3.59 | **inside** | 1091 kg (between solo and gross) |
| roc m/s | game | 3.66 (3.55–3.77) | 1111 | 3.61 | **inside** | 1102 kg (≈ gross) |
| LD  | airframe | 9.0 (8.1–9.9) | 1111 | 9.2 | **inside** | — |
| TO m | airframe (grass) | 288 (279–297) | 1111 | 289 | **inside** | 1109 kg (≈ gross) |
| TO m | POH | 288 (279–297) | 1111 | 276 | **near** | 1140 kg (above gross) |
| TO m | game | 288 (279–297) | 1111 | 276 | **near** | 1152 kg (above gross) |
| TO50 m | POH | 514 (498–529) | 1111 | 725 | **outside** | 949 kg (between solo and gross) |
| TO50 m | game | 514 (498–529) | 1111 | 745 | **outside** | 932 kg (between solo and gross) |
| LDG m | POH | 168 (159–176) | 1111 | 136 | **outside** | — |
| LDG m | game | 168 (159–176) | 1111 | 231 | **outside** | 675 kg (below our lightest load) |
| LDG50 m | POH | 395 (375–414) | 1111 | 386 | **inside** | — |
| LDG50 m | game | 395 (375–414) | 1111 | 471 | **outside** | 692 kg (below our lightest load) |
