# The performance benchmark, 29 Nov 2026 (PERF-LEAD) - updated Mon 30 Nov 01:30

The user, 29 Nov: "keep going, don't forget to set clear benchmarks and improvements against it", and ~17:10: "the initial
benchmark should be the version right before the credits restart. We'll call that one Suzanne, and compare against it".

**SUZANNE** = master `9d0b8bbeb` (HOTFIX 2, Thu 26 Nov 21:43), the last master before the 28 Nov restart and the week's first
train (L40P) - CONFIRMED by the user (29 Nov ~17:15: "yes, Suzanne is HOTFIX 2 I guess"). Every measure below is taken FRESH on
Suzanne's own build, with the same rig, the same plane and the same window as the rows compared with it; the older rows (L40N,
L40P) stay as context only. A change lands only when its row shows the gain (or no loss where it is a fix).

THE AEROPLANE (the user, ~17:30: "benchmarks should use realistic planes, like the Cessna T-RUEX. Using the base little plane
does not cut it"): B1-B3 fly the Cessna 172R T-RUEX (`builds/cessna172r_2026-11-08.json`, byte-identical on Suzanne, master and
the lab), seeded into the working slot before the page (`boot_perf --seed-build`); B4 the Chinook
(`builds/chinook_2026-09-21_corrected.json`). The earlier boot_perf rows named "the default Cub" flew the stock pin's
GEN_DEFAULT ('Garage Special', `tools/_stock_pin.js`) - context only, never compared; `train_load_row.sh` now seeds the Cessna
and skips the ledger's context rows.

EVERY BENCH ROW IS A REAL BROWSER MEASUREMENT (the user: "All tests using real in browser numbers"): headed Chrome on the box's
GPU (RTX 3080, 5120x1440, cold profile). Node or headless figures appear only as diagnosis notes, labelled so.

## The four measures, and Suzanne's values

| # | Measure | How it is taken | SUZANNE | State |
|---|---|---|---|---|
| B1 | Cold load: the garage on screen (s) | boot_perf, Cessna seeded, cold profile, headed 5K | **54.8 s** (56.3 / 53.3) | measured 29 Nov 20:55-21:30 (shared box) |
| B1w | Cold load: the world ready behind the garage (s) | same load, `FLYDIY_LAB.gfS.ms` | **163.9 s** (147.2 / 180.5) | measured; this one swings 112-194 s between loads of one build - judge on 3+ loads, quiet |
| B1p | Cold load: shader programs linked | same load, the 'prog' events | **618** (both loads) | measured |
| B2 | The garage's GPU frame, the livery's share | `?recgpu=pass:1`, markings on / off (`decal_knockout_init.js`) | **14.5 ms** (all passes); the scene pass 9.6 ms with the markings, 9.8 without: **the livery costs nothing measurable** | measured |
| B3 | The flight: seconds at 29+ fps, frames > 100 ms, GPU median | the 8-min Cessna journey (`journey_first8_cessna.json`) | **not yet** (context L40N with the Cub: 73.2 %, 7 frames, 24.8 ms) | Suzanne's row booked Mon 06:00 |
| B4 | The Chinook's roll-out: the screen after Go (s) | the Chinook from the garage, Go at once | **not yet** (context: the user's log, 146 s) | after B3 |

## The rows against Suzanne (B1, Cessna, shared box)

| Build | Loads | Garage on screen | World ready | Programs | Garage GPU |
|---|---|---|---|---|---|
| **Suzanne** 9d0b8bbeb | 2 | **54.8 s** | **163.9 s** | **618** | **14.5 ms** |
| L40R ce878c683 (the train on master) | 2 | 53.6 s (-1.2) | 156.7 s (-7) | 618 (0) | 14.1 ms |
| The lab (lever 2, plain cube, finish merge, shortcuts on) | **1** | 52.5 s (-2.3) | 112.9 s (-51) | 606 (-12) | 13.5 ms |

