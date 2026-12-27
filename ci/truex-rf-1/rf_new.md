### cessna172r_2026-12-26 — against the Cessna 172R (IO-360-L2A 160 hp)

Build `builds/cessna172r_2026-12-26.json` through the load door; 159 hp custom Flat (boxer) 4-cyl 5.9 L, S 16.4 m², empty 715 kg, as baked 1068 kg, fuel 153 kg, 4 seats. Reference: Cessna 172R POH (1996+), section 4-5: Vs1 44 KIAS / 51 KCAS flaps up at 2450 lb, Vs0 47 KCAS, Vr 55 KIAS, Vy 79 KIAS, 720 fpm, ground roll 945 ft / 50 ft 1685 ft (flaps 0-10, paved), landing roll 550 ft / 50 ft 1295 ft (flaps 30, max braking, paved); 75 % cruise ~118 KTAS at SL.

| load | mass kg | CG % MAC | SM % | Vs | Vs0 | V75 | Vmax | ROC m/s (Vy) | L/D | CdS | TO grass (analytic) | approach trim de (flap) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| min | 841 | 28 | 25 | 82 | 71 | 214 | 238 | 5.69 (147) | 11.5 | 0.50 | 200 | 0.121 (0.75) |
| typ | 885 | 29 | 24 | 84 | 73 | 213 | 238 | 5.28 (151) | 11.5 | 0.50 | 214 | 0.110 (0.75) |
| mtow | 1114 | 41 | 14 | 94 | 82 | 206 | 234 | 3.60 (155) | 11.5 | 0.50 | 290 | -0.058 (0.75) |

Flown on paved (flat, calm, ISA). game = the pilot as it ships; POH = the same pilot on the handbook schedule.

| load | who | TO roll | Vlof | TO 50 ft | climb m/s @ km/h (thr) | LDG roll | LDG 50 ft | flap flown | outcome |
|---|---|---|---|---|---|---|---|---|---|
| min | game | 197 | 101 | 428 | 5.11 @ 150 (0.95) | 193 | 424 | 1.00 | stopped |
| min | poh | 164 | 93 | 383 | 4.58 @ 131 (0.94) | — | — | 0.75 | clock, 2 GA |
| typ | game | 210 | 101 | 451 | 4.91 @ 148 (0.96) | 201 | 434 | 1.00 | stopped |
| typ | poh | 181 | 94 | 426 | 4.35 @ 131 (0.95) | 122 | 386 | 0.75 | stopped |
| mtow | game | 279 | 101 | 751 | 3.61 @ 143 (1.00) | 224 | 464 | 1.00 | stopped |
| mtow | poh | 278 | 101 | 736 | 3.60 @ 142 (1.00) | 137 | 386 | 0.75 | stopped |

Technique sweep at mtow (1114 kg; 13 flights): best TO roll 251 m (rotate 1 Vs, flap 0.25), best TO 50 ft 645 m, best climb 3.72 m/s (1 x the probe's Vy), best landing roll 97 m (brake 1 at 1/s from 1.2 Vs, approach 1.3 Vs0, the short-field stop).
**The pilot's share** (game − best, at mtow): TO roll +28 m, TO 50 ft +106 m, climb +0.10 m/s, landing roll +128 m.

| indicator | reading | reference (band) | at kg | ours at those kg | verdict | ours equals theirs at |
|---|---|---|---|---|---|---|
| empty kg | ledger | 721–744 (707–759) | — | 715 | **inside** | — |
| Vs1 km/h | airframe | 94 (92–97) | 1111 | 94 | **inside** | 1125 kg (≈ gross) |
| V75 km/h | airframe | 204–207 (194–218) | 1111 | 206 | **inside** | 1134 kg (above gross) |
| Vmax km/h | airframe | 228 (216–239) | 1111 | 234 | **inside** | — |
| roc m/s | airframe | 3.66 (3.55–3.77) | 1111 | 3.62 | **inside** | 1106 kg (≈ gross) |
| roc m/s | POH | 3.66 (3.55–3.77) | 1111 | 3.61 | **inside** | 1096 kg (≈ gross) |
| roc m/s | game | 3.66 (3.55–3.77) | 1111 | 3.63 | **inside** | 1106 kg (≈ gross) |
| LD  | airframe | 9.0 (8.1–9.9) | 1111 | 9.2 | **inside** | — |
| TO m | airframe (grass) | 288 (279–297) | 1111 | 289 | **inside** | 1108 kg (≈ gross) |
| TO m | POH | 288 (279–297) | 1111 | 277 | **near** | 1136 kg (above gross) |
| TO m | game | 288 (279–297) | 1111 | 278 | **near** | 1143 kg (above gross) |
| TO50 m | POH | 514 (498–529) | 1111 | 732 | **outside** | 950 kg (between solo and gross) |
| TO50 m | game | 514 (498–529) | 1111 | 748 | **outside** | 934 kg (between solo and gross) |
| LDG m | POH | 168 (159–176) | 1111 | 136 | **outside** | — |
| LDG m | game | 168 (159–176) | 1111 | 224 | **outside** | 695 kg (below our lightest load) |
| LDG50 m | POH | 395 (375–414) | 1111 | 386 | **inside** | — |
| LDG50 m | game | 395 (375–414) | 1111 | 463 | **outside** | 707 kg (below our lightest load) |
