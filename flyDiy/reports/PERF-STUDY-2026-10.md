# flyDiy performance study — 14 October 2026

## Decision in one page

Keep the 30 fps cap. It improved pacing substantially. Recover the work underneath it, and stop measuring success only against the last accepted train. The immediate priorities are **a fixed performance reference, bounded world work per visible frame, and a smaller HOME draw/material footprint**. Load-time investigation should proceed alongside those changes. Town geometry and reflections need explicit budgets before becoming a larger part of the default picture.

There are three different problems:

1. **Sustained frame cost has grown.** The gate's Cub chase taxi row rose from 13.1 to 18.9 ms of main-thread loop and from 9.5 to 13.1 ms of renderer-call time. This is +44% and +38%, respectively [B3, B13]. Part is pacing/driver behaviour under the new cap; the data do not support subtracting a universal 2 ms correction. Content and aircraft hybrid changes also added real work [H38, H32, H41b].
2. **Evenness fails in workloads the short gate does not represent.** The owner's uploaded session has running stand/taxi p99 116.7 ms, p99.9 about 684 ms and 92 intervals over 100 ms in 5,888 frames. Its worst running intervals follow hundreds of milliseconds of world work, rather than renderer work [L]. This is an older custom-settings/editor session, not a current-default flight benchmark. It establishes a failure mode, not today's default failure rate.
3. **Loading has grown, with no named cause for a large late step.** The bench's warm navigation-to-garage rose 45.3 → 67.4 s, first flight 54.5 → 78.9 s [B3, B13]. Train 43's quiet full-bench rerun still read 45.1/56.5 s [H43]. The later stored baseline absorbs the increase. The precise cause of that roughly 22 s increase remains unproved.

The strongest new evidence beyond the pre-study is the Metlakatla report [M]: at roughly 4 km, ON adds **12.1 ms loop, 6.9 ms render and 3.3 ms worldUpdate**, with roughly **0.5 GB extra plot geometry** and **1.5–2.3 GB extra reported JS heap**. Far plots/roads and town bookkeeping deserve attention before another redesign of the already batched far houses. The report did not reach town; it cannot certify a close approach or landing.

Recommended six packages: (1) reference and measurement repair; (2) load attribution/recovery; (3) HOME draws, uniforms and parked shadows; (4) vegetation geometry/residency; (5) shared world deadline and hitch removal; (6) bounded town and reflection paths. Packages 1 and 5 come first for evenness. Packages 2–4 can follow in focused sessions. Package 6 has two separately accepted sub-deliveries and may take several sessions.

**Scope of this study.** Source frozen at local `origin/master` **b0cbaf781ca9c8feef285d3d09fd8f6186ffd338**, train 54b built from a6d0ac056. Read in a separate managed worktree on `codex/flydiy-perf-study-2026-10`. No browser, build, cook, gate, census execution, GPU benchmark or simulation was run. Only file/history reads and short Node JSON/log analysis ran; the supplied log analysis took under a second. No runtime code was changed, committed or pushed. All fresh numerical results below are offline analysis of existing evidence.

## 1. What the measurements actually mean

“Loop” is elapsed main-thread work around a frame, not total CPU across workers. “Render” is elapsed CPU time around rendering calls; it includes submission, driver waits and possibly GPU back-pressure. **Render is inside loop. Do not add them.** Shadow and other recorder slots can be separated by nested instrumentation, whereas rollout's renderer wrapper and shadow wrapper overlap. Worker physics must be read through `wms`, dilation and lag, not inferred from the near-zero main-thread solver row [T, R]. GPU work and CPU work overlap; a sum of their medians is not a frame prediction.

Draw counts depend on scope: FRAMECOST main/shadow, renderer total calls including reflection, census visible objects, and allocated geometry are different quantities. The Metlakatla report's 8.9 M plot triangles are a scene-residency census; only 86 k were in the main camera frustum at its endpoint. They are **not 8.9 M proven rendered plot triangles per frame**. The same distinction applies to its town-kit shadow-caster inventory: caster eligibility does not prove all those triangles entered the shadow frustum [M].

The 33.3 ms target is a presentation interval. At 60 Hz a missed presentation often becomes 50 or 66.7 ms. A steady 30 average can conceal a poor sequence of intervals. Also distinguish percentage of long intervals from the gate's “uneven” metric: the latter counts consecutive changes in rounded 60 Hz refresh counts. The two percentages are not interchangeable [T].

The pre-study's two dates are display dates. The current light baseline actually has timestamp **2026-10-12T23:28:02.936Z**, which is **13 October 01:28 Brussels time**; measured commit ee466b792, label t41bq. The baseline file was committed in 39570350b. It is not a measurement of train 54b [B13].

### Verified slide, same stored light-gate rows

