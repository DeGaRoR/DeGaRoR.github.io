# Suggested fixes for the far-tree faults

Three patch files, ready to apply, **not applied**. They are made against branch `claude/ci/final-V` at `ae4a7c9b`
and apply cleanly from the repository root (`git apply --check` passes for all three). No game code was changed: this folder holds only the
note, the patch files and the check scripts.

```
git apply 01-tree-sheets-display-scaling.patch
git apply 02-same-fix-other-bakes.patch
git apply 03-tree-map-retry.patch
```

## What each patch does, and how far it is tested

| Patch | What it changes | Tested by me |
|---|---|---|
| 01 | The far-tree pictures are drawn correctly at any display scaling (`render_world.js`, 4 places) | Yes, in the real page |
| 02 | The same one-line correction in the haze, cloud-shadow and rock-sprite bakes (`atmo.js` 3 places, `clouds.js`, `rock_map.js`) | Only that the game runs without errors; the effect on the picture is not checked |
| 03 | A tree picture file that fails to download is tried three times instead of once (`trees.js`) | Yes, in the real page |

## The fault behind patches 01 and 02

The game draws each tree from 64 directions into one sheet of 8 x 8 cells. It places each cell with
`renderer.setViewport` and `renderer.setScissor`. three.js multiplies those rectangles by the canvas's pixel ratio,
even when the drawing goes to an off-screen sheet. The game sets that ratio to the display scaling (up to 1.75,
`app.js:352`). So at 125 % or 150 % scaling, or with the browser zoomed, every cell is drawn that much too large and
too far from the corner. Trees straddle cell borders and most directions land in the wrong cell. No cell is empty or
black, so the game's own check of the sheet passes.

The fix divides the rectangle by the pixel ratio, as `plane_thumb.js:165` already does. At 100 % scaling this is a
division by 1, so nothing changes there.

## Results

All runs: the real page, software rendering (no graphics card), the small test world (`world=none`), the lowest
graphics preset. "Across borders" counts sheets where more than 2 % of the texels on the cell borders are covered by a
tree; a tree that sits whole in its cell touches almost none.

| Code | Scaling | One tree file failed once | Sheets baked | Sheets with trees across cell borders |
|---|---|---|---|---|
| Today | 100 % | no | 42 | 0 |
| Today | 150 % | no | 42 | 21 |
| Today | 150 % | yes | 41 | 20 |
| Patched | 100 % | no | 42 | 0 |
| Patched | 150 % | yes | 42 | 0 |

- Patched at 150 % gives the same coverage as 100 % on all 42 sheets, to the last digit.
- Today's code, after one failed download of one cedar picture file, logs `impostor bake refused: cedar_tree.glb ... map
  not decoded` and then `trees: a planted tree has no far picture: cedar_tree.glb ... (16 trees)`. The patched code asked
  for the file a second time and baked all 42 sheets.
- A separate small three.js test of the fix alone gives 64 of 64 cells right at scalings 1, 1.1, 1.25, 1.33, 1.5 and
  1.75 (before the fix: 1 of 64 at 1.25, 1.5 and 1.75).

Not done: the project's gates, the build, a run on a real graphics card, the full island. I expect the same result
there, because the fault is in how the rectangle is computed and not in the hardware, but the team should confirm it.

## Cheapest check on the 3080

Set the browser zoom to 150 %, reload, and look at distant trees. Then apply patch 01 and repeat. If the trees look
the same before and after, I am wrong about what the testers saw.

## A gate that would have caught it

Bake the sheets with the page at a device scale factor of 1.5, read one sheet back, and require that almost no
covered texel lies on a cell border:

```js
// px = the sheet's RGBA bytes, N = its side, T = N / 8 (one cell)
let edge = 0, n = 0;
for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) for (let q = 0; q < T; q++)
  for (const [x, y] of [[i*T + q, j*T], [i*T + q, j*T + T - 1], [i*T, j*T + q], [i*T + T - 1, j*T + q]]) {
    n++; if (px[(y * N + x) * 4 + 3] >= 100) edge++;
  }
const share = edge / n;   // measured: 0.000 to 0.004 when right, up to 0.275 when wrong; a limit of 0.02 separates them
```

## Left out on purpose

- **Download of the tree models (`treeWarm`).** A failed model download is kept as failed for the whole session
  (`trees.js:172-190`, and `assets.js` keeps the failed request too). The downloader has its own retry for stalled
  downloads, which I have not studied, so there is no patch from me. Worth the team's look.
- **The 15-second limit on waiting for the trees** (`app.js:19128`). What to show the player when trees are late is a
  design choice, not a bug fix.
- **Showing the finished picture first.** No code from me: I have not run it, and its value depends on a measurement
  only the 3080 can give. The place for the split is the last step of `aa.render` (`aa_resolve.js:594-596`), which
  copies the finished picture to the canvas. First test, without any code: in an existing flight recording, check
  whether the late pictures are the ones whose work ran long. If they are not, drop this change.
- **Building the world once, the 154 MB of loading, the aeroplane's draw count.** The recommendations in the review
  stand. They need the team's own numbers before any code.

## How to repeat my runs

`check/run2.js` wraps the project's `tools/soft_still.js`: it sets the display scaling (`--dsf 1.5`), serves the
patched files in place of the repository's (`PATCH_DIR`, with `--page dev.html`), and can fail one tree file's first
request (`ABORT=1`). `check/prof_stage.js` reads the sheets back and writes the border measure. `check/viewport_test.js` and
`check/viewport_test_fixed.js` are the small three.js test, before and after the fix.
