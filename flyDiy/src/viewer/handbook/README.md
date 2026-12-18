# The Builder's Handbook on the loading screen (branch claude/ready/builders-handbook-1)

## The final files
- `src/viewer/handbook/handbook.js` (the kit: `HANDBOOK.render(root, page)`), `page01_balance.js` ... `page09_pilot.js`
  (30 chapters, ids 01A ... 12A, pushed onto `HANDBOOK_PAGES`), `boot_hb.js` (the boot hook), `handbook.css`.
- `media/handbook/*.webp` (52 pictures, official planes only).
- Wiring: `src/viewer/boot.js` (two hooks, `BOOT.onShow` / `BOOT.onHide`), `src/viewer/body.html` (`<div id="bootHb" hidden>`),
  `tools/build.js` (inlines the handbook after boot.js; the css in the styles), `tools/_media_check.js` (the chapters name
  their pictures bare under media/handbook/).
- Checks: `tools/_handbook_check.js` = GATE HANDBOOK (core, static, 0.1 s; `--fit` adds the browser fit check),
  `tools/handbook/hb_fit.js` (every chapter in the real boot screen at 13 sizes: 5 desktop, 5 upright phone, 3 sideways
  phone; nothing touching; PASS 30 x 13 on 16 Dec).
- The making of it: `tools/handbook/` (README.md, CLAIMS.md: every claim against the code and a handbook).

## Approved and open
- 01-08 (24 chapters: balance, wings, tail, cooling, materials, wheels, the body, the fin): built and reworked round by
  round on the user's notes; their last note ("08a stereotypes shows no pictures") is fixed. No formal sign-off was given.
- 09-12 (6 chapters, piloting: 09A tailwheel take-off, 09B three-point landing, 10A nosewheel landing, 11A/11B short
  take-off and landing, 12A floats take-off): sent to the user on 16 Dec, no verdict yet: OPEN. 12A is measured in the
  game; the other five rest on the flight model's physics and the handbooks, not measured runs (CLAIMS.md note 15).

## Start, stop, step
- Automatic: `BOOT.show(set)` opens a chapter the player has not seen (seen = shown 8 s, or picked by hand;
  localStorage `flydiy.hb.seen`); `BOOT.hide()` closes it; the settings set shows none.
- By hand: the picker at the bottom right (`‹` / `›`), or `BOOT.hb.open(i)`, `BOOT.hb.close()`, `BOOT.hb.current()`,
  `BOOT.hb.pages`. `?handbook=0` turns it off. The loading panel stays one line: the global bar and its phase text.

## Size, timers, main thread
- index.html: about 149 KB of script (43 KB gzipped) + 28 KB of css (7.5 KB gzipped). GATE MEDIA's wire budget holds.
- Pictures: fetched only for the chapter shown (`<img>` in the page, nothing prefetched); 1.46 MB on disk in all.
- No timer, no requestAnimationFrame, no canvas: each chapter is one CSS animation loop (transform and opacity only,
  `animation: ... infinite`), played by the compositor while the main thread loads. Script runs only when a chapter
  opens (one render, a few ms) and on the picker's two click listeners. Each chapter also works as a still.