| Cub chase / bench metric | 3 Oct reference | 13 Oct reference | Difference |
|---|---:|---:|---:|
| Taxi loop | 13.1 ms | 18.9 ms | +5.8 ms |
| Taxi render | 9.5 ms | 13.1 ms | +3.6 ms |
| Delivered taxi fps | 33.2 | 29.8 | cap/configuration changed |
| Taxi uneven | 16.81% | 1.71% | improved 15.10 percentage points |
| All-frame share >1.5× own cap interval | 6.42% | 0.53% | improved; denominator threshold changed with cap |
| Taxi p99 | 49.9 ms | 50.0 ms | essentially flat |
| All-frame p99 | 33.5 ms | 50.0 ms | worsened; do not confuse with taxi p99 |
| All-frame p99.9 | 50.0 ms | 66.7 ms | +16.7 ms |
| Tasks >200 ms, boot included | 21 | 27 | +6 |
| Worst world build slice | 475 ms | 759 ms | +284 ms; loading metric |
| Bench warm navigation → garage | 45.3 s | 67.4 s | +22.1 s |
| Bench warm first flight | 54.5 s | 78.9 s | +24.4 s |
| Bench first garage → world | 9.06 s | 11.27 s | +2.21 s |
| Rollout garage / first flight | 42.248 / 45.667 s | 65.115 / 68.541 s | +22.867 / +22.874 s |
| Rollout compile composite | 1,985 ms | 3,553 ms | +1,568 ms |
| Bench remote strip garage → world | 25.07 s | 18.42 s | improved 6.65 s |

Source: parsed original baseline at 8dde38b61 [B3] and current baseline [B13]. The bench includes the rollout/engine-start shot; rollout `tReveal` is click-relative and can describe another reveal boundary. Never splice the bench's 78.9 s first flight into rollout's 65.115+3.426 s equation. They are different instruments [T].

## 2. Where the frame goes, by owner

This is an evidence map, **not a newly measured additive ms pie chart**. There is no current-default per-owner GPU profile in the supplied evidence, and the owner log has no usable whole-frame GPU samples. Confidence is higher for counts and directly isolated A/B changes than for estimates imported from older runs.

| Owner | Evidence of cost | Mechanism and first useful action |
|---|---|---|
| Terrain / ground / pavement | Older pavement GPU 1.1–1.4 ms [A]. HOME hide far patch: loop 15.2→14.5, calls 1,499→1,335 [C1]. After far merge, same experiment saves only 0.4 ms; toggling that merge OFF adds 0.5 ms and 84 calls [C2]. | Many fine patch draws and large ground shaders. Preserve the landed far merge; measure remaining visible near ground and ground shaded beneath opaque apron. Ground shader simplification needs programme-specific GPU evidence before choosing features to cut. |
| Trees / impostors / far cards | Historical stand 17–21 M main triangles; L2 deliberately bypassed; impostor arrays about 630 MB gamer [A, V]. | Near rung vertex cost and large uncompressed arrays. Start with compression and a lighter L1/viable L2 that preserves silhouette. Runtime code already culls collapsed chunks and partitions rungs: do not count those wins twice. |
| Grass / cover | Historical grass GPU 0.56–2.23 ms, roughly 70% of submitted grass instances faded away [A]. Owner running stand mean fill 12.8 ms, cover 4.6 ms [L]. | Vertex processing for invisible instances; CPU planting during ring rebuilds. Compact active instances/cells, bound generation, preserve shoreline and mow transitions. Mean fill cost in this edited log is not steady-default GPU grass cost. |
| HOME premises, roads, cables, cars | rev27 increased patch blocks 54→197, roads 12→66 [P, C1]. Pre-merge cable/traffic culls save about 0.3 ms each; all roads/poles/cables hidden saves 1.1 ms loop [C1]. | More visible draws and update work. The culls/far merge have landed; residual post-merge removal saves about 0.8 ms [C2], and hides intended content. Prefer batching/LOD over removal. |
| Town / plots / lots | Metlakatla ON at ~4 km: loop 16.5→28.6, render 8.8→15.7, worldUpdate 5.4→8.7 ms; +506 total calls. Plot residency 53→549 MB, roads +33 MB [M]. | Coarse far lots/roads, camera and distance culling, bounded residency, per-cell update. Far house HLOD/TARR/BatchedMesh already exist. At this range the buildings themselves are not the first bottleneck. |
| Water / reflection | Historical live capture 4.2–5.9 ms GPU and 5.3–6.6 ms CPU, 340–430 calls [W]. Default at 54b is AUTO, not old mirror OFF [G, Q]. | AUTO captures every visible-water frame while its weight is active; skips when occlusion feedback says water absent and fades by height. It is not generally “cheap periodic capture.” Execute existing sky/lake/hull plan with independently timed passes. |
| Shadows | FRAMECOST taxi shadow draws 100→155; stand 169.5→260.5 admitted for rev28/parked craft [F, J]. Metla shadow wrapper +0.5 ms [M]. | Parked planes near the stand reach detailed casting rungs. Use low-detail shadow proxies/limited caster reach. Preserve player-plane shadow and contact cues. Census shadow inventory is not GPU timing. |
| Player aircraft / parked aircraft / materials | Hybrid band added about 1.4–1.9 ms in historical tests [H32, H33]. Live aircraft carry many materials [P]. Parked meshes clone aircraft uniform blocks, and declare shadow casting [K]. | Merge static material-compatible exterior/interior parts; preserve articulation and hybrid visibility. Treat parked planes independently from player pose. Decal arrays make aircraft a plausible source of upload multiplication, not a proven owner. |
| Uniforms / draw submission | Taxi `uniform4fv` 626→5,176 (8.27×); uniform bytes 187k→646k (3.45×); main draws 844→1,091 (+29.3%) [J]. | Growth exceeds draw growth. Attribute by programme, uniform name and object path before rewriting. Aircraft decal vec4 arrays and parked clones are concrete candidates [K]; pavement already has a data-texture shared-material path [PV]. A blanket “switch to UBOs” is not an evidence-based first step. |
| Damage | OFF by default at 54b. Train 41b vs immediate master was approximately at par: loop 18.9 vs18.3; cockpit 19.0 vs19.0 [H41b]. Historical impact ~600 ms events and ~14 ms readback-frame penalty [P]. | Coalesce break/scar/debris work; budget it separately from normal flight. `skin_gpu.poll` waits for a signalled fence before `getBufferSubData`, but that CPU/GPU-process transfer can still be costly [D]. Debug `readBack` is a different, explicitly synchronous path. Damage does not explain the whole damage-OFF slide. |
| Physics / worker | Baseline main solver 0.1 ms both dates [B3, B13]; physics default worker. Earlier +3.3% accepted physics change [P]. | Track worker step ms, dilation and dropped time. A low main solver row is not evidence of free physics. Avoid reducing simulation quality until current worker data establish a need. |
| UI / editor / garage | Uploaded log: editor handlers 62–96 s; combined interval 167.4 s [L]. Historical garage busy totals improved [P]. | DOM/HUD idle work is not a demonstrated main sustained culprit. Editor rebuilds are large event costs. Current local edit/road caches substantially improve older paths [H54]; retest the same actions instead of treating the 11 Oct freezes as unchanged today. Garage change sums hide individual long tails. |
| Clouds / post / exposure | Older clouds ~0.97 ms GPU [BW]. Owner custom full clouds, 8× MSAA, strong bloom/rays, live mirror and eye ON. Zero whole-frame GPU samples [L]. Eye reads 16×16 asynchronously every ≥250 ms [E]. | GPU pass arbitration before ranking shaders. Exposure readback may cause transfer stalls; rate is already bounded. Catcher v2 reads only exceptional caught pictures, not every frame. Do not re-fix its removed v1 every-frame readback. |

