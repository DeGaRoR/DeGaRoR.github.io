# Planes dropped from the player's list (24 Dec 2026)

The user's answers on the plane-list review page (D:/Dev/flydiy-notes/plans/PLANE-LIST-CHOICES-2026-12-24.md, private notes),
REGROUP R1. The cards are kept here, not deleted. Nothing builds, ships or reads this folder (GATE PLANELISTS's file canon skips
`archive/`). Each row keeps its number on builds/lists/plane_lists.json as a tombstone (`deleted`, no file).

| row | plane | card here | was | why |
|---|---|---|---|---|
| 24 | Pawnee | `pawnee (1).json` | `builds/candidates/pawnee (1).json` (+ the candidate pool) | dropped by the user |
| 38 | sailPlane | `sailPlane.json` | `builds/candidates/sailPlane.json` (+ the candidate pool) | dropped by the user |
| 122 | Boat lab: Twin-boom pusher | `pushAft.json` | `builds/boatlab/pushAft.json` | dropped by the user |
| 108 | Garage Touring Prototype | `garage_touring_prototype_2026-12-04.json` | `builds/player/garage_touring_prototype_2026-12-04.json` | not selectable, kept: "this was only meant at being a starting point in terms of settings for auto-generation. It's not meant at being a flyable plane." |

Two other drops stay as TEST COPIES, because a gate flies them:
- 102 Beaver F-PGAR (4 Dec): `tools/fixtures/test_copies/beaver_2026-12-04.json`, flown by GATE FINALCLEAR;
- 110 Pipistrel Starter: `tools/fixtures/test_copies/pipistrel_starter_2026-12-04.json`, opened by GATE GARAGEIDS.

Row 4, the career's float Cessna, is a test plane now ("Keep this one only for test purposes, not as a selectable plane"). Its file
stays where the career and ~80 tools read it (`bugReports/cessnaFloatsWOrks.json`, HELD).

The card files of 130 (Push-pull twin) and 127 (the drafting C337) were never on the list.

To bring a plane back: `git mv` its card to where it was, give its row back its `file` and a `cls` (real / fantasy), and add it to
GATE PLANELISTS's table and class table.
