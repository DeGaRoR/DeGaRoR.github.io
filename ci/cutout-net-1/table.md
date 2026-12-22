# HEAT-NET impact table (2026-12-22T23:54)

Each cell: hot-climb margin + limit / taxi margin / cooling cdA m2. Fins' drop per engine (H1c law, at the hot climb's need).

| row | plane | kind | OFF (today) | T1 net, today's openings | T2 net, ring+band | ring m2 | band m2 | units ring/band | flag | T2 openings |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Piper Cub | measured | 2.085 inlet / 4.144 / 0.011 | 0.043 outlet / 0.164 / 0.010 | 1.088 engine / 2.941 / 0.029 | 0.101 | 0.000 | 0.101/0.000 | PASS->FAIL | cutout- face+ scoop+ ring- [list: cutout 0.009 x2] |

PASS->FAIL: 1, FAIL->PASS: 0, of 1 rows.

## Failing on the network (T2), with the cure and the uncertain terms

cure = the smallest extra outlet (one opening) that gives 1.0, and the same area as a lowered-bottom gap; "none" = 0.25 m2 does not (the fins or the inlet bind). Then the margin with the fins' drop x0.8 / ram recovery 0.95 / discharge 0.75.

| row | plane | engine | T2 margin | limit | today | cure m2 | as a gap cm | where | fins x0.8 | ram 0.95 | Cd 0.75 |
|---|---|---|---|---|---|---|---|---|---|---|---|