**Current hardware coverage is insufficient.** GTX 1660 Ti's last reported even-30 flight was train 38/current after driver repair; GTX 660 evidence predates the recent content; phone last failed during build near 2 GB heap [P]. No present-day default certification exists for these machines. The code's default is gamer; the intended lower presets are current/retro for laptop-class discrete GPUs, potato for GTX 660, laptop for phone. If “default preset” means gamer identically on all four machines, the evidence does not support that target. Retain default visual intent, but explicitly certify the selected device preset and automatic preset selection. Rebuilding after changing a build-time budget is necessary [G].

## 3. Evenness: what the owner log proves

Log `flydiy-flightlog-20261011T130354-9jis.json`, recorded 11 Oct 15:03–15:54 Brussels, build 62f0cd5245c9/core 8e2cb30826ba, mosquito, RTX 3080, canvas 2558×1270, custom gamer-derived settings [L]. This canvas has about **43% more pixels** than the gate's 2216×1023, before differing AA/targets. Density 200, full ground/clouds/water, live mirror and eye ON differ from the controlled baseline. Supplied file SHA-256: `11018a879b116808b60b2260e3b499a5fe428fff49eb06cfed175520bd93f9b5`.

It contains 66,067 frame rows but only 5,888 running stand/taxi rows. There is no recorded cruise/approach flight phase. Roughly 2,683 s are paused, including scenery editing. The pooled 374 >100 ms intervals and 167 s worst interval therefore do not describe normal flight. Running rows nevertheless show a real problem:

| Window | Frames / interval sum | p99 / p99.9 | >100 ms | Mean CPU observations |
|---|---|---|---:|---|
| Stand | 5,632 / 237 s | 116.7 / 633.6 ms | 85 | work35.6; fill12.8; world6.8; cover4.6; render8.3 ms |
| Taxi | 256 / 11 s | 616.9 / 766.9 ms | 7 | work34.7; world10.6; fill5.1; render11.9 ms |
| Combined running | 5,888 / 247.7 s | 116.7 / ~684 ms | 92 (1.56%) | includes edited-world recovery; not clean steady flight |

Source: standard `analyze_log.js --worst 8` for phases, plus direct offline running-flag selection after reveal for combined percentiles. Combined percentile uses sorted index floor((n−1)×q); the standard reader uses floor(n×q), explaining small tail differences. No hidden/boot/garage/held rows in combined selection.

The worst running interval is 817.1 ms at page time 2907.5 s. The **previous** frame did 820.3 ms work: world768.1, fill13.6, cover17.9, render17.6 ms. Another 766.9 ms interval follows world728.7 ms. Several large world spikes are spaced 40 stored rows apart, but no causal 40-frame timer was identified in current code; do not label this a GC or LOD beat without a CPU stack [L, V]. Associated events are main-thread long tasks; a generic `window` task does not name a function.

