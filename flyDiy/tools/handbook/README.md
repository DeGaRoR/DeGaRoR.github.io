# Builder's handbook: the loading screen's chapters

The game's loading screen shows one chapter of the handbook while it loads: a title, a legend, then a looping run of
good -> change -> bad (or bad -> fix -> good), each step a CSS animation of an official plane, transforms and opacity
only (the compositor plays it while the main thread is busy loading), at most two pictures per chapter, no script after
it is built. HANDBOOK-5: it is its own file beside the page (`handbook.<h8>.js`, asked for by an async tag, never while
the lessons are hidden), so index.html stays under GATE MEDIA's 7 MiB; see `src/viewer/handbook/README.md`. The player sees a chapter not yet seen (a chapter counts as seen once it showed 8 s or was picked by hand),
and can page with the picker at the bottom right. `?handbook=0` turns it off.

## Files
- `src/viewer/handbook/handbook.js`: `HANDBOOK.render(root, page)` builds a chapter and its keyframes from a plain
  description (the format is at its top).
- `src/viewer/handbook/page01_balance.js` ... `page09_pilot.js`: the chapters, each file pushing its pages onto
  `HANDBOOK_PAGES` with an id (01A ...). Chapter 05 reuses chapter 02's pictures through `HANDBOOK_SHARED.p02`.
- `src/viewer/handbook/boot_hb.js`: the boot hook (`BOOT.onShow` / `onHide`): picks, opens, closes, the picker.
- `src/viewer/handbook/handbook.css`: the kit's look (every selector `.hb*`) + "IN THE GAME": the boot panel on one
  line (the global bar only), the picker, the phone and the sideways-phone layouts.
- `media/handbook/`: the pictures, named bare by the chapters (boot_hb.js prefixes the directory).
- `tools/build.js` inlines the handbook after boot.js (MANIFEST.viewer.handbook: the kit, the chapters in order, the hook).
- here: `hb_fit.js` (every chapter in the real loading screen at 13 sizes, nothing touching), `strips.json` +
  `mkstrips.py` (the planes' outlines for hb_fit), `key_shot.py` (a garage render to a keyed picture), `CLAIMS.md`
  (every chapter's claim against the code and a handbook), the numbers were measured on the official
  Cub (CLAIMS.md), `cub_floats_rows.json` (that Cub's floats, as rows) + `hold_de.js` (chapter 12A measured).
- GATE HANDBOOK: `tools/_handbook_check.js` (static; `--fit` runs hb_fit).

## Rules
- Official planes only: no player's plane, no blueprint, no photograph, no outside picture.
- Every claim twice: against the code and against a handbook (FAA AFH, PHAK, W&B, A&P, the Seaplane handbook; Raymer,
  Gudmundsson, Stinton), in CLAIMS.md, with what is shown but not simulated. Promise nothing the game does not model.
- On screen: the header "NN · Topic", a principle as the title, verdict names, the legend; no numbers, no bare
  abbreviation, no subtitle. A failure is a stamp at the moment, catastrophic; a small shake, no red flash.

## Writing a page
1. **Pick the run.** One idea per page: the symptom (bad), the garage change that cures it (fix), the plane that works
   (good), under the same conditions (same air, same runway, same hand on the stick). Two runs at most: 01 = unstable ->
   wing 0.8 m back -> stable (in flight, a gust), and nose heavy -> wing 0.5 m forward -> balanced (take-off).
   The fix step happens in the garage: the plane on the floor, the garage control as the hand icon (a slider for a
   fore/aft row), the moved part sliding for real, the posts and the margin bar following.
2. **Measure, don't draw.** Numbers come from the game (`genAidBalance`, `genAidLevers`...) on an official plane. A step
   whose numbers are not measured carries a `regen` note until it is.
3. **Make the pictures.** Garage renders from `plane_shot.js` (profile view), keyed to transparency by `key_shot.py`, cropped to the
   same box so `picture: { w, le, xle, ppm }` places the posts in metres. The part the page moves is its own layer:
   render the plane twice in one frame, whole and with the part hidden (`plane_shot.js --hide`), then
   `tools/plane_layers.py` keys both and cuts the part out as the difference. Body + part = two pictures,
   and every station of the part is a translate.
4. **Define every term.** Each term on screen is in the legend, spelled out: `{ key, name, def }`. No bare abbreviation.
5. **Write the steps.** Times are seconds from the step's start. Channels: `fly` (translate, % of the plane box),
   `pitch` (deg, positive = nose up; the force lines counter-rotate on their own), `up` (lift-off, % of the plane
   height), `roll` (runway scroll, cqw), `lift` (the neutral-point arrow pulsing), `arrows` (fade the force lines),
   `stick` (deg back), `slider` (-1..1), `wing` (m, + aft), `cg` and `np` (m), `bar` (0..1, the margin bar's colour from
   `barColors[0]` to `[1]`). `hand` = what the pilot does, as cross-faded labels. `verdictAt` = when the verdict shows.
   A gust is `{ at }` (seconds), streaks sweeping down behind the tail. Ground steps pivot on the main wheels.
6. **Verdict words.** `name` = the state in one or two words + its number (Stable · margin 18 %); `line` = symptom, then
   what the plane does, in the pilot's words. Green tick for the good one, red or amber cross for the bad one, an arrow for the fix (`kind`).
7. **Check.** Open the chapter in the game (`node tools/build.js`, then the dev page), then run `node tools/handbook/hb_fit.js --only=<id>`. Every claim goes in the claims
   table with its code reference and its handbook reference.

## Pace
Flight steps about 6 s, garage (fix) steps about 5.5 s, ground steps about 9 s; a page of two bad -> fix -> good runs about 40 s. The player sees whatever part the load
lasts; the loading screen remembers which pages were seen and offers a new one each time, with a picker to change it.
