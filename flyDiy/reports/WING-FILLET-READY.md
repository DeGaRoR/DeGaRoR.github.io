# WING-FILLET: the wing root's fillet, a garage option (READY note)

The user, 29 Nov (through A0): "give it to the old physics session, and land this as an option". The fillet of
FUSELAGE-DRAG builds 12 / 12b (22-23 Nov, `claude/focused-pasteur-f8vawq`), meant for the DC-3, as a generic option.

**Where it is:** a line on master `9a3445ea9` (L40Q), carried on `claude/physics-audit`. That branch's head is a merge
commit whose SECOND parent is this line's tip; merge by sha. **`claude/ready/wing-fillet-option` was not pushed:** this
session may push only `claude/physics-audit` and its own branch, and a request relayed by a peer is not the user's
clearance. With the user's yes, or A0's copy, the tip becomes that ref unchanged.

## What is in it (only the fillet: the fuselage line's body-shape law, junction-by-root, fittings, heads and cowl stay there)

| piece | where | off (every card but the DC-3) |
|---|---|---|
| the row `wgFillet`: the fillet's radius at the trailing edge, in root chords, 0..0.2 (step 0.005), in the wing's options | `tools/_cage_wing.js` (row, default 0, plane 2 drops it), `tools/_cage_gen.js` CAGE_DEFAULT_ABSENT, `tools/_cage_parts.js` (claimed), `60_gen_spec` GEN_CAGE_ROW_NEUTRAL | absent: no key in the card, the three fingerprints untouched |
| the drawing: a ball of that radius rolled along the root between the body and the wing as they stand; the lines eased and re-seated; a rational conic blend; a tapering tail | `tools/_cage_wing.js` `wfDraw` / `wfSection` / `wfBall` (build 12b's, unchanged) | returns at once at 0: nothing drawn |
| the drag: the root junction's interference term x `genFilletLeft` - a full fillet (0.08 root chords and more; Hoerner's optimum 0.06-0.08) leaves 0.3 of it (Hoerner ch. 8), a smaller one in proportion; a parasol's plane none | `60_gen_spec` GEN_FILLET + `genFilletLeft`, `62_gen_aero` (the junction loop) | x 1, exactly: the drag to the bit |
| the mass: its skin, `areaK x R x c` a side at 3.0 kg/m2 (INFERRED: a formed aluminium fairing on its formers), $400/m2, on the root's spar pair (30 / 70 % front / rear), the first plane's roots; its own ledger line `fillet` | `61_gen_frame` 5e | no section opened: the ledger's bytes |
| the DC-3 card: `wgFillet 0.08` | `builds/candidates/dc3_2026-10.json` | - |
| the DC-3's fiche physics page re-baked | `media/fiches/cand_dc3_2026-10.json/physics.json` | - |

## The DC-3, measured (wgFillet 0 -> 0.08)

| | without | with | book |
|---|---|---|---|
| the fillet's ledger line | - | 13.7 kg, $1832 | |
| empty weight | 7936.6 kg | 7952.8 kg (+16.2: the fillet, and the frame sizing its gear +0.9, furnishing +0.9, body +0.5, tail +0.1 for the weight) | 7630-7650 (near, both) |
| the body's drag area (fusCdA) | 1.8738 m2 | 1.8611 m2 (the two low-wing roots' junction 0.018 -> 0.0054) | |
| best glide (real_check) | 14.5 | 14.6 | 14.7 |
| climb | 6.42 m/s | 6.43 | 5.74-6.20 (inside, both) |
| top speed | 362 km/h | 362 | 370 (inside, both) |
| stall | 125 km/h | 125 | 124 |

Every row stays in its band. **The empty weight moves 16 kg further from the book** (the card was already 4 % heavy:
its airliner furnishing and its gear, the DC-3 note of 23 Nov). The fillet is a real fairing with real mass, so I kept
it rather than zero it. Named under the standing ruling ("anything moving away is reviewed with the user"): the user's
to accept with the option.

## The gates (base = master 9a3445ea9, both run here, by check name)

A0's list, run on master `9a3445ea9` and on this line beside it, in this container (two jobs each):

| gate | master | this line |
|---|---|---|
| SKIS, REALBAND, PARTS, DESIGN, NEWPLANE, BUILT | pass | pass |
| STOL, CLIP, POD, ENGCONFIG | red | red, **the same checks** |
| COMMITHYGIENE | - | pass on the pushed line |
| SHAPEDRAG | not on master (the fuselage line's own gate) | not run |

**Bit-identical when off, checked by value, not only by name:** every check line of the ten gates (236 each) is the
same on both trees, hashes and figures included. The only differences are timings, and STOL's count of the core's
neutral rows ("genStolCageOff drops all 36" -> 37: the new row). ENGCONFIG's 18 build hashes, POD's 12 "to the bit" rows,
SKIS's def / sheet / steps and STOL's fixture are each the same value on both trees. STOL, CLIP, POD and ENGCONFIG are
master's own reds here; their fingerprints do not travel between machines (PHYSICS-AUDIT batch 2, 24 Nov).
**New reds: 0. No gate loosened.**

## Re-pins, each with its reason

| gate | what | why |
|---|---|---|
| REALBAND | `tools/realband_baseline.json` re-written | the DC-3's card moved its figures (empty 7936.6 -> 7952.8 kg; its cases by a digit). A fresh write on master differs from this one in the DC-3's row only. Every stamp moves (it carries the core's hash), and the Chinook's figures move too, but master's own fresh write moves the Chinook the same way: master's committed baseline was stale for it, not this line's doing |

## Stills (the box's GPU, before the train lands it - A0 books the slot)

Headless renders from this container (`tools/quickshot.js`, the whole view; not the game's renderer) are in the evidence
folder, `reports/evidence/WING-FILLET/`: the DC-3 whole (q, qb, top), and the starboard root, off against on (q, qr,
top, framed `--around 1.8,-0.2,1.1,2.6`). **Please shoot on the box:**
1. the DC-3, the garage: a three-quarter from aft and above on the starboard root (the fillet's widest part and its tail
   past the trailing edge); the same from ahead and below (the leading edge's small radius); the plan view;
2. the DC-3 in the game, on the ground, the same aft three-quarter (the lit fillet against the body);
3. the slider: the Cub (a high wing: the ball meets the body above the wing) and the Jodel (a low wing) at 0.04 and 0.12,
   one view each - the method is generic, and these show it on another root.

## Not run

The rest of the core tier; any browser page (the garage's row in the panel, the game's mesh); the flown
`real_check --all` beyond the DC-3. SHAPEDRAG (in A0's list) is the fuselage line's own gate and is not on master.