The largest paused shader interval, 36.4 s at page time177.1 s, follows shader36,301.6 ms. Its `shaderslow` event names light-count key fields changing 2→0 and1→0 across tree materials. This directly supports programme re-keying as a freeze mechanism [L]. Editor input/drag/close handlers separately explain minute-long freezes. These are outside-loop costs, not evidence that the scene's usual renderer call takes minutes.

**A budget bank does not bound a frame.** Current premises stream credits3 ms/frame up to12 ms, starts a build while its bank is positive and subtracts its actual cost afterward. One item can overshoot; post-build work can overshoot too [S]. Tree fill has4 ms normal/8 ms urgent; cover4 ms, grass3 ms, town geometry3 ms. Nominal simultaneous normal work is at least17 ms and urgent21 ms before other world/render work [S, V, C]. The boot has a shared40 ms deadline; ordinary flight explicitly has none [BOOT]. This is a credible mechanism to investigate, not proof each historical spike came from those exact builders.

Damage and readbacks have different tests: a crash should not consume one second of 10 fps, and signalled readback should not become a 14 ms recurring transfer tax. Neither is measured by the normal damage-OFF HOME gate. GC events in the recorder are sampled heap drops >8 MB, not V8 pause traces; correlate them, do not assign a cause from that label alone [R].

## 4. Load: attribution and the remaining uncertainty

The extra ~22 s is supported by **both** rollout and bench baselines, so it is more than a first-flight arithmetic error. It is not yet a controlled same-config bisect. Train43's45.1 s result is a quiet full-bench rerun; baseline13 is light mode. Same GPU/viewport help, but preset, cook, cache position, worker cache and build identity need matching before claiming a particular merge caused the entire gap [B, H43].

Later saved HOME census load steps show where the time can sit:

| Saved run | World | Town | Settle | Craft bake | World compile | Garage total |
|---|---:|---:|---:|---:|---:|---:|
| Owner11 Oct, custom mosquito |7.8 s|8.6 s|13.6 s|6.8 s|3.1 s|67.1 s loading screen |
| HOME census13 Oct |23.106 s|4.528 s|17.628 s|6.270 s|6.527 s|77.678 s navigation |
| Far-patch census13 Oct |22.095 s|4.316 s|16.716 s|3.014 s|10.668 s|not used for A/B attribution |

Sources [L, C1, C2]. These runs differ in aircraft/settings/caches and cannot be subtracted as a regression decomposition. World+settle alone is40.7 s in C1. This makes generation/settling at least as serious a candidate as shader wait. The compile metric's +1.568 s explains only a small fraction of the navigation rise, but shader linking starts asynchronously during town and can be paid in later steps: **do not equate the named compile step with all shader cost** [BOOT].

Parked branch bisect52b files corroborate a separate known failure: two saved variants have shed compile11.8 s versus~0.8 s in three others; world stays28.9–29.9 s, settle19.5–22.5 s. The pre-study/HANDOVER identify armed shed lights as the cause and a later fix [PB, P]. This is **not a bisect of the11–13 Oct22 s gap** and must not be presented as its answer.

The load is a dependency chain: decode/generate world; prewarm nearby premises; capture/decode parked planes; build vegetation ring; update until world settles; bake/configure aircraft; upload images; await correct world/shed/depth programme variants; render first light. `worldAtRest` exits after three stable scene counts with selected queues idle, or1,500 updates/45 s. Its idle test covers premises and tree fill; it is not a universal “all background work finished” certificate [BOOT].

Likely contributors, ranked for a later short load-only investigation:

1. More roads/patch/vegetation work and settling after scenery/tree-stream changes. C1 shows large world/settle phases; compare train50, pre/post rev27 and train41b with matched look and cooked assets.
2. Shader key/light differences and cache misses. Confirm source/key hash and time waited across **all** phases, including late link-status reads. Preserve settings; test boot, dusk and world↔shed transitions.
3. Stale parked bake or changed aircraft bake. Compare exact cook hash; do not recook one side only. Existing reports warn of multi-second stale-cook penalties [P].
4. Cache/process/order and peer work. Match warm-up ordinal, house IndexedDB, shake clearing and shader profile; rerun only identified noisy rows.

No fresh bisect was run. The report therefore leaves **+22 s navigation, train38's load reds, and the split of44.1/44.3's +1.2–1.6 ms open**. They receive named owners and acceptance criteria in package2, rather than disappearing into a replacement baseline.

## 5. What caused the slide

The strongest causal statements are narrower than an additive train ledger:

| Change | Supported conclusion | Confidence |
|---|---|---|
| Hybrid range/band, trains28/32/33 | Additional player geometry/shading cost; historical band A/B ~1.4–1.9 ms after dissolve improvement [H32,H33] | high for those runs |
| 30 cap, trains28/38 | Pacing improved; render/loop timings changed with it. Uniform2 ms subtraction across dates is unjustified [B,H38] | high pacing; low work split |
| Train40 clouds repaired | Earlier trains25–38 did not draw expected clouds, so their cheap picture is an incomplete visual reference [P,H40] | historical evidence; affects comparability |
| 44.1/44.3 | +1.2–1.6 ms accepted, not split [H44] | high total; unresolved owner |
| rev27 scenery ship | Immediate master comparison loop16.5→18.3, render11.8→12.9; cockpit16.4→19.0 [H41b]. C1 isolates part to patches/cables/traffic; C2 shows later recovery | high for HOME contribution |
| rev28 and parked placements | +247 main draws and large uploads were admitted [J,F]; no same-pose runtime split of parked/content supplied | high count; unresolved ms |
| Damage41b | Small incremental change versus immediately preceding master with damageOFF, not source of prior full slide [H41b] | high |
| Load rebaseline | +22 s is present in replacement reference, with no documented full attribution | high observation; unresolved cause |

