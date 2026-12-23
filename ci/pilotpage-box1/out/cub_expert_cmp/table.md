### TOUR-REAL: page vs node, leg by leg (the same measures from both tracks)

| leg | done page / node | faults page / node | sim time page / node | ground turn, max off centreline page / node | roll from the end page / node | lift-off run page / node | touchdown past thr, off centre page / node | roll-out page / node | deviation p50 / p95 / max (both ways) | stretches > 20 m |
|---|---|---|---|---|---|---|---|---|---|---|
| HOME > w3 | yes / yes | none / none | 569.1 s / 694.8 s | 120.8 deg, 200.6 m / 253 deg, 202.3 m | 108.9 / 202.3 | 121.4 / 104.8 | 78.5 m, 0 m / 80 m, 0 m | 355.5 / 357.4 | 5.5 / 560.5 / 753.2 (491.7) | 3 |

### every stretch where the page flew more than 20 m from node's track

| leg | stretch (leg s) | max | page phases | where | node at that point |
|---|---|---|---|---|---|
| HOME > w3 | 14-76.1 | 155.6 m | TAXI | on HOME (agl 1.1 m) | CLIMB at 351.5 s, agl 154 m |
| HOME > w3 | 110.4-194.1 | 199.2 m | TAXI STOP HOLD ROLL LIFTOFF | on HOME (agl 1.1 m) | ENROUTE at 370.8 s, agl 211.5 m |
| HOME > w3 | 273.8-346.4 | 753.2 m | CLIMB ENROUTE | 900.2 m from HOME (agl 299.5 m) | ENROUTE at 470.5 s, agl 284.4 m |

### the pilots' own verdicts

- **HOME > w3** page pilot: pivot: a turn of 104 deg that the wheels (11.3 m) cannot steer on the route - turning on the spot; vx-climb: ground ahead above the aeroplane — climbing at Vx 21.4 m/s until clear; slope: rolling up a 3.1 % grade - power on to the top, 270 m; slope-top: at the top of the strip · rate {"mean":1.75,"min":0.99,"simOverWall":1.73}
  node pilot: pivot: lined up the wrong way on a strip narrower than the turn — turning on the spot; slope: rolling up a 3.1 % grade - power on to the top, 275 m; slope-top: at the top of the strip

### the ground and the obstacles

- terrain: the page's ground under the aeroplane vs node's terrainH at the same point over 2280 samples: max 0 m, 0 samples over 1 m (worst {"x":-559.4,"z":-2464.3,"page":16.2,"node":16.2,"phase":"FLARE","leg":1,"where":"on w3"})
- obstacles: node's world 950, the page's registry at the stops 607, the page's that node lacks 417 ({"traffic":173,"prop":21,"house":29,"outbuilding":11,"car":146,"boat":3,"item":7,"mast":27}), 2 of them within 60 m of either track
- world: page {"weather":null,"woodSolid":false} · node {"weather":null,"day":{"cloudCover":0.25,"cloudSeed":1,"cloudType":"cu","date":"2026-06-22","dewC":8,"diurnalC":8,"groundAlbedo":0.15,"inversion":{"dT":3,"thick":200},"lapse":"mixed","mixH":1900,"oatC":22,"ozone":300,"qnhPa":101800,"rate":1,"turbidity":2.8,"utc":4493.158433331104,"wind":{"kts":1,"dirDeg":131,"gust":0,"refH":10}},"woodSolid":true,"obstacles":950,"trunks":43}
