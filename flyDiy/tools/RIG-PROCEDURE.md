# Testing procedure: page and GPU runs (A0, 15 Nov 2026)

The user, 15 Nov: "they all reinvent their harness, and most fail and need several tries; wasting time".
Read this before you write or arm any rig. It collects every trap that cost a slot this month.

## 0. Do you need the GPU at all?
- First choice: the node gates (`node tools/run_gates.js --only=NAME1,NAME2`; the "=" is required). Node flies the same solver as the game.
- Page / GPU only for: pictures, GPU timing, or a page-only check. Cloud sessions cannot render: node only.
- After editing src/: `node tools/build.js` BEFORE judging any gate. Many gates read tools/flight_core.js, not src.

## 1. The slot
- Every box run needs a slot from A0, even a 1-minute probe. An empty `boxlock.sh show` is not permission.
- Take: `bash flyDiy/tools/perf/boxlock.sh take gpu <WHO> "<what>"`. Drop it in an EXIT trap.
- Give the script a hard cap that ends it before your slot does, so it ends itself on time.
- Kill only your own PID tree (`taskkill /PID <pid> /T /F`), never a pattern kill. TaskStop leaves the script running. After a kill, run `boxlock.sh show` and drop anything still under your name.
- No riders: no node gate batteries beside a page run. Boots go from ~140 s to 270-360 s, and pictures time out.
- `node --check` the rig and preflight its files BEFORE taking the lock.

## 2. Boot the game the way a player does
- Serve with `node flyDiy/tools/_serve.js <port> <repo> --fallback D:/Dev/DeGaRoR.github.io` and open `flyDiy/index.html` or `dev.html`, the load door. Never load raw build files.
- Chrome: `--headless=new --remote-debugging-port=<p> --window-size=1600,900 --user-data-dir=<fresh tmp> --disable-gpu-sandbox --disable-frame-rate-limit --disable-gpu-vsync --no-first-run --hide-scrollbars`. Check the renderer: the GPU must be NVIDIA/AMD/Intel, never SwiftShader.
- Wipe `flydiy.*` localStorage once, before the first load (Page.addScriptToEvaluateOnNewDocument with a sessionStorage guard).
- The in-app browser pane draws NOTHING while it is hidden; use it only when it is on screen.
- Wait for `BOOT.whenReady()`, then for `BOOT.state === 'gone'` and `!BOOT.busy()` (allow 420 s). Reject loader fail/error records and require normal ready evidence: a watchdog can remove the cover before preparation finishes. `page_rig.js` checks this; diagnostic census runs can explicitly continue after rejection, but must not call that a passing boot.
- Then click `#bGo` until flying. "Flying" means ALL of these: BOOT gone; body has `mode-fly`; not `mode-ws`; no `body.rollShot`; sim t rising. The text HOLD/HOLDING is NOT flying.
- Careers: the welcome menu never shows on a rig, even with ?welcome=1. Use `?mode=career` to boot a career directly. For "New career, no tutorial", set `FLYDIY_CAREER_SKIP` from an init script (Game, 15 Nov).
- If you seed a design (flydiy.wip etc.), do it before the load and say so in the log. A seeded run that fails must be re-tried WITHOUT the seed before blaming the game.