Do not sum the hybrid, cap, scenery and44.3 numbers to force5.8 ms: views, reference trees, clocks and interactions differ. Likewise do not subtract landed culls from a current run a second time.

The governance cause is directly visible in code: train gate compares against a replaceable reference; slack is max(absolute, relative×baseline). At18.9 ms loop it allows1.89 ms, at67.4 s warm load6.74 s. Compile permits2,000 ms. Repeated steps under those limits remain green, then `--update` records the new normal. Current comparison also applies today's rules to old baseline rows, so widening a tolerance retroactively changes their verdict [T].

FRAMECOST has270 literal ALLOW entries at this snapshot, rather than the pre-study's approximate266. Many are old/dead after updates; literal count is not number of unique active exceptions. It catches submitted work, not driver latency, visibility-query answers or real scheduler tails [F]. Its G2830 allowances explicitly model live reflection because fake GL cannot answer occlusion queries. That means its mirror counts are a worst-path count and cannot establish actual capture duty at HOME.

## 6. Ranked opportunities: gain × confidence / effort

Gains are **candidate targets or historical isolated savings**, not promised additive wins. A session here means focused engineering work; machine time is separately scheduled.

| Rank | Opportunity | Gain / success to seek | Confidence | Effort and judgement |
|---:|---|---|---|---|
|1|Fixed reference, absolute tails, pinned scenario metadata|Stops further silent cumulative growth; trustworthy acceptance|high|~1 session; prerequisite for every claimed win |
|2|Shared world deadline; split oversized build/upload/post-build items|Remove600–800 ms world spikes; frame worst≤100 ms on clean route|high mechanism, medium exact function|1–2 sessions initially; best evenness return |
|3|Load step attribution and targeted rollback/optimisation|Identify22 s gap; seek ≥10 s recovery, long-term ≤55 s garage/≤67 s bench first flight|medium attribution, no guaranteed gain|1–2 sessions; cheap short load-only comparisons after instrumentation |
|4|Parked shadow proxies and static batching|≥30% fewer parked shadow draws/tris; seek ≥0.5 ms HOME p95 loop recovery|high count, medium timing|~1 session; no reason to give parked planes player-level casting detail |
|5|Upload attribution, material/array diet|Explain ≥90% of added4,550 `uniform4fv`; then halve excess with no draw/visual growth|high anomaly, medium owner|1–2 sessions; do not promise1–3 ms from call counts alone |
|6|Grass active-instance compaction|Historical~70% invisible work: seek ≥50% fewer grass vertices, ≥20% grass GPU cost reduction|medium-high|~1 session; keep fade positions identical |
|7|Compressed vegetation/house arrays, genuine near rungs|Impostors630→~160 MB estimated; houses84→~21 MB estimated; seek ≥30% tree triangle cut|high residency opportunity, medium device formats/look|2–3 sessions; user before/after tree look; count memory including staging copies |
|8|Metla far plots/roads and cell updates|Town ON increment12.1→≤3 ms loop at4 km; plot resident549→≤150 MB target|high diagnosis, medium attainable timing|2–3+ sessions; includes loader-only cost and a real close visit |
|9|Sky/lake/hull reflection plan|Existing estimates lakes0.2–1.8 ms GPU; sea+hull~0.2–0.4 ms; remove full-world sea capture|medium; prototypes/look pending|several sessions [W]; no additive saving outside active captures |
|10|Damage event coalescing and transfer removal|Crash worst≤100 ms; readback p95≤1 ms or eliminate normal transfer|high reported problem, medium solution|1–2 sessions after normal-flight world fix; damage stays feature-gated |

Aircraft interior merges, animal frustum/pose culling, opaque apron ground suppression and removing duplicate material objects are second-line candidates. Measure their actual share first. A “one pipeline” asset registry is worthwhile longer-term, but it should not delay the small count/residency fixes above [A].

## 7. Stop the slide: reference and budgets

### Two comparisons, one immutable reference

Keep the per-train comparison to catch local errors. Add an immutable release/reference comparison with cumulative budgets. Preserve baseline3 and13 as historical evidence. Do not use baseline3 as today's look-equivalent gate: cap/cloud/content/preset changes make that unfair. Establish a new fixed **train54b, defaultAUTO** reference in a later quiet slot, with hashes of source, built page, packs, cook and device settings. Keep a separate old-look control only for attribution.

