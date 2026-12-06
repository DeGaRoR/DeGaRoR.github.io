# METLA-ONOFF - Metlakatla OFF (A, ?town=0) vs ON (B, ?town=1), ABBA

The box's default preset (GFX.get() kept per run). garage = navigation -> garage (s, warm profile), boot worst = the worst main-thread task before it, roll-out = Roll out -> flight (s); loop = the frame's JS work, render = renderer.render() CPU (ms), draws a frame (shadows in); memory = Chrome's whole process tree (peak private / working set, MB) and the JS heap at the end; closest = the nearest the aeroplane came to the Metlakatla seaplane base (m); NEAR = every frame within 1500 m of it (s spent, loop, render, draws, frame p99 / worst, the worst task).

## FRAME EVENNESS - OFF vs ON (the floats leg; NEAR = within 1500 m of the Metlakatla seaplane base, APPROACH = 1500 m - 6 km, ALL = every frame after the reveal)

A frame over 34 ms is a missed 30-fps frame; "longest below 30" = the longest unbroken stretch of such frames (s).

| run | window | frames | > 34 ms % | > 50 ms % | > 100 ms % | p95 | p99 | worst | longest below 30 (s) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| metla_1_A (OFF) | near | 0 | - | - | - | - | - | - | - |
| metla_1_A (OFF) | approach | 3564 | 1.8 | 1.4 | 0.08 | 33.4 | 66.6 | 100 | 0.15 |
| metla_1_A (OFF) | all | 9903 | 1.4 | 1.1 | 0.05 | 33.4 | 50.1 | 167 | 0.17 |
| metla_2_B (ON) | near | 0 | - | - | - | - | - | - | - |
| metla_2_B (ON) | approach | 3516 | 4.0 | 2.2 | 0.17 | 33.5 | 66.7 | 234 | 0.30 |
| metla_2_B (ON) | all | 9645 | 3.5 | 2.3 | 0.44 | 33.5 | 66.8 | 267 | 0.42 |
| metla_5_B (ON) | near | 0 | - | - | - | - | - | - | - |
| metla_5_B (ON) | approach | 3509 | 4.3 | 2.2 | 0.14 | 33.5 | 66.7 | 234 | 0.23 |
| metla_5_B (ON) | all | 9635 | 3.7 | 2.2 | 0.42 | 33.5 | 66.8 | 300 | 0.32 |
| metla_6_A (OFF) | near | 0 | - | - | - | - | - | - | - |
| metla_6_A (OFF) | approach | 3566 | 1.9 | 1.2 | 0.03 | 33.4 | 50.2 | 100 | 0.15 |
| metla_6_A (OFF) | all | 9914 | 1.4 | 0.9 | 0.04 | 33.4 | 50.0 | 133 | 0.15 |
| **mean OFF** | approach | 3565 | 1.9 | 1.3 | 0.06 | 33.4 | 58.4 | 100 | 0.15 |
| **mean OFF** | all | 9909 | 1.4 | 1.0 | 0.05 | 33.4 | 50.0 | 167 | 0.17 |
| **mean ON** | approach | 3513 | 4.2 | 2.2 | 0.16 | 33.5 | 66.7 | 234 | 0.30 |
| **mean ON** | all | 9640 | 3.6 | 2.3 | 0.43 | 33.5 | 66.8 | 300 | 0.42 |

### The landings (pilot phases and water phases, s after the reveal) - for the Pilot