### Wingsmith performance-audit reference (19 Nov)
- CPU ceiling revised by user after the host crash: 90°C. Run future GPU tests through `node tools/perf/thermal_run.js <evidence-dir> <test-script> [args]`. It reads LibreHardwareMonitor at localhost:8085, excludes distance-to-TjMax values, and stops its owned test tree at 85°C or sensor failure (5°C margin under the revised90°C ceiling; earlier75/80°C guards are historical). Do not launch unmonitored tests. Preserve temperature logs and the crash/reboot boundary in comparisons.
- Current benchmark option: `?mode=sandbox&perftrim=1&parkstock=1&groundcache=0`. It parks R1 cliff/rock rendering and generation, restores the simple ground texture recipes, loads only the three prebuilt Cub/C172/Jodel props, disables player fleet capture/baking and returns from flown_bake.js before initialization. Runtime-bake counters must stay zero after both round trips. The code remains available outside this opt-in preset.
- The terrain-height memo now mixes high hash bits before masking. A regular 2 m lattice previously used two of 16,384 slots. `terrainhash=legacy` is the same-build comparison option; `tools/_terrain_memo_check.js` checks 140,000 bit-identical samples across composition/lakes/wear/invalidation/build bypasses. Do not attribute the 193→162 s cross-run difference wholly to this change: the later same-build legacy run reached 164.872 s, across a host restart.
- Extra diagnostic cuts are separate from the default trimmed benchmark: `town=none` removes the mk_ town including default keep exceptions; `forestedge=0`, `subalpine=0`, `fmist=0`, `animals=0`, `cars=0`, `dust=0`, `waterfx=0`, `dmglook=0`, `scuff=0`, `cracks=0`. Cars means generated scenery cars and road traffic, not every authored static car prop. Crack-sheet fetch and whole scuff hooks are distinct switches. These do not remove AFB02/20 or the main water shader. A combined run cannot attribute seconds to an individual switch.
- The canonical living document is `reports/PERFORMANCE-REPORT.md`. Refresh it with `node tools/perf/update_report.js` after every meaningful experiment/result, including unsuccessful attempts. It embeds all historical focused reports; update current findings and data there rather than leaving a new isolated report as the only record.
- Before repeating an optimization experiment, read `reports/PERFORMANCE-ATTEMPTS-2026-11.md` for rejected approaches and measurement traps.
- Default to Sandbox directly into the full hangar at the user's 5120×1271 viewport/DPR 1, with the fixed private game-state fixture. Do not inherit studio mode silently. `tools/perf/shader_bill.js` now forces the hangar by default; use `--studio` explicitly for the separate studio case. It records the selected configuration and actual resulting studio state.
- Use visible Chrome for the manual-playtest reference (`--headed`). The fixed render viewport is not a claim that desktop F11 fullscreen was verified.
- Compare startup, studio-to-hangar or hangar-size changes, settling, departure and return as separate operations. Include first-use stalls before the loading panel appears and after it disappears; loader-step durations alone are insufficient.
- Timing comparisons must use the same draw-error instrumentation. In particular, capped error tracing can stop querying on an erroneous build while continuing on a corrected build. Use separate correctness captures and draw-error-tracing-off timing pairs.
- The user's 19 Nov published-build manual test supersedes the historical 6–9-minute case as the working baseline: studio about 2:56, studio off about 1:22, another 19 s until no lag, departure 54 s, return 2 s. Preserve the older log as historical evidence, without chasing that old timing further unless it recurs.