Record GPU/CPU, driver/Chrome/ANGLE backend, viewport/render-target size/DPR, refresh, cap, preset/build budget, mirror, clouds, shadows, town/damage, craft and route/seed, workers, cache states/ordinal, warm/cold, duration, lock owner and observed peer load. `--secs`/`--reps` mismatch currently only prints a note and still compares; new reference must refuse this mismatch. Missing GPU/size/config identity must be incomplete rather than trusted [T].

A new exception records owner, source train, scenario, added ms/bytes/counts, user ruling, repayment target and expiry. It does not overwrite historical performance. Savings offset additions only in the same workload/preset; a remote-load win does not pay for worse HOME pacing. Freeze rule versions with the reference. Show both current-best and immutable comparisons; ratchet improvements down without silently forgiving increases.

### Proposed budgets (targets to adopt, not current measured passes)

| Dimension | Initial proposed budget / gate |
|---|---|
|Delivered intervals|After reveal on clean route: median~33.3 ms, uneven≤15%, p99≤50 ms, p99.9≤66.7 ms; zero intervals>100 ms; no sustained stretch≥3 s below30. Headroom warning when >34–35 ms share exceeds2%; use refresh-specific definition. |
|CPU/GPU headroom|Per selected device preset: loop p95≤25 ms, whole-frame GPU p95≤25 ms, loop p99≤30 ms. These are separate overlapping budgets, leaving~8 ms presentation margin. |
|Cumulative growth|Against fixed54b: median loop +≤0.5 ms, p95+≤1 ms; warm navigation/first flight +≤2 s total. A noisy result is inconclusive and gets a targeted paired rerun, not an automatic allowance. |
|Streaming|One shared discretionary world deadline≤4 ms/frame, urgent ceiling6 ms with explicit borrowing. Individual resumable chunks target≤1 ms; no indivisible world/upload operation>5 ms in flight. Deadline must include post-build registration/merge and buffer/texture uploads. |
|Loads|After recovery, matched bench warm garage≤55 s and first flight≤67 s on box; initial package success≥10 s saved or a fully evidenced disposition of the gap. Report cold/profile-cold/asset-cold separately. No boot task>1 s; aim p99 task≤100 ms. |
|Counts|First freeze54b exact-pose main/shadow/uniform bytes per owner. No permanent count growth without ledger. Recovery goals HOME main≤1,000, stand shadow≤180 and uniform4fv≤2,500 if matched census confirms those scopes. Phone target≤300 main draws/0.6 M triangles [BW]; GTX660 taxi≤2.8 M is a historical-model starting point, not certification [P]. |
|Residency|Phone heap≤700 MB/GPU≤500 MB proposed [BW]. GTX660 GPU residency target≤1.4 GB, avoiding its historical paging. Track peak, retained, worker and renderer process totals; `GFX.BUDGETS.heapMB` is a target label, not enforced allocation accounting [G]. |
|Feature paths|TownON/damageON/live water have separate tests and budgets. No default activation on box-only averages. Editor actions have a separate latency suite; do not dilute flight results with paused edits. |

These strict frame targets are already stricter than some historical OFF runs (Metla OFF still had rare >100 ms frames). That is intentional: relative green does not equal achieving the owner's goal. Report measured violations instead of replacing the goal with the current baseline.

### Measurement repairs and shared-box protocol

The recorder's GPU blackout is confirmed: `foreignBegin` spoils its query, and `gpuBegin` refuses a whole-frame query for120 frames after any foreign timer. Clouds' timer defaultsON; post has per-pass timers too. Uploaded session:0 timed frames,242,346 foreign timer calls [R,L]. Fix via **one query owner**: whole-frame samples on selected frames; subsystem timers on different frames; no nested TIME_ELAPSED queries. Merely turning clouds off changes the workload. Report valid sample count/coverage and disjoint state; missing is unknown, never zero. Do not sum independently timed passes into a synthetic full frame.

Add low-allocation world subslots: tree partition, terrain cut, stand cards, cover/grass, town LOD/tick, stream generation, worker-result placement, merge/hit registration, environment/probe work. Join the interval to previous-frame work plus intervening events. Track queue length and before/after work; use V8 profile/trace only for a short named problem window. Whole-frame recorder self-time is already~11 µs in the owner log; prove added instrumentation stays≤200 µs and does not introduce per-frame readback [L].

The script `boxlock.sh` uses the main checkout's lock files regardless of worktree. Its actual GPU `take` path checks GPU/reservation but **does not check existing CPU locks**, despite the old top comment. CPU `take` checks both. Thus CPU→GPU acquisition is asymmetric; the current tool does not guarantee no overlap [LOCK]. Before any future timed run, inspect both locks and agree a coordinator slot, or repair that asymmetry. Do not rely on the misleading comment. Honour the user's current rule that all significant CPU/GPU work takes a lock; old lockless-build comments do not override it.

For future work: `bash D:/Dev/DeGaRoR.github.io/flyDiy/tools/perf/boxlock.sh take cpu|gpu perf-study "specific short task"`, release the exact lock in a finally/cleanup path. Never delete another owner's lock. Ask owner before long runs; reserve ABBA/device flights explicitly. Gate battery defaults to multiple jobs and contains minutes-long tests [GATES]; it is not a light execution. Full strict gate is~25–28 minutes by its documentation, light~15–18+, so neither belongs in this read-only phase [T].