- metla_1_A (to CIRCUIT): pilot ROLL@0.0 LIFTOFF@17.4 CLIMB@26.6 CROSSWIND@44.9 DOWNWIND@85.5 BASE@123.3 FINAL@150.8 FLARE@248.8 ROLLOUT@251.3 STOPPED@267.9 | water to-displace@0.0 to-step@2.3 to-displace@3.1 to-step@3.2 climb@18.8 circuit@44.9 flare@248.8 ldg-step@250.8 ldg-displace@259.3 ldg-afloat@260.8 ldg-displace@261.9 ldg-step@264.1 ldg-displace@264.4 ldg-step@264.9 ldg-displace@264.9 ldg-step@266.1 ldg-displace@266.5 ldg-afloat@267.4 ldg-displace@297.5 ldg-step@297.6 ldg-afloat@298.2 ldg-displace@299.9 ldg-step@300.3 ldg-displace@300.7 ...
- metla_2_B (to CIRCUIT): pilot ROLL@0.0 LIFTOFF@17.3 CLIMB@26.5 CROSSWIND@44.9 DOWNWIND@85.4 BASE@123.2 FINAL@150.7 FLARE@248.7 ROLLOUT@251.2 STOPPED@265.9 | water to-displace@0.0 to-step@2.2 to-displace@3.1 to-step@3.1 climb@18.8 circuit@44.9 flare@248.7 ldg-step@250.7 circuit@257.7 ldg-step@257.9 ldg-displace@259.3 ldg-afloat@260.9 ldg-displace@262.2 ldg-step@263.1 ldg-displace@263.4 ldg-afloat@264.2 ldg-displace@298.6 ldg-step@298.8 ldg-afloat@299.6 ldg-displace@301.2 ldg-step@301.6 ldg-displace@302.1 ldg-step@302.2 ldg-afloat@302.5 ...
- metla_5_B (to CIRCUIT): pilot ROLL@0.0 LIFTOFF@17.9 CLIMB@27.2 CROSSWIND@45.4 DOWNWIND@86.0 BASE@123.7 FINAL@151.2 FLARE@249.3 ROLLOUT@251.8 STOPPED@279.2 | water to-displace@0.0 to-step@2.7 climb@19.3 circuit@45.4 flare@249.3 ldg-step@251.3 circuit@258.2 ldg-step@258.6 ldg-displace@260.4 ldg-step@263.3 ldg-displace@263.7 ldg-step@264.0 ldg-displace@264.3 ldg-step@265.1 ldg-displace@265.3 ldg-step@265.8 ldg-displace@266.0 ldg-step@267.6 ldg-displace@268.1 ldg-step@268.4 ldg-displace@268.8 ldg-step@270.2 ldg-displace@270.8 ldg-step@271.0 ...
- metla_6_A (to CIRCUIT): pilot ROLL@0.0 LIFTOFF@17.5 CLIMB@26.7 CROSSWIND@45.0 DOWNWIND@85.6 BASE@123.2 FINAL@150.7 FLARE@248.8 ROLLOUT@251.2 | water to-displace@0.0 to-step@2.3 to-displace@3.2 to-step@3.2 climb@18.9 circuit@45.0 flare@248.8 ldg-step@250.8 circuit@257.4 ldg-step@258.5 circuit@259.8 ldg-step@259.9 circuit@259.9 ldg-step@260.0 ldg-displace@261.3 ldg-step@262.8 ldg-displace@263.0 ldg-step@263.6 ldg-displace@263.8 ldg-step@266.8 ldg-displace@267.2 ldg-step@270.2 ldg-displace@270.9 ldg-step@273.3 ...

(The frame rows carry no attitude: a flip is read from the phases - a FLARE / ROLLOUT that goes back to circuit is a skip; STOPPED with the water phase flickering is the float at rest.)

## THE FLOATS LEG - the Cessna on floats from the SEA lane, 330 s (the route each run flew: see the landings; distances to the Metlakatla seaplane base)

| run | garage | bootWorst | rollout | nearS | nearLoop | nearRender | nearDraws | nearP99 | nearWorstDt | afterWorst | privMB | wsMB | heapMB | houses | closest | town |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| metla_1_A | 62.3 | 894 | 3.1 | 0.0 | - | - | - | - | - | 614 | 13265 | 9677 | 3241 | 79.0 | 3922 | false |
| metla_2_B | 73.2 | 2025 | 3.2 | 0.0 | - | - | - | - | - | 543 | 14495 | 10824 | 3457 | 155 | 3922 | true |
| metla_5_B | 72.6 | 2072 | 3.2 | 0.0 | - | - | - | - | - | 729 | 14363 | 10660 | 3577 | 155 | 3921 | true |
| metla_6_A | 65.4 | 1416 | 3.1 | 0.0 | - | - | - | - | - | 632 | 13442 | 10043 | 3262 | 79.0 | 3921 | false |
| **A off** | 63.9 | 1155 | 3.1 | 0.0 | - | - | - | - | - | 623 | 13354 | 9860 | 3252 | 79.0 | 3922 | |
| **B on** | 72.9 | 2049 | 3.2 | 0.0 | - | - | - | - | - | 636 | 14429 | 10742 | 3517 | 155 | 3921 | |
| **B - A** | +9.0 | +894 | +0.1 | 0.0 | - | - | - | - | - | +13.0 | +1076 | +882 | +266 | +76.0 | -0.0 | |

## THE BREAKDOWN - where Metlakatla ON goes (the floats runs: the frame over the town, the load, what the scene holds at the end)

### The frame over the town (NEAR window medians, ms / counts)

| | loop | render | of it: shadow pass | worldUpdate | premises stream | draws | triangles |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A off | - | - | - | - | - | - | - |
| B on | - | - | - | - | - | - | - |
| B - A | - | - | - | - | - | - | - |

### The load (the garage boot's steps, ms; the ten largest moves)

| step | A off | B on | B - A |
| --- | --- | --- | --- |
| world | 24286 | 28939 | +4653 |
| settle | 15551 | 16629 | +1079 |
| worldCompile | 154 | 1045 | +891 |
| firstFrame | 358 | 1075 | +717 |
| frames | 2337 | 2767 | +430 |
| town | 3959 | 4337 | +378 |
| compile | 2035 | 1725 | -310 |
| recheck | 1669 | 1395 | -274 |
| ring | 899 | 710 | -190 |
| bake | 866 | 1032 | +166 |

