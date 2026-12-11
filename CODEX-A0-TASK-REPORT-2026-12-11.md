# Wingsmith task handoff for A0

11 December 2026 · Base `46388ff18`. GitHub still reported this commit at `master` when the remaining tasks were started. Each implementation was isolated from the shared checkout.

| Task | Status | Branch and evidence |
| --- | --- | --- |
| C1 · Road traffic | Source and regression rows complete. Build and gates pending. | [codex/road-no-traffic](https://github.com/DeGaRoR/DeGaRoR.github.io/tree/codex/road-no-traffic) · published source commit `52524e149` |
| C2 · Amphibian taxi skip | Source published. Focused checks pass. Build, BUILT and in-game review pending. | [codex/skip-amphibian](https://github.com/DeGaRoR/DeGaRoR.github.io/tree/codex/skip-amphibian) · `128f41bdf` |
| C3 · Solid rocks | Step 1 accepted. Step 2a script published, Jolene results pending. Step 2b waits for the 2a results and Denis's approval. | [C3 report](https://github.com/DeGaRoR/DeGaRoR.github.io/blob/codex/solid-rocks/CODEX-SOLID-ROCKS.md) · `d13927292` |
| C4 · Apron triangles | Held at the upstream dependency. | `git grep -n ROADLOD origin/master -- flyDiy/src/viewer/pavement.js` returned no matches. |
| C5 · Graphics options | Source inventory published. | [C5 report](https://github.com/DeGaRoR/DeGaRoR.github.io/blob/codex/gfx-inventory/CODEX-GFX-INVENTORY.md) · `3110729a8` |
| C6 · Site cost | Source report published. | [CODEX-SITE-COST.md](https://github.com/DeGaRoR/DeGaRoR.github.io/blob/codex/site-cost/CODEX-SITE-COST.md) · `86c60ef7b` |
| C7 · Aircraft draw cost | Source report published. Exact live Cub/C172 mesh census pending. | [CODEX-PLANE-COST.md](https://github.com/DeGaRoR/DeGaRoR.github.io/blob/codex/plane-cost/CODEX-PLANE-COST.md) · `e5afe9f3f` |

## C1 · Road traffic

The editor now shows **none** at `-1` and **automatic** at zero. Composition preserves `-1`, the renderer makes zero traffic for it, and scenery life skips the automatic fallback. Omitted and zero values still get the old automatic rate. Positive values remain authored vehicles per km. Other legacy negative values continue to normalise to zero at composition. The patch changes `27_premises.js`, `premises_ui.js`, `render_premises.js`, `scenery_life.js`, and `_life_check.js`.

A focused source-function check passed for `-1`, zero, omitted, `5`, and legacy `-2`. Removing the scenery-life guard gave `0.8` automatic cars/km for `-1` on the test road, so the new zero-traffic case detected the regression. `git diff --check` passed. The queued build and `LIFE,BUILT` could not start from this session because Windows blocked Bash before the queue. The source branch needs the generated second commit with a title ending in `(built)` and the queued gate results before landing.

```bash
cd /d/workspace/codex-road-no-traffic
bash D:/Dev/flydiy-notes/cpu_token.sh run CODEX -- node flyDiy/tools/build.js
bash D:/Dev/flydiy-notes/cpu_token.sh run CODEX -- node flyDiy/tools/run_gates.js --only=LIFE,BUILT --jobs=2
```

## C2 · Amphibian taxi skip

A0 approved the shared guard in `skipAble()`, `placeLinedUp()` and `syncSkip()`. The only source change is `flyDiy/src/viewer/app.js`. Water starts clear the prior `lastStart` before returning. Land starts assign the record and successful line-up sets its `skipped` and `pose` fields. The placement body is unchanged beyond the shared guard. [Water start](https://github.com/DeGaRoR/DeGaRoR.github.io/blob/codex/skip-amphibian/flyDiy/src/viewer/app.js#L8407) · [Land record](https://github.com/DeGaRoR/DeGaRoR.github.io/blob/codex/skip-amphibian/flyDiy/src/viewer/app.js#L8455) · [Shared guard](https://github.com/DeGaRoR/DeGaRoR.github.io/blob/codex/skip-amphibian/flyDiy/src/viewer/app.js#L8507)

- A land plane can skip under the existing taxi, phase and wheel-contact rules.
- An amphibian starting on land can skip when its wheels are on the ground and the usual taxi conditions hold.
- A floatplane or amphibian starting on water has no skip button or line-up placement, including after a prior land start.

Extracted-function checks passed across all three paths and the amphibian-without-wheel-contact case. `git diff --check` passed. Windows blocked the queued shell before `node --check` could start. The generated build, BUILT and the in-game review remain owed.

## C3 · Jolene rock census

The published script replays both visual rings, uses each row's burial and the 0.30 m exposed-height rule, and prints per-cell rocks, cylinders and time plus totals at 100, 150, 200 and 400 m. The three positions are HOME stand, the densest shingle cell and the densest subalpine cell. Synthetic checks of ring split, burial and repeatability passed. Denis started a Git Bash session for the queued run. No Jolene output was available to this session when this handoff was written. The report's numbers remain pending. The physics and drawing changes in Step 2b still need approval.

## C4 · Apron triangles

The requested `ROADLOD` marker is absent in the verified master source. Resume when `claude/runway-fast-1` has landed and the marker is present. No apron files, triangle counts, or gates were touched.

## C5 · Graphics inventory

The report maps 44 graphics options over six presets and 267 drawing-related URL switches. The highest-priority discrepancies are the composite Water row losing rail-only combinations, the 100% garage render-scale floor, Jolene overriding the lighting pill, and reload paths behind the rail's instant-effect note. All 721 linked source lines resolved and `git diff --check` passed. `GFX` did not start through the queue. The inventory used source inspection without browser or GPU testing.

## C6 and C7 · Source reports

The two branches contain only their named Markdown reports. All 178 unique source anchors resolved. C6 counts 137 Jolene site records and 182 authored placements and traces their generation and rendering. C7 records authored equipment counts and the source path for a live Cub/C172 geometry census. The queued runtime census could not start from this session. The GTX 1060 timing was supplied in the brief. This snapshot's regular garage forces full render scale.