## 3. Grab frames the one way that works
- NEVER `Page.captureScreenshot` for the world. Headless shows the canvas see-through: you get the page background (#cfe0ec).
- Wrap `FLYDIY_AA.render`, call the original, then `gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(...)` right after it, alpha forced opaque, and encode the PNG/JPEG yourself. Row order: page_rig.js flips GL's bottom-up rows, and its frames are upright on this box (ANGLE D3D11, headless; LOOK-1's stills 13-15 Nov; `.info.topMean`/`botMean` are there to check). Game got upright frames with no flip on its own read path (15 Nov). If you read pixels any other way, check ONE frame before flipping.
- Wait frames with requestAnimationFrame (`FRAMES(30)`), never with sleep alone.
- Camera: `FLIGHT_PROBE.devFree(x, y, z, yaw, pitch)` (the free eye), near the aircraft. Terrain and the cover ring stream around the AIRCRAFT, so a free eye far away shows flat sky. If the subject is far from the spawn, first move the aircraft there with `FLIGHT_PROBE.place`, then put the eye near it with devFree (DIRT-STRIP, 15 Nov).
- Pause with the game's own `#bPause`, as a player would. If no frame arrives in 5 s, check renderer.info.render.frame over 1 s; if it doesn't move, the loop is not drawing.
- TRAP (16 Nov): `FLIGHT_PROBE.craft()` is the drawn Group, and its position is (0, 0, 0); the meshes move inside it. An eye "near the craft" taken from it looks at the world origin. Anchor a plane-relative eye on the sim's CG, `FLIGHT_PROBE.sim().cgPos()`. An aim within 5 m of the origin is a miss, never an eye.
- TRAP (16 Nov): `FLIGHT_PROBE.camGet().target` can be stale after `fly()` or a `place()`. Use it only as a cross-check of the CG, never as the anchor. Before each grab of a plane-relative view, project the CG through the game's camera (`FLIGHT_PROBE.camera()`) and check that it is inside the frame. Two misses stop the run (section 4). page_rig.js does all of this: `rig.eyeNear`, a `near` view, `rig.grab`.
- TRAP (21 Dec, WS-405): NEVER `SHOT_MODE.enter()` in a run that needs the flight to MOVE (a motion bug, a timed run, a sim clock). It is the photo mode (G3742) and PAUSES the flight (app.js photoBegin -> gmHold(true)): * World's chase grabs came out pixel-identical over 30 s, the sim's agl frozen. The grab above reads the WebGL canvas alone, so no UI needs hiding. For a moving run, log the agl or the sim's time on every grab and check it changes.
- TRAP (16 Nov, DIRT-STRIP): the FIRST grab after a long jump (a `place` km away, a far eye) can come back BLANK while the new place streams in: the loop runs, AA renders, no page errors, but rAF is at 9-10/s. The second grab at the same place is fine. Wait for the frame rate to come back, not a fixed sleep: page_rig.js does it (`rig.settleLoad()`: at least 20 frames a second, 2 s in a row, at most 90 s), after every `place()`, before every CLI view, and once more before it re-grabs a BLANK frame. A blank that one settle doesn't fix is a real miss.
- To start at the runway instead of the stand, use the game's own Skip (`#bSkip`, which lines up at the hold with the engine running): `rig.skipToLineUp()`, or `--skip` on the CLI. It is hidden when the start has no taxi (water, a classic pilot, the shed).

## 4. On the first miss: diagnose, don't retry
- Log WHY once: `BOOT.state`, body classes, `FLYDIY_HOLDS()`, `document.visibilityState`, rAF count in 1 s, the rAF callbacks by name over 1 s (it separates "the loop is not scheduled" from "the loop exits early"), renderer.info frame delta in 1 s, the render / AA.render call counts in 1 s, page exceptions and console errors (Runtime.exceptionThrown).
- Two misses = stop, drop the lock, report the WHY. Do not burn the slot on blind retries.
- Before you call it the game's bug: does the same rig work on the previous master? Does a known-good rig (section 5) work on yours?

