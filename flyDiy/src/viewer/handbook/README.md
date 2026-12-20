# The Builder's Handbook on the loading screen (branch claude/ready/handbook-6)

## The final files
- `src/viewer/handbook/handbook.js` (the kit: `HANDBOOK.render(root, page)`), `page01_balance.js` ... `page09_pilot.js`
  (30 chapters, ids 01A ... 12A, pushed onto `HANDBOOK_PAGES`), `boot_hb.js` (the boot hook), `handbook.css`,
  `hb_loader.js` (HANDBOOK-5: the door in the page), `handbook_page.css` (HANDBOOK-6: the show / hide button, the one
  style in the page).
- Built: `handbook.<h8>.js` beside index.html (the kit, the chapters and the hook, in MANIFEST.viewer.handbook's order;
  h8 = the sha of its bytes), written by `tools/build.js` (writeHandbook), kept cache-first by sw.js (HB_KEEP), swept
  when superseded. HANDBOOK-6: handbook.css rides in it too, put into the page as `<style id="hbStyle">` before its
  code runs (no chapter unstyled). index.html carries only hb_loader.js (+ the file's name) and handbook_page.css;
  dev.html tags each source and links both sheets.
- `media/handbook/*.webp` (52 pictures, official planes only).
- Wiring: `src/viewer/boot.js` (two hooks, `BOOT.onShow` / `BOOT.onHide`), `src/viewer/body.html` (`<div id="bootHb" hidden>`),
  `tools/_media_check.js` (the chapters name their pictures bare under media/handbook/; the file measured beside the page).
- Checks: GATE HANDBOOK (`tools/_handbook_check.js`: static + `tools/handbook/hb_lazy.js`, the file late, missing,
  offline, hidden; `--fit` adds `hb_fit.js`, every chapter in the real boot screen at 13 sizes), GATE LAZY (H1-H4: the
  file, the page, sw.js, one async request in a real boot). Measures: `hb_loadtime.js` (whole boots, lessons on vs
  hidden), `hb_cost.js` (the main thread's milliseconds).
- The making of it: `tools/handbook/` (README.md, CLAIMS.md: every claim against the code and a handbook).

## Approved and open
- 01-08 (24 chapters: balance, wings, tail, cooling, materials, wheels, the body, the fin): built and reworked round by
  round on the user's notes; their last note ("08a stereotypes shows no pictures") is fixed. No formal sign-off was given.
- 09-12 (6 chapters, piloting: 09A tailwheel take-off, 09B three-point landing, 10A nosewheel landing, 11A/11B short
  take-off and landing, 12A floats take-off): sent to the user on 16 Dec, no verdict yet: OPEN. 12A is measured in the
  game; the other five rest on the flight model's physics and the handbooks, not measured runs (CLAIMS.md note 15).

## Start, stop, step
- Automatic: index.html's hb_loader.js asks for handbook.<h8>.js with an async tag at once (never while the lessons are
  hidden, flydiy.hb.off). When it has run, `BOOT.show(set)` opens a chapter the player has not seen (seen = shown 8 s, or
  picked by hand; localStorage `flydiy.hb.seen`); `BOOT.hide()` closes it; the settings set shows none. A file that
  arrives late joins the loading screen that is up, or waits for the next one; slow, missing or offline: the normal
  screen, nothing waits.
- By hand: the picker at the bottom right (`‹` / `›`), 'hide lessons' / 'show lessons' (also the graphics menu's
  Interface row), or `BOOT.hb.open(i)`, `BOOT.hb.close()`, `BOOT.hb.current()`, `BOOT.hb.pages`, `BOOT.hb.setOff(v)`.
  `?handbook=0` turns it off. While a chapter shows, the loading panel is one line: the global bar and its phase text.

## Size, timers, main thread
- index.html (HANDBOOK-6, on claude/a0-prep-next1 9e1e85e75): 2.29 KiB gzipped more than the same build with no handbook
  at all (the loader, handbook_page.css, the host); 6.9863 MiB gzipped, 14 KiB under GATE MEDIA's 7 (7.03 with the
  handbook inline before HANDBOOK-5).
- handbook.<h8>.js: 182 KB (53 KB gzipped, its sheet included), one request per boot (cache-first after the first),
  none while hidden.
- Pictures: fetched only for the chapter shown and the next one (low priority), never in the file; 1.46 MB on disk in all.
- Main thread (hb_cost.js, 5 fresh pages): the file evaluated once, median 10 ms (worst 17); a chapter drawn, 1 ms
  (worst 9); put on screen with its layout, 5 ms (worst 19). The moving frames are CSS animations (transform and
  opacity only), the compositor's. boot_hb.js keeps two short timers: a 100 ms look while it waits for the loading
  picture before the first chapter (at most 6 s), and one 1.5 s timer to make the next chapter ready.
- Whole boots (hb_loadtime.js, SwiftShader in a cloud session, ?mode=sandbox, 9 pairs alternated): the loading lifted
  at a median 81.3 s with the lessons on (71.8-92.1) and 86.4 s hidden (70.6-93.4); app.js ran at about 11 s in both.
  Not longer within this noise (about 10 s); a GPU run on the box is `node tools/handbook/hb_loadtime.js --gpu`.