### What the scene holds at the end (over the town), by class - the visible meshes (draws), their triangles, in the camera's view, as shadow casters, geometry / texture MB; mk = Metlakatla's own

| class | draws off -> on (Δ) | tris off -> on (Δ) | in view (on) | shadow casters (on: draws / tris) | geometry MB (Δ) | textures MB (on) | mk tris (on) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| premises:roads | 72 -> 80 (+8) | 3.67 M -> 4.35 M (+679 k) | 4.01 M | 23 / 6324 | 174 (+27.2) | 0.0 | 0 |
| premises:townkit | 0 -> 2 (+2) | 0 -> 644 k (+644 k) | 0 | 0 / 0 | 41.2 (+41.2) | 0.0 | 0 |
| premises:patch | 97 -> 106 (+9) | 835 k -> 1.27 M (+438 k) | 164 k | 0 / 0 | 0.0 (0.0) | 0.0 | 0 |
| premises:houses | 42 -> 279 (+237) | 1240 -> 214 k (+212 k) | 0 | 54 / 1590 | 20.8 (+20.7) | 270 | 0 |
| scene:Mesh | 353 -> 394 (+42) | 7.11 M -> 7.10 M (-6811) | 4.05 M | 281 / 1.31 M | 92.2 (+5.0) | 48.5 | 0 |
| scene:propInstances | 13 -> 13 (0) | 1.99 M -> 1.99 M (+3744) | 1.99 M | 13 / 1.99 M | 1.0 (0.0) | 18.9 | 0 |
| premises:animals | 15 -> 16 (+1) | 2430 -> 5502 (+3072) | 5502 | 16 / 3966 | 0.1 (+0.1) | 0.0 | 0 |
| poles:r25:cable17 | 1 -> 0 (-1) | 1952 -> 0 (-1952) | 0 | 0 / 0 | 0.0 (-0.1) | 0.0 | 0 |
| rail:r3:2 | 1 -> 1 (0) | 3928 -> 2042 (-1886) | 0 | 1 / 2042 | 0.2 (-0.2) | 0.0 | 0 |
| scene:standCards | 120 -> 120 (0) | 432 k -> 431 k (-564) | 431 k | 0 / 0 | 0.0 (0.0) | 0.0 | 0 |
| premises:life | 2 -> 2 (0) | 7076 -> 7636 (+560) | 7636 | 1 / 6516 | 0.7 (0.0) | 0.0 | 0 |
| rail:r3:0 | 1 -> 1 (0) | 9706 -> 9924 (+218) | 0 | 1 / 9924 | 1.1 (+0.1) | 0.0 | 0 |
| props | 73 -> 79 (+6) | 17 k -> 17 k (+212) | 2227 | 36 / 7666 | 0.8 (0.0) | 38.8 | 0 |
| houses:boxes | 20 -> 25 (+5) | 480 -> 590 (+110) | 60 | 0 / 0 | 0.1 (+0.1) | 0.0 | 0 |
| poles:r4 | 2 -> 3 (+1) | 108 -> 198 (+90) | 0 | 2 / 187 | 0.0 (0.0) | 0.0 | 0 |
| poles:r25 | 13 -> 12 (-1) | 1170 -> 1080 (-90) | 0 | 6 / 1020 | 0.1 (0.0) | 0.0 | 0 |
| scene:PerspectiveCamera | 1 -> 1 (0) | 1216 -> 1216 (0) | 1216 | 0 / 0 | 0.0 (0.0) | 0.0 | 0 |
| scene:cloudComposite | 1 -> 1 (0) | 2 -> 2 (0) | 2 | 0 / 0 | 0.0 (0.0) | 0.0 | 0 |
| **all** | 1193 -> 1502 (+309) | 15.86 M -> 17.83 M (+1.97 M) | 11.28 M | 598 / 4.61 M | 504 (+94.1) | 543 | 0 |

### THE LOTS HELD (A0: built and kept, drawn or not - every mesh under the lots group at the end of each run)

| run | meshes | of them hidden | triangles | geometry MB | mk_ yards | Metlakatla entries bared |
| --- | --- | --- | --- | --- | --- | --- |
| metla_1_A | 324 | 266 | 1.93 M | 110 | 0 | 0 |
| metla_2_B | 324 | 266 | 1.93 M | 110 | 0 | 80 |
| metla_5_B | 324 | 266 | 1.93 M | 110 | 0 | 80 |
| metla_6_A | 324 | 266 | 1.93 M | 110 | 0 | 0 |

### The three biggest levers

(written from these numbers after the run - see below)

**ON costs - ms loop / - ms render a frame over the town (draws -, frame p99 - -> - ms, worst frame - -> - ms); +9.0 s to the garage, +0.1 s roll-out; +1076 MB peak private (+266 MB JS heap).**
