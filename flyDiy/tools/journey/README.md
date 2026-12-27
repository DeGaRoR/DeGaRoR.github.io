# The release journey

One page plays a player's whole session with a crash in it, and says PASS or FAIL at each station. Brutus-4's journey
(27 Dec), kept as the standard one for every release: run it on the release tree before the publish, and on master
beside it when a station fails, so an old fault is told from a new one.

## Run it

The tree must be built (`node flyDiy/tools/build.js`); the journey reads `index.html` as served.

```
export FLYDIY_REMOTE_CHROME=1060 FLYDIY_REMOTE_WAIT=3600
bash D:/Dev/flydiy-notes/cpu_token.sh run <LANE> --remote=1060 -- node flyDiy/tools/journey/journey.js --tag rel --out <dir> --cap 2400
```

- `--out` (required): where `summary.txt`, `journey.json` and the pictures (`<tag>_<station>_*.png`) go. Keep it outside
  the repo.
- `--tag`: the pictures' prefix. `--cap`: the page's time cap in seconds (2400 on the 1060). `--plane <n>`: the plane-list
  row put on the stand at S11 (default 1, the Piper Cub).
- About 12 minutes on the 1060. Without `FLYDIY_REMOTE_CHROME` it runs on this machine's GPU (then a GPU turn is needed).
- It opens with `?pace=1`: a scripted browser's physics clock is void without it.

## The stations

The Cessna 172 (`builds/cessna172r_2026-11-08.json`, T-RUEX) at the Plateau (w15):

| Station | What happens | What must hold |
|---|---|---|
| S1 stand | spawned at the strip | on w15; parts census taken; seat camera 0.6-0.8; the parking-brake message shows |
| S2 roll | Skip line-up, a short hand roll at half throttle | it moves |
| S3 take-off | the player's AP (`FLYDIY_AP`) alone, up to 4 min | above 25 m (an old fault on the Plateau: the AP runs off the uphill end, 27 Dec) |
| S4 crash 1 | if no crash yet: a dive placed 30 m over the ground ahead, 32 m/s | a crash verdict; the cowl thrown |
| S5 crash camera | a real mouse drag (CDP) of 240 px | the drag turns the eye, then it stops (N/A where the tree has no crash camera) |
| S6 Fly on | the button after a crash | a fresh flight; every part as at the stand, cowl uncut; seat and eye as at the stand |
| S7 crash 2 | the dive placed over the open strip alone (no take-off: S3 tests the AP's) | crash; physics speed 10 s on >= 0.9 (the wreck alone, no trees; right after the crash is reported beside) |
| S7b Fly on | again, after crash 2 | as S6 (where b12 showed: skin records keeping the hole) |
| S8 shed | `#bHangar2`, the roll-in trip | the shed comes; parts if the shed model is already drawn |
| S9 roll-out | Go again | on w15; parts as at the stand; seat; physics >= 0.9; brake message |
| S10 crash 3 | the placed dive alone over the strip | a crash verdict |
| S11 another plane | back to the shed, list row `--plane` onto the stand through `GARAGE_SPEC.openListed` (a list tile's door) | the shed comes; the stand's spec changes |
| S12 new plane out | Go | on w15; every part of the new plane drawn, nothing cut or gone; seat; physics; brake message; not T-RUEX |

Every station also fails on any page error since the previous one.

## Reading it

- `summary.txt`: one line a station, PASS / FAIL / N/A, with the reasons. `journey.json`: every reading (the AP trace at S3,
  the census, the seat, the physics samples).
- A FAIL on the release tree: run the same journey on master. The same FAIL there = an old fault (name it); only on the
  release tree = a red.
- Physics speed: the median of 5 samples of the physics worker's dilation. One run on a slow machine is noise: alternate
  the two trees before a verdict.
- The census (`parts`): propellers, spinners and wheels as `[count, drawn]`; the cowl's triangles (`tris`, `cut`) and
  `recPoison` (skin records whose index keeps the hole: the b12 fault).

## Traps

- No damage-pass counter: under the physics worker the page's own sim is never stepped, so `sim.damage()` read in the page
  is void.
- S8 can read the flown wreck before the shed model is drawn (0 parts drawn with the plane whole in the picture); then
  the verdict on the parts is S9's.
- A synthetic `PointerEvent` has no live pointer (setPointerCapture throws): the crash camera's drag is a real CDP mouse.
- Stopping a remote run by hand: free its lock and close its tab, or the remote PC stays locked for 30 minutes.
