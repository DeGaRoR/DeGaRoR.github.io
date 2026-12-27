# CLAUDE.md

## flyDiy: the session ritual

Read `flyDiy/HANDOVER.md` first (its SESSION RITUAL, FILES and GATES sections). Built files (`index.html`, `dev.html`,
`sw.js`, `version.json`, `tools/flight_core.js`) come from `node flyDiy/tools/build.js` and are committed in their own
"(built)" commits.

## Every fitted value is a garage row (the rule for any card)

A card that matches a real aeroplane is fitted on the drafting table (below) from its blueprints; every value it fits lands on a
garage row in the CARD itself (its builds/*.json), never in code. A control the garage lacks is a GARAGE GAP: logged in
`flyDiy/tools/DRAFTING_TABLE.md` (section "Garage gaps") and then built as a row ABSENT at its default, on its own garage branch.
The 3D-reference fitting tools (ref_match, REF_MATCH.md) were retired on 24 Dec 2026 and sit in `flyDiy/archive/2026-12-24-retired/`;
the cards they built (Camel, Stearman, Tiger Moth, Spitfire, Chinook) stay cards.

## The cockpit with the pilot in it

Seat, pedals, stick and dash poking through, clashing or out of reach, on any card: `flyDiy/tools/crew_cut/` (`check.sh`, see its
README). Until GATE CREWSKIN returns (brutus-1 reverted it), `check.sh` is the only check of the poke rule.

## The world out of a hangar's door (the garage-view toolset)

What a garage room shows through its door is a COOKED SCENE of the game's own world round that airfield (measured,
captured from the game, a few static meshes), never drawn by hand. To make, update or check one, use the toolset:

- the how-to: `flyDiy/tools/GARAGE_VIEW.md` (stages, frames, traps, when the world changes, a new site, the log);
- the tools: `flyDiy/tools/garage_view/` (`gv.sh <pack> survey|capture|build|shoot|status` is the one command; `site.js`
  lists every airfield with hangar plots and writes a site file; `measure.js`, `census.js`, `map.js`, `sketch.js`,
  `page.py`, `capture.js`, `ground_merge.js`, `cook.js`, `install.js`); each prints its usage at the top of its file;
- the runtime: `flyDiy/src/viewer/garage_view.js`, stood by `hangar.gviewFrom`; the pack list
  `flyDiy/src/core/garage_view_packs.json`; the scenes under `flyDiy/media/garage_view/<pack>/`;
- GATE GARAGEVIEW (`flyDiy/tools/_garageview_check.js`) says which pack is STALE when a hangar moved or the record changed.

A shed is placed by its TRUE yaw (never `siteToLocal`'s quarter turn); a capture needs a GPU slot; a look lands whole,
side by side with the game, on a page for the user.

## Fitting an aeroplane to its BLUEPRINTS (the drafting table)

When a user gives a blueprint (a three-view) of a real aeroplane and asks for a card that matches it, use the drafting
table, not hand guessing:

- the how-to and the first plane's full log: `flyDiy/tools/DRAFTING_TABLE.md` (the PC-6/B2-H4, rounds 1-15);
- the tool: `flyDiy/tools/drafting/` (`table.js` new / check / set / fit / trace / compare; `dt_check.js` = GATE
  DRAFTING) and the light page `flyDiy/drafting.html` (the welcome menu's "New reference plane");
- the reference blocks: `flyDiy/tools/drafting/refs/` (`pc6.json` is the model: sources first, the TCDS prevails); the
  blueprint images are private and are never committed;
- handing blueprints to a new session: `flyDiy/tools/drafting/KICKOFF.md` (the message to paste with the image).

The reference block is the only truth a comparison may use; every change is a garage row; a missing control is built
as a row ABSENT at its default, on its own garage branch for the trains.
