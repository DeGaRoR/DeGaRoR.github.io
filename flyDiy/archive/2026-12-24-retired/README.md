# Retired on 24 Dec 2026 (archived, not deleted)

The user, 24 Dec 2026 (relayed by A0):
- 17:45: "Having retired the plane storage mechanism and the archetypes, shouldn't we do some cleanup and archive the pieces
  of code and the tests around this?"
- 17:50: "The tools fitting the planes can also be retired. The import of 3D models and the stored 3D models as well, and the
  Chinook blueprints. The method is now: do a new plane, then import blueprints, and that's it. ... keep the reference figures,
  but drop everything related to 3D model fitting and archive for now."

The study that set what goes and what stays: flydiy-notes/plans/RETIRE-CLEANUP-STUDY.md (approved by the user, 24 Dec).

**Rules for this folder:**
- Nothing here is built, bundled, served or gated. tools/build.js, tools/run_gates.js and GATE DESIGN's product scan never read it.
- The files are moved here as they were (git mv), so `git log --follow` reads their history.
- Relative requires inside them (`../_scene_headless.js` ...) point at their OLD place. To run one, move it back first.
- **To bring something back:** `git mv` it to its original path below, restore its line in tools/build.js where one is named, and
  revert the GATE row named beside it.

## What is here

The last commit that held all of these live is `88761dc5ad` (brutus-1).

| here | original path | what it was | its bundle / gate line |
|---|---|---|---|
| `ref_match/` (whole: match.sh, fit_body.py, fit_cowl.py, fit_tips.py, fit_tail.js, refmatch.py, cowl_sections.py, leg_line.py, cowl_clip.js, rings.js, dump_build.js, blueprint.py, bp_fit.py, glb_tris.py, glb_views.py, KICKOFF.md, refs/) | `tools/ref_match/` | the fit-to-a-3D-reference loop (the Camel, Stearman, Tiger Moth, Spitfire WIP, DC-3, LS4 and Super Petrel targets). No code or gate called it | none. The cards it built stay cards |
| `ref_wizard/ref_wizard.js` | `src/viewer/ref_wizard.js` | "new from ref", the guided reference flow in the garage; parked 23 Dec (WS-551, REF_WIZARD_PARKED) | tools/build.js viewer list (`'bp_view.js', 'ref_wizard.js',`); garage.js's #gNewRef handler; GATE REFBLOCK's guide-subsets and park rows (now one RETIRED row that holds it is not back) |
| `ref_wizard/ref_wizard_rig.js` | `tools/ref_wizard_rig.js` | its headed-Chrome rig (it ran only with --unparked) | none |
| `REF_MATCH.md` | `tools/REF_MATCH.md` | the how-to of the 3D-reference fitting (sections 0-13; the Camel, Stearman, Tiger Moth, Spitfire, DC-3 and Archaeopteryx logs). Its section 7 (the garage-gap log) moved word for word to tools/DRAFTING_TABLE.md "Garage gaps", its section 13 (the cockpit check) to tools/crew_cut/README.md, both on 24 Dec | CLAUDE.md's section on it waits for the user's own yes (RETIRE-CLEANUP-STUDY 4b) |
| `blueprints/chinook2s.cec14f3e.png` | `media/blueprints/chinook2s.cec14f3e.png` | the Birdman Chinook 2S three-view: source and licence unknown, marked release: false | its row in src/viewer/blueprint_library.js (the library is kept, empty) and its CREDITS.md line; tools/bp_view_rig.js now needs `--sheet` |

**Kept, on purpose:**
- the drafting table (tools/drafting/, drafting.html) and its cowl helper (drafting/cowl_fit.js);
- the reference figures and ref_block.js;
- the blueprint desk and the library (empty);
- crew_cut (a cockpit check for any card);
- the GLB tools (glb_inspect / glb_render / glb_extract), which the prop and scenery pipelines use;
- the editor's EDITOR_GUIDE (a column filter with no caller now; a later cleanup).