The 23:40 bench of the four prototypes (lab2 all switches off vs all on, then the flight on Suzanne and on the lab) was STOPPED
at 23:45 at the user's word (the user was on the box: "no perf tests"); it had only started its first load, no rows. Rebooked
**Mon 30 Nov 06:00** (A0's default), and it runs only once A0 puts PERF-LEAD back at the head of `gpu_queue.txt`. (Its first
attempt also met a leftover hand-started server on port 8793 - killed; the port is free for load_matrix's own server.)

## The changes, against Suzanne

| Change | Where | Measure | Effect | Proof |
|---|---|---|---|---|
| WS-056: the cloud-pass mist kept, its drift fixed | L40R (landed) | B1 | 0 s (the alternative ?fmist=c cost +10 s garage, +24 s world) | paired loads, 29 Nov 01:00; the look awaits the user's eye |
| Far terrain slot rows: two bugs fixed (the transparent mountains), ON again | perf-lead-18 (L40S) | B3 | big uploads in the journey 28 -> 0 (22 Nov); getError 1282 -> 0 | browser proof yes; the flight row is due |
| Loading shortcuts back ON (nearfirst, settle=near, worldbuild-7) | perf-lead-16 (L40S) | B1w | expected world -10 to -15 s | L40S's standing row |
| Lever 2: one light layout per scene | lab (17h) | B1p | 509 -> 502 programs | paired census, busy box |
| One-state scuff + one clear-coat class | lab switches (?scuffopt=liteone, ?ccall=1) | B1p | -26 programs (with an earlier lever 2) | census once; standalone row due |
| Plain reflection cube | lab (17i), default on | B1p | expected about -80 programs | in the lab's 606; not isolated |
| Finish merge (16 kept of 36) | lab (17i), default on | looks | approved by the user | stills |
| Livery markings | - | B2 | nil (9.6 vs 9.8 ms): the bake is dropped | bench 29 Nov |
| Phone test flight without reloads (PERF-SLIDERS) | L40R | phone | the way back to the garage 27.9 s -> 0.65 s on the S20 | the S20 |
| Prototype: material maps per light setup (?propmaps=1) | perf-lab2 | B1p | node: 35 -> 6 programs per light setup | browser row Mon 06:00 |
| Prototype: crash cut folded into the base programs (?cutfold=1) | perf-lab2 | B1p | node: the "+ cutaway" variants share the base key | browser row Mon 06:00 |
| Prototype: lighter pavement program (?pavlite=1) | perf-lab2 | B1 (pavement link) | node estimate: 759 KB -> 273 KB of unrolled shader code | browser row Mon 06:00 |
| Prototype: the world's build cut into small steps (?lifesteps=1) | perf-lab2 | B3 (hitches) | node: identical output; the HLOD steps not done (~1 day) | browser row Mon 06:00 |

## What it means (the reading, 30 Nov 01:30)

1. **Loading did not get worse; the plane got heavier.** The "it feels longer" of the evening is the switch from the stock
   'Garage Special' (garage 32-33 s) to the Cessna T-RUEX (garage 53-56 s on Suzanne itself). Same code, +22 s for a real
   aeroplane: the honest number a player meets is **~55 s before the garage shows**, and it was already that on Suzanne.
2. **The trains since Suzanne are neutral at load.** L40R against Suzanne: garage -1.2 s, world -7 s, programs equal. Both are
   inside the noise of two loads on a shared box. No regression, no gain at load; the week's gains are in flight and on the phone.
3. **The world behind the garage is where the first real gain shows - one load, not yet proof.** The lab's world was ready at
   112.9 s against Suzanne's 147-181 s. Most likely the loading shortcuts and the far terrain rows. But one load of a measure
   that swings 112-194 s on this box proves nothing alone: it needs 3 quiet loads (Mon 06:00 and L40S's standing row).
4. **The garage wait is shader compiling, and it has barely moved.** Programs 618 -> 606 so far (-2 %), garage -2.3 s. The
   diagnosis (21 of 33 s of the garage on the small plane is compile, first frame and recheck) says the garage only gets
   materially faster when the program count drops by hundreds, not dozens. The four prototypes are the first levers of that
   size (material maps per light setup alone: 35 -> 6 per light setup in node); Monday 06:00 says whether the browser agrees.
5. **The livery is free** (B2): no work goes there.
6. **The flight and the heavy aeroplane are not benched yet against Suzanne** (B3, B4). Until then the flight claims (fewer
   hitches, big uploads 28 -> 0) are earlier journeys with another plane - context, not proof.

**Where that leaves the user's goal ("load times still much too long"):** the measured state is ~55 s to the garage and ~2.5 min
to the world with a realistic plane, essentially unchanged since Suzanne. The next measured step that can move the garage is
the prototypes' bench (Mon 06:00); the decision then is keep/drop per switch on its numbers, one ready of the winners, and
L40S's standing row (3 loads, the Cessna) as the next ledger line.