## 8. Six executable work packages

All targets below require equivalent stills/flight behaviour, matched hashes/settings, a quiet booked slot and a retained evidence JSON. If a package fails its timing goal, retain useful instrumentation separately and leave optimisation unshipped or feature-gated.

| Package | Focused implementation and later measurement | Go / no-go |
|---|---|---|
|1 — Reference and attribution (~1 session)|Add fixed reference/ledger, freeze scenario/rules, enforce comparison identity; arbitrate GPU timers; add world owner subslots and count ownership. Later: one scheduled reference capture and short instrumented/uninstrumented pair. | ≥90% valid requested whole-frame GPU samples on cloud-on workload; no nesting errors; recorder≤200 µs/frame; metadata mismatches refuse comparison; synthetic cumulative additions caught. Unknown owners explicitly marked. |
|2 — Load recovery (1–2 sessions)|Load-only matched control train43/50, pre/post rev27,41b,54b; same aircraft/look/cook/cache ordinal. Start with world/settle and all-phase shader waits. Inspect38 loads and44.3 split; use short binary/adaptive comparisons, not rerunning full trains. | Every dominant added second assigned to measured step/cause or documented inconclusive cache/config confound; ≥10 s recovery against matched54b, aiming55/67 s bench thresholds. No moved work causes post-reveal hitches. No new boot task>1 s. |
|3 — HOME draw/uniform/shadow recovery (1–2 sessions)|Census per programme/object/uniform, live attribution of upload delta; parked shadow proxies, static merges/material sharing, remaining far premises improvements. Later: same stand/taxi/cockpit, plus dusk and parked close stills. | Explain≥90% excess uniform calls; halve the excess; HOME main≤1,000/stand shadow≤180 if exact54b census establishes comparable counts; ≥0.5 ms p95 loop gain, no p99 deterioration; contact shadows and aircraft articulation correct. |
|4 — Vegetation and residency (2–3 sessions)|Compact zero-fade grass; compress arrays/maps; lighten L1 or expose appropriate L2. Apply device formats/budgets before allocations. Later: forest stand/taxi/crossing plus user tree before/after look. | Grass vertices−≥50%, grass GPU−≥20%; tree main/shadow vertices−≥30% in selected stand; impostor residency−≥60%; preserve density/silhouette/fades. GTX660 taxi near≤2.8 M then validate30; phone boots under700 MB heap/500 MB GPU. |
|5 — Even frames / crash tails (1–2 sessions initially)|Shared world4 ms deadline/6 ms urgent; split merge/upload/hit registration; defer cell work by movement/dirty state. First isolate old-log world spikes with current stacks. Coalesce damage events/readback as a separately switched follow-on. Later:5 min clean flight plus edited-world recovery, dusk, crashON and exposureON windows. | No frame>100 ms, no task>1 s, uneven≤15%, p99≤50/p99.9≤66.7 ms on clean selected-device routes. World discretionary p99≤6 ms, no unit>5 ms. CrashON worst≤100 ms; transferp95≤1 ms or removed. No unbounded backlog/holes. |
|6 — Town and reflections (two separate deliveries, several sessions)|Town: far lot/road tiers, per-cell updates, bounded loader/residency; compare true townOFF, town variant without premises, ON. Water: implement approved sky/lake/hull plan [W], retainAUTO control. Later: real mk_sea/manual close visit and sea/lake/dock routes. | Town4 km ON increment≤3 ms loop, plot resident≤150 MB; actual close visit still meets package5 frame gate and load no worse. Sea avoids full-world capture; lake captureGPU p95≤1.8 ms/CPU≤3.5 ms, hull≤0.4/1 ms proposed. No reflection stepping or lost near detail; lower-device pass before default activation. |

**Order:** package1, then5's normal-flight slice work; package2 and3 next; package4; package6 after the core measurements are trustworthy. Damage portion of5 is separately accepted. A useful first three-session outcome is a frozen reference, named dominant load steps, one bounded-world fix and measurable HOME savings. Do not expand those sessions into a big-world rewrite.

Device sign-off is required after packages3–5: owner box on defaultAUTO;1660 Ti on the agreed current preset;GTX660 potato;phone laptop. Include clean5-minute taxi/takeoff/cruise/approach with a fixed route, cold boot, warm first flight, worker rate and memory peak. These longer runs require owner scheduling; they are **not requested to run today**. If a device cannot meet the goal, narrow its build budget before generation, then rebuild/retest; resolution-only scaling does not solve CPU draws or boot memory.

## 9. Evidence index and reproduction

All code references are to frozen b0cbaf781 unless another revision is stated. Line numbers identify where to start reading, not immutable identifiers across future trains.

