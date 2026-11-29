# The performance benchmark, 29 Nov 2026 (PERF-LEAD)

The user, 29 Nov: "keep going, don't forget to set clear benchmarks and improvements against it", and ~17:10: "the initial
benchmark should be the version right before the credits restart. We'll call that one Suzanne, and compare against it".

**SUZANNE** = master `9d0b8bbeb` (HOTFIX 2, Thu 26 Nov 21:43), the last master before the 28 Nov restart and the week's first
train (L40P) - CONFIRMED by the user (29 Nov ~17:15: "yes, Suzanne is HOTFIX 2 I guess"). Every measure below is taken FRESH on Suzanne's own build, with the
same rig, the same plane and the same window as the rows compared with it; the older rows (L40N, L40P) stay as context only.
Every change is judged on these four numbers, on the user's box (RTX 3080, 5120x1440, headed Chrome, cold profile unless said),
and a change lands only when its row shows the gain (or no loss where it is a fix).

THE AEROPLANE (the user, ~17:30: "benchmarks should use realistic planes, like the Cessna T-RUEX. Using the base little plane
does not cut it"): B1-B3 fly the Cessna 172R T-RUEX (`builds/cessna172r_2026-11-08.json`, byte-identical on Suzanne, master and
the lab), seeded into the working slot before the page (`boot_perf --seed-build`, the game's own door for a returning player's
build); B4 the Chinook (`builds/chinook_2026-09-21_corrected.json`). NOTE: the earlier boot_perf rows named "the default Cub"
flew the stock pin's GEN_DEFAULT ('Garage Special', `tools/_stock_pin.js`), not the Cub - context only, never compared; the
standing ledger's first row (L40P) is marked so, and `train_load_row.sh` now seeds the Cessna and skips context rows.
The run: scratchpad `bench_quiet.sh` (Suzanne, L40R, the lab: B1+B2 in one load, B4, then B3 while the window lasts).

EVERY BENCH ROW IS A REAL BROWSER MEASUREMENT (the user: "All tests using real in browser numbers"): headed Chrome on the
box's GPU. Node or headless figures appear only as diagnosis notes, labelled so; the plane_shot stills (SwiftShader) judge
looks, never speed.

## The four measures

| # | Measure | How it is taken | Suzanne (to measure) / context until then | Source of the context |
|---|---|---|---|---|
| B1 | Cold load: the garage on screen (s), the world ready behind it (s), programs linked, felt link wait (s) | `tools/perf/train_load_row.sh` (2 cold loads of the plain address, the default Cub, Go at +160 s; medians) | garage **32.5 s**, world **104.7 s**, **510** programs | L40P, 29 Nov 01:00 (the WS-056 pair's default loads); ledger `flydiy-notes/evidence/train-load-rows.csv` |
| B2 | The garage's GPU frame (ms, median and 90th) with the aeroplane filling the view; the livery's share | one garage load, `?recgpu=pass:1`, 25 s with the markings, 25 s without (`tools/perf/decal_knockout_init.js`, `tools/gpu_passes.js`) | **not yet measured** (first row pending) | - |
| B3 | The flight: share of seconds at 29+ fps, frames over 100 ms, GPU median / 90th (ms), big uploads (> 10 MB) | the journey row (8 min, the default route), `tools/perf/profile_window.py` + the flight log | **73.2 %**, **7** frames > 100 ms, GPU **24.8 / 39.9 ms** | L40N check, 25 Nov 01:48 (quiet) |
| B4 | A heavy aeroplane's roll-out: the screen after Go (s), its programs | the Chinook from the garage, Go at once | roll-out screen **146 s** (the user's log, 28 Nov, ?fmist=c, custom gfx) - to be re-taken on the bench | the user's flight log 20261128T190845 |

## The changes, against it

| Change | Where | B1 | B2 | B3 | B4 | State |
|---|---|---|---|---|---|---|
| WS-056: the cloud-pass mist kept, its drift fixed | perf-lead-12 (L40R) | 0 (the alternative ?fmist=c cost +10 s garage, +24 s world) | - | not measured | - | landed in L40R; look to the user's eye |
| Far terrain slot rows ON (two bugs fixed: slotAlloc indices, the index buffer's WebGL2 type) | perf-lead-16 (fix), ON pending proof | - | - | 22 Nov: big uploads 28 -> 0 in the journey | - | proof in progress (contrast -16 vs -14, stills to +120 s) |
| Loading shortcuts back ON (nearfirst, settle=near, worldbuild-7) | perf-lead-16 (L40S) | expected world -10 to -15 s (their price when off) | - | - | - | L40S's standing row will show it |
| Lever 2: one light layout per scene | 17a/b/h (local) | programs 509 -> 502 (-7) | - | expected fewer relinks when lights switch in flight (not yet measured) | - | works; small at load |
| One-state scuff + one clear-coat class | 17g (?ccall=1) + ?scuffopt=liteone | -26 programs (with lever 2) | - | - | expected | measured once; standalone row pending |
| Plain reflection cube | 17i (local) | expected about -80 programs (the cube was 89) | - | - | - | written; row pending |
| Finish merge (16 kept of 36) | 17i, default ON | not yet counted | - | - | expected | looks approved by the user |
| Crash cut folded into the base programs | - | - | - | - | - | not started |
| Livery markings baked once per aeroplane | - | - | the lever if B2 shows the share | - | - | waiting on B2 |
| Live loading: the three atomic streamer units, the impostor bake | - | - | - | the in-flight hitches | - | after the far-terrain proof |