## 5. The reference rig
- `flyDiy/tools/page_rig.js` (LOOK-1, 15 Nov) is the shared harness. It does sections 2-4: the server, Chrome on a free debugging port with its own profile, the real-GPU check (before the boot is spent), the flydiy.* wipe and an optional logged seed, the boot wait, Go until flying, `#bPause`, devFree, the AA.render grab, WHY on a miss, the hard cap, and its own Chrome killed by PID tree. Use it and add only your views:
  - Stills: `node tools/page_rig.js --views views.json --out <dir> [--q ...] [--cap 600]`. A view is `{ name, yaw, pitch, x y z | near: [dx, dy, dz] | agl, place: [x, z, agl], settle, wait, eval }`; `near` is relative to the aircraft's CG, read just before the view, and the grab first checks that the aircraft is in the frame (`craft: false` turns that off for a view that should not show it). `--skip` starts lined up. It writes `<name>.png` plus `page_rig.json` (base sha, GPU, every eye and the blank test). Exit 1 means a view was blank or failed; its WHY is in the JSON.
  - Your own measurements: `const rig = await require('./page_rig.js').start({ cap, q, seed, init })`, then `rig.fly()`, `rig.pause()`, `rig.place(x, z, agl)` (the aircraft to a far subject first), `rig.skipToLineUp()`, `rig.eyeNear(dx, dy, dz, yaw, pitch)` (relative to the CG; the next grab checks that the aircraft is in the frame), `rig.anchor()` / `rig.inFrame([x, y, z])`, `rig.eye(...)`, `rig.grab()` (PNG Buffer, `.info` has mean/sd/blank/eye), `rig.why()`, `rig.ev()` / `rig.J()` / `rig.frames(n)`, and `rig.close()`. The full usage is at the top of the file.
  - A draft on a CPU token, outside any GPU slot: `start({ soft: true })` (WS-258, 8 Dec). It FORCES SwiftShader (ANGLE's software GPU). `needGpu: false` alone does not: Chrome took the real GPU at 00:33 on 8 Dec, with no slot booked. Have your script refuse to shoot unless `rig.gpu` reads SwiftShader. SwiftShader is slow: draft at 720p, with a handful of settle frames, not 90.
  - Self-test: GATE PAGERIG (node, in the battery). The page half is `node tools/_pagerig_check.js --gpu --out <dir>`, by hand in a GPU slot.
- The rig it came from: LOOK-1's `rig_wabk.js` (13 Nov), in that session's scratchpad. Use it only for its measurements (flicker, clips), never as a template.

### 5b. A browser gate on another machine's GPU (the 1060 desktop; A0, 22 Dec)
- One switch: `FLYDIY_REMOTE_CHROME=<name | host:port>`, e.g. `1060`. Unset, nothing changes. Set, `page_rig.js` and `plane_shot.js` (so BETA, GARAGETAPS and every other gate that runs plane_shot) spawn no Chrome. They drive the remote machine's Chrome instead (`tools/remote_chrome.js`).
- What happens in a remote run:
  - THE HOSTS FILE `D:/Dev/flydiy-notes/remote_hosts.json` is UNTRACKED: home addresses never go in the repo.
    - It holds the box's LAN address and each machine's Chrome address and serving port: `{ "box": "<box ip>", "machines": { "1060": { "chrome": "<ip>:9223", "port": 8126 }, "hp": { ... 8127 } } }`.
    - A name needs it. Without it the run stops with a clear error, never a guess.
  - The page is served from this box with `_serve.js` on the machine's port (every interface), at `http://<box>:<port>`.
  - The run opens its OWN tab (`/json/new`), brings it to the front, and accepts any "Leave site?" dialog on it.
  - At the end it closes ONLY that tab, and never the remote's last one: a Chrome whose last tab closes quits, and the user must relaunch it. It never sends `Browser.close` and never kills anything there.
- The 1060 desktop: name `1060` in the hosts file. Its Chrome is started by the user with its own profile.
- Run a gate on it under a plain weight-1 CPU token, never a box `--gpu` token. No browser runs on the box, so `CPU_WEIGHT=1` is true here; without it cpu_token refuses a browser gate as a software browser:
  `CPU_WEIGHT=1 bash D:/Dev/flydiy-notes/cpu_token.sh run <NAME> -- env FLYDIY_REMOTE_CHROME=1060 node tools/run_gates.js --no-build --jobs=1 --only=BETA`
- THE LOCK: one remote run at a time per machine, `D:/Dev/flydiy-notes/remote_gpu_1060.lock` (`remote_gpu_hp.lock` for the HP).
  - Any file there holds it, even one written by hand (an owner line, maybe no pid).
  - A run waits for it (up to `FLYDIY_REMOTE_WAIT` s, default 3600), takes it with owner/pid/start, and removes only its own.
  - A lock older than 30 min is stale and is taken over.
  - Benchmarking or profiling the 1060 by hand: write the lock file first.
- The origin: a LAN `http://` address is a secure context only if the remote Chrome names it in `--unsafely-treat-insecure-origin-as-secure`. The run logs `isSecureContext`. Without it there is no service worker and no `crypto.subtle`.
- Numbers from a remote machine compare only with that machine: never with the box, never across builds without a same-day base on the same machine.
- A remote run's Chrome keeps its profile. Each load first clears the rig's own origin (`Storage.clearDataForOrigin`, only `http://<box>:<port>`), which stands in for a fresh profile.
- The remote tab is a rig to the game (`Emulation.setAutomationOverride`, so `navigator.webdriver` is true on that tab only). `welcome.js` skips the Welcome card and the mode menu only for a rig or localhost. Without it PAGERIG waited 420 s on the Welcome card.
- FILES: Chrome there cannot read a box path. `DOM.setFileInputFiles` with `D:/...` reads nothing on the 1060, and the page keeps its Cub (22 Dec, the angled-leg fork).
  - The one rig path that feeds a file is `plane_shot.js --build` (the fleet's Import, `#gFile`). In remote mode it builds the File in the page from the file's text (DataTransfer + a change event, the same user door).
  - It then FAILS the run if the rows that differ from the page's previous card did not move.
  - `page_rig.js` feeds no file: seeds, init scripts and probes travel as text, and the media come over HTTP.
  - A new rig that feeds a file must do the same.
- RECIPE: run a gate of YOUR branch on the 1060.
  - The 8125 server (A0's preview of A0's worktree) is NOT used. A remote run serves the tree it is started from, on 8126.
  1. In your own worktree, at your built commit, lay the remote tools over it, uncommitted (they are on `origin/claude/a0-remote-gpu` until it lands):
     `git fetch origin claude/a0-remote-gpu && git checkout FETCH_HEAD -- flyDiy/tools/remote_chrome.js flyDiy/tools/page_rig.js flyDiy/tools/plane_shot.js`
     First check that your `page_rig.js` / `plane_shot.js` equal master's: `git diff origin/master -- flyDiy/tools/page_rig.js flyDiy/tools/plane_shot.js` is empty.
  2. Wait for the lock: `cat D:/Dev/flydiy-notes/remote_gpu_1060.lock` is absent. The run would wait for it too, but it would hold a box token while it waits.
  3. From `flyDiy/`: `CPU_WEIGHT=1 bash D:/Dev/flydiy-notes/cpu_token.sh run <YOUR-LANE>-REMOTE -- env FLYDIY_REMOTE_CHROME=1060 node tools/run_gates.js --no-build --jobs=1 --only=BETA`
  4. Afterwards: `git checkout HEAD -- flyDiy/tools/page_rig.js flyDiy/tools/plane_shot.js && rm flyDiy/tools/remote_chrome.js` (the overlay never goes into your commits).
  - Reference: BETA on a0a9a5928 (22 Dec) took 83.7 s on the 1060 and 248 s on the box, with the same single red.

## 6. Results
- Pictures for the user go to the flydiy-notes evidence folder, never only to Temp. Sent inline.
- Put the eye/where in your JSON, and check it before comparing before/after.
- Name what you measured, the base sha, and what ran beside you.
- Performance audit: keep the single `reports/PERFORMANCE-REPORT.md` current using `node tools/perf/update_report.js`. Its measured-seconds ledger is backed by `reports/evidence/PERFORMANCE-2026-11-20/benchmark-ledger.json` and validated study analyses. Add control/candidate seconds, build, clock/fixture, visual scope, evidence and acceptance status for every substantial attempt. Preserve slower/failed attempts; never add independent deltas or report compiler-only seconds as loading savings.

### Focused mist/damage and runway field checkpoint (20 Nov)
- Build780109adbe73, fresh visible Chrome5120x1271, saved Cub/full hangar: all-on161.654/160.100 s (mean160.877), damage/scuff off148.000, pocket mist off125.702, both off116.105 s. Normal ready, GL checks,20s garage soak passed for all five; startup-only, no flight/crash acceptance. Other five prioritized systems, town, original runway cues, cracks and damage physics retained. Accepted cliff/player-bake exclusions common. Peak86°C;87°C guard,90°C user ceiling. Evidence: `reports/evidence/PERFORMANCE-2026-11-20/damage-mist-comparison/`.
- Conditional effects differ: damage/scuff12.877 s with mist,9.597 s without; mist35.175 s with damage,31.895 s without. Combined44.772 s, not the sum of isolated effects. These are diagnostic exclusions, not newly accepted cuts.
- Captured runway inputs are public recipe data in reference-close/runway-inputs.json; private saved fleet remains external. Bounded retained-session commands must finish promptly after the cold census.
- Higher-level runway compiler screen: original33.017 s; relief/curvature field reads25.470; holes26.825; ways23.035; all shape fields15.569; precomposed cue-material sampling28.016; fixed humidity colour/roughness30.287 s. Seven valid links, GL zero, peak77°C, one order only. Surrogates keep downstream branches live but omit actual cache construction and image/GPU acceptance. Do not integrate them as production shaders or claim17.448 s garage savings. Exact lower-level noise caching already failed; higher-level cache remains the next runway prototype.

### Integrated fields and scuff compatibility checkpoint (20 Nov evening)
- pavfields=1 is now an opt-in **integrated** unit height/curvature/slope bake; original high-poly strip mesh/contact, textures, holes, ruts and weather/wear remain. Build0ab57604f54a candidate157.672 s, two unchanged-design trips9.539/8.846 s, returns0.367/0.328 s, GL zero, garage20s maximum gap27.9ms.12 fields generated0.744 s;128 MiB texture plus128 MiB CPU backing. Actual rough-row controlled dry/wet image error maximum2 RGB bytes; cues-off negative control detected; patch GPU median8.971→6.752ms. Not every recipe/view or full-world FPS acceptance. Keep default OFF; no proven end-to-end saving without completed reference. Append-only edited-layout storage/reclamation remains prototype work.
- First candidate launch was stopped after a failed source-anchor preflight was noticed; corrected whitespace-independent anchor then passed actual table shader substitution and browser rendering. Keep candidate/ interrupted and candidate-2/ complete separately.
- Three same-build original-shader references were interrupted: sampled88°C; cold33°C start reached86°C under temporarily lowered85°C stop; final cold33°C/87°C guard lost LHM feed at last80°C. Last taskkill race was checked: no child/browser remained. Scuff-only off completed152.665 s; damage-look-only warm-start case sampled90°C and stopped. Those failures give NO loading times. Don't continue blind full-load retries; stabilize the monitor first. The cold33°C requirement avoids the initial warm-start spike but does not cure sensor timeouts. No CPU power/fan/BIOS changes were made.
- Default pavement common/map blocks remain byte-identical to the earlier valid captured program (default-shader-equivalence.json); that does not substitute for a completed new control. Trusted repeated retained-quality reference is still158.201–161.654 s on780109adbe73, original runway geometry/cues on, accepted cliffs/runtime-bakes exclusions only.
- fmistloop=1 compact-loop experiment:343 exact ordered sample/weight checks; both compile orders/all8 links passed. Pavement improvement reversed on repeat; no fixed saving or new full-game run. Leave OFF. Default elong=1/strat=0 already removes contour/layer math. Prefer shared atmosphere-atlas noise or a separately reviewed shared mist pass over another loop shuffle.
- Scuff sampler probe:18 links for nine complete captured shader pairs. tDmgG and tGrunge are the SAME cached CanvasTexture; aliasing frees one sampler so GD_OFF can be removed and computed mud/rain retained. All nine candidates linked/GL zero, maximum16 active sampler elements, peak75°C. Not integrated and not wet/crash image acceptance; restoring more work is not a speed claim. Records audit after two trips:49 records,73 wrapped materials,622722 attributed vertices,69ms premake, zero intact uploads. Consider verified per-finish shader specialization; earlier intact-key sharing already failed.
- Read the current summary in PERFORMANCE-REPORT.md. loading-history.json records separate fixtures/clocks; the193→162 s historical shift is not fully attributed to code. Do not describe the current160 s as literally all systems/ULTRA: advanced cliffs/runtime bakes remain excluded. Standard strip refinement remains0.3m along /0.05m across; no geometry cut was introduced.

### Pavement next-priority checkpoint (20 Nov)
- Completed pace8 reference164.592 s and scenery-cut121.247 s on232d06968cec, two round trips each, peak80°C. Further opt-in pavmicro=0 test152.447 s; combined scenery+pavmicro95.740 s on09555f4b5f53, two round trips each, peaks75/79°C. Single runs, not fixed savings. Keep broad cuts and micro option diagnostic until visual choices are reviewed.
- pavmicro=0 removes procedural shader cues for soft-strip bumps/ruts/hollows; geometry and contact are unchanged. Current default preserves those cues. The isolated compiler result repeated30.978/28.783→11.752/11.142 s. Hard+soft splitting totals28.676/30.268 s: no consistent saving, do not integrate as a startup optimization.
- Two-job pacing was rejected after a full-feature baseline hit the loading watchdog. Do not extend the watchdog to turn that into a passing result. Raw failures, thermal aborts and completed cases are all in PERFORMANCE-REPORT.md.

### Runway-cue preservation and road bounds (20 Nov continuation)
- User requires the micro-relief cues. Do not treat pavmicro=0 as an accepted final solution; label the95.740 s case combined visual-cut diagnostic. The canonical report now has an explicit exclusion matrix.
- Exact noise-corner cache pavnoise=1 passed80k CPU noise samples and dry/wet GPU pixel equality on an actual rough-runway material row, but whole loading182.456 s and controlled-patch GPU samples regressed. Leave it disabled; do not repeat expecting the isolated micro-off saving.8 MiB texture plus CPU backing; no approximation, no visual-cue removal. Evidence:material-cache/trimmed-pavnoise-1.
- Road query optimization uses the existing roadDistNear index only where a caller has a finite influence radius; original nearest-distance path remains for unbounded consumers. compose option boundedRoads:false is the exact CPU control. _road_bounds_check.js compares100940 results over97 fixture roads, including clearing/cover, tree exclusion, pavedNear/pavedAt; no geometry or visual density change. Whole-browser validation is required before interpreting its saving.

- Two road runs thermally stopped at85/86°C under the85°C guard; both excluded. User ceiling remains90°C. Final bounded repeat uses explicit WINGSMITH_THERMAL_STOP_C=87; guard polls250ms and fails closed. Default stop remains85°C. Do not change CPU power/fan settings; do not accept a partial run as ready. Preserve native benchmark exit code across GPU-lock cleanup.

- Completed road run trimmed-road-bounds-3 on780109adbe73:161.388 s, departures9.468/8.813 s, returns0.365/0.322 s, maximum garage gap18 ms, zero captured GL errors, peak84°C under87°C guard. Town/extra ecosystems/mist/64 animals/141 traffic/17 runways and original micro cues retained. Prior164.592 s reference gives modest3.203 s observed change, not guaranteed. Captured pavement sources identical. Keep the exact bounded queries; coefficient noise cache remains off. Next test should move higher-level shape calculations out of the shader, with measured error/weather invalidation, before more whole-load runs.

### Individual feature screening (20 Nov final checkpoint)
- User accepts only advanced-cliff fallback and runtime player-aircraft-bake removal. Town and all seven systems remain required. Cues are on at original cost; failed pavnoise cache stays off.
- Evidence: reports/evidence/PERFORMANCE-2026-11-20/feature-isolation. Same build780109adbe73, visible5120x1271 Chrome, same private Cub/full-hangar fixture; three all-on controls158.201/159.048/160.426 s. Six whole-startup group comparisons completed; mist cold run unresolved under safety stops. See report for marginal/phase/source data, not additive costs.
- Explicit startup-only retries use --boot-only, normal ready +GL checks +20s garage soak +normal process exit. Flight acceptance not asserted; previously aborted attempts remain excluded. Dust/spray and traffic use this scope; other feature-off cases have two completed trips.
- Mist compiler benchmark uses actual captured coarse19/fine119/pavement22 source pairs. Replaces the exact generated on ATMO.GLSL.MIST block with actual off block, atlas and other code unchanged. Two fresh real-GPU sessions/opposite orders;12 valid links; average isolated overhead1.587/2.071/3.289 s. Never sum into startup savings or call it a full mist-off loading result.
- Pace4 control reached normal loader ready but GL1281: INVALID, do not use193.580 s as a performance result. Earlier temperature/sensor aborts preserved in manifest attempts. Study guard87 C (90 C user ceiling),1Hz polling,3s missing-feed abort; only monitor process priority changed, no CPU power/fan settings. Compiler peak73 C; highest excluded sample89 C.
- Next useful work: damage appearance preparation (~9.9 s screening signal,18 fewer startup submissions), shared mist shader math, major common geometry/pavement path. Avoid spending loading-time work on tiny idle animal samples or cutting density. Active runtime scenarios still required.