| ID | Source and scope |
|---|---|
|P|`D:/Dev/flydiy-notes/PERF-PRESTUDY-2026-10.md`; secondary historical measurements/memory summaries. Where no raw evidence was supplied, confidence remains historical, not newly verified. |
|B3|`git show 8dde38b61:flyDiy/tools/perf/train_gate_baseline_light.json`; measured5a2c2e7e, t26l,2026-10-03T20:58Z. |
|B13|`flyDiy/tools/perf/train_gate_baseline_light.json`; measured ee466b792,t41bq,2026-10-12T23:28Z; introduced39570350b. |
|L|`D:/Dev/flydiy-notes/inbox/logs/flydiy-flightlog-20261011T130354-9jis.json` (9,969,011 bytes). Read with `node flyDiy/tools/analyze_log.js <absolute-log-path> --worst 8`; supplemental running selection described in§3. |
|M|`git show 891e453214c2b612f0435ae3d18161d1fc580a53:flyDiy/reports/evidence/PERF-LEDGER/metla/metla_onoff.md`; parked `origin/claude/perf-ledger-g3200` at study time. 14 Oct 13:30–14:08 report, 54b/gamer/3080, actual order A1 B2 A3 A4 B5. Only A1 is true town=0; A3/A4 are town variant minus premises. Load/memory averages pool unlike A definitions; circuit frame three-way comparison is more informative. No near window. |
|PB|Same parked branch, `flyDiy/reports/evidence/PERF-LEDGER/bisect52b/{32d5c364b,52b77a6d0,5d8df1471,b97bf8bee,bbaee1da5}.json`; offline boot-step inspection, not new runs. |
|C1,C2|`flyDiy/tools/perf/home_census_1013.json`, `patchfar_census_1013.json`; parsed `.eval.rows` and `.bootLog`. Sequential hide tests change scene and clocks; do not treat their sums as guaranteed savings. |
|A|`D:/Dev/flydiy-notes/ASSET-PIPELINE-PLAN-2026-10.md`,§1.1–1.4,§6; historical GPU timings, pack inventory and opportunities. Snapshot39570350b, not all54b assets. |
|BW|`D:/Dev/flydiy-notes/BIG-WORLD-STUDY-2026-10.md`,§1–3; world formats/phone budget/streaming context. Do not extrapolate Metla linearly to thousands of homes. |
|W|`D:/Dev/flydiy-notes/WATER-REDESIGN-PLAN-2026-10.md` rev2 and `WATER-REFLECTION-RESEARCH-2026-10.md`; measured capture costs vs explicitly estimated redesign costs. |
|H32,H33,H38,H40,H43,H44,H41b,H54|`flyDiy/HANDOVER.md`; search TRAIN32/33, TRAIN38(~82497), TRAIN40(~86882), TRAIN43(~91273),44.1/44.3(~91746), SCENERY-SHIP/TRAIN41b(~92635), TRAIN54b(~93303). Large append/merge log: use headings and phrases as well as lines. |
|J|Commit edab4f144;rev28 FRAMECOST allowance measured master750d85b86. Earlier671a318ac records five parked aircraft37–71 m from moved stand; no patch-only A/B. |
|T|`flyDiy/tools/perf/train_gate.js`: rules~106–131, compare~170–209, baseline update~222; `tools/rollout_ratchet.js`: metrics~41–90, rules~96–125, old≥50 fps target~131; `tools/rollout_perf.js`: world wrapper272, phase medians734–742. |
|F|`flyDiy/tools/_framecost_check.js`:ALLOW78–465,owner inventories~810–840,compare1110–1130. `tools/_fake_gl.js` reflects declared GLSL and approximates GL; it has no GPU execution/driver optimisation. |
|R|`flyDiy/src/viewer/flight_recorder.js`:heap drop~245,timers255–290,foreign interception345–349; `tools/analyze_log.js`:interval/phase semantics and old≥50 fps target. |
|S|`src/viewer/render_premises.js`:sliceSpent1865,tick2654,stream3570–3636,worker placements3877–3898. |
|V|`src/viewer/render_world.js`:L2 policy366–371,rung partition4298–4350/5021–5055,fill budgets5158/5610/5820,town geometry7285,worldUpdate7310 onward. |
|C|`src/viewer/cover_ring.js`:grass/cover budget defaults221/229,update deadline1125. |
|BOOT|`src/viewer/app.js`:early linking10752–10805,worldAtRest10902–10939,load dependency steps10995–11135. |
|G,Q|`src/viewer/gfx_settings.js`:build budgets321–333,defaultgamer335,preset labels341–347,pv9/AUTO350. `src/viewer/water.js`:mirrorRender~967–1114, live/auto duty~975–1000. |
|K,PV|`src/viewer/parked.js`:cloneBlock189,capture clones376,castShadow743/893/1757; `src/viewer/aeroskin.js`:decal arrays2562–2566; `src/viewer/pavement.js`:shared data-texture path1223–1265/1495. |
|D,E|`src/viewer/skin_gpu.js`:fenced transfer305–324,debug readBack355–365; `src/viewer/post_fx.js`:eye read434–455,catcher v2 475–624,per-pass timers62–74. |
|LOCK,GATES|`flyDiy/tools/perf/boxlock.sh`,take branch~38–66; `flyDiy/tools/run_gates.js`,parallel/default and FRAMECOST runtime comments. |

Reproduction of the offline study needs only the frozen git object, the uploaded log and the listed notes. No external web claims or new performance measurements are used. The study answers what the existing evidence can support; the six packages make the remaining causal questions measurable without pretending they have already been profiled.
