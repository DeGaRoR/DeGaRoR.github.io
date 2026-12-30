# Review of flyDiy performance on `claude/ci/final-V` (commit ae4a7c9b)

> Independent review, delivered to the user on 30 Dec 2026 as written below; the user agreed with the analysis.
> The ready patches for change 2 and their test results are in `SUGGESTED-FIXES.md` (this folder). No game code is changed by this folder.

My view: two changes are clearly worth making, two more depend on how much the loading target matters to you, and the small per-picture tuning should stop. The most concrete finding is a real bug: far trees are baked wrongly on any screen whose display scaling is not 100 %.

I had no graphics card here, so I could not measure frame times. I read the code, ran one standalone test, and ran the real page on software rendering. Nothing was changed or pushed; the working tree is left on the reviewed commit. Three read-only helpers inside this session swept the code; I re-read their key claims myself unless I say otherwise.

## Step 2: the changes worth making

### 1. Show the finished picture first, then work on the next one (medium, 2–4 days)

- **What the player notices:** the same 30 pictures, evenly spaced. My guess is late pictures fall from about 17 in 100 to a few.
- **Read:** the loop does all its work and hands the picture to the browser at the end of the same task (`app.js:25529`, final copy at `aa_resolve.js:596`). With 28–31 ms of work in a 33.3 ms slot, the hand-over falls right on a screen refresh.
- **Guess:** a 2 ms wobble then decides which refresh the picture lands on. Copying the last finished picture to the canvas at the start of the tick, and doing the heavy work afterwards, moves the hand-over away from that edge.
- **What makes it feasible:** the render path can already draw the scene and skip the final copy (`aa_resolve.js:594`).
- **What could go wrong:** up to one refresh more delay between stick and picture; the pacer's and recorder's statistics need re-basing.
- **Cheapest test:** from logs you already have, plot late-or-not against that picture's work time. If late pictures are not concentrated above about 26 ms, I am wrong.

### 2. Fix the far-tree bake and the first-visit tree failures (small to medium, 1–2 days)

- **What the player notices:** correct far trees on laptops and Macs, and no missing trees on a first visit.
- **Read and tested:** the bake sets each view's rectangle with a render target bound (`render_world.js:5320`). Three.js multiplies that by the pixel ratio, which the game sets to the display scaling (`app.js:352`).
  - Standalone, with your vendored three.js: at 125 % only 1 of 64 cells is right.
  - In the real game: see `tree-sheets-100-vs-150.jpg` in this folder (left 100 %, right 150 %). Your own sheet check passes it, because total coverage barely changes.
- **Read, first visit only:**
  - A tree picture that fails to load is never retried (`trees.js:303`); that species' bake is then refused.
  - One failed tree data file removes all trees for the session (`trees.js:178`).
  - The tree step gives up after 15 s and the world goes on without them (`app.js:19128`).
- **Guess:** the scaling bug is the testers' "brown rectangles"; the first-visit reports are the late or failed downloads.
- **What could go wrong:** very little. The sweep found the same call pattern in `atmo.js` and `clouds.js`; I did not check those.
- **Cheapest test:** zoom the browser to 125 %, reload, and look at a forest 200–500 m away.

### 3. Build the world once, not on every load (big, 2–4 weeks)

- **What the player notices:** garage to flight moves from about 108 s toward your 60 s target.
- **Read:**
  - Terrain meshes, ground colour bakes, tree sheets (42 in my small run), forest placement and pavement are generated on the main thread at every load.
  - None of it is stored between visits.
  - Behind the garage the build gets 12 ms slices, or 3 ms while the mouse moves, with a timer between them (`app.js:342`, `app.js:19343`).
- **Guess:** most of the 48 s is the same result every time and could be prepared at build time, as the ground raster already is.
- **What could go wrong:** a stale world after an update, a larger download, one variant per graphics preset.
- **Cheapest test:** one load with `?gfrest=40&gfbusy=40`, then read the per-step log. If the 48 s barely moves, the work is the problem; if it halves, the throttle is.

### 4. Stop loading 154 MB before the first line of game code (medium, about a week)

- **What the player notices:** a shorter first visit, and less memory use.
- **Read:**
  - The page fetches the island (37 MB) and 800 ground files (117 MB on disk) before any game script runs (`tools/build.js:1389`).
  - The physics helper thread and the house helper thread then fetch and unpack the same data again (`sim_host.js:236`, `house_worker.js:131`).
  - The offline cache registers only after all that (`storage.js:33`).
- **Observed:** in my software runs the page held 6–8 GB before the flight. Software rendering inflates this, so treat it as a hint.
- **Guess:** this is most of the extra first-visit minute. At 20 Mbit/s, 154 MB alone is about 60 s.
- **What could go wrong:** the world model reads those files all at once, so late-arriving parts need a merge path.
- **Cheapest test:** a first visit with `?raster=0` against the default, timing page open to garage.

### 5. Fewer draws for the player's aeroplane (medium, only if the test says so)

- **Read:** the feature that merges the flown aeroplane's parts is off in browsers (`flown_bake.js:69`). A code comment claims it takes a Cessna from 261 to 90 draws.
- **Guess:** this is worth 3–5 ms a picture. This is the weakest item, and I know you deferred it on 21 Nov.
- **What could go wrong:** the look at close range, and bake time at load.
- **Cheapest test:** hide the aeroplane for 10 s of taxi and read the render column. Under 2 ms difference: drop it.

## Step 3: where I disagree, and what was overlooked

- **The 28–31 ms is partly self-made.** The forest streamer is granted 85 % of the picture's length minus the other work (`render_world.js:7195`). While trees are queued, which is the first two minutes after every start, it steers each picture to at least 28.3 ms. That leaves 5 ms for the browser and the graphics card.
- **"On time" is judged at the picture's start, against 33.3 ms.** Your EVEN-WAIT note says so itself. The line that matters is on the glass, and it is lower. Each recent lever buys 2–6 points; change 1 attacks the cause.
- **"The GPU was busy" does not explain bad tree sheets.** Graphics commands run in order, so load alone should not blank a bake. The hold, retry and IMP-GUARD layers hide symptoms; your own note calls the cause "not proven".
- **The world-build work went into slicing.** That keeps the garage smooth but removes no work, and the garage throttle stretches it.
- **Overlooked: memory.** Three copies of the world data sit in three threads. Guess: this is my first suspect for the unexplained first-load crash (heap 2.9 to 11.9 GB), and on a GTX 1060 class machine it probably matters more than frame rate.
- **I agree with** the 30 cap, physics on its own thread, the single scene walk per picture, and not chasing 60.

## Is more performance work worth it?

Partly. Do 1 and 2: they are cheap and change what players see. Do 3 and 4 only if the 60 s target and first impressions matter enough for weeks of work. Stop the small per-picture levers; they are past the point of return, and some of them fill the room the others free.
