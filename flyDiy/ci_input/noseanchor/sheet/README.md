# NOSE-ANCHOR sheet (for * Planes' one box turn, 27 Dec) - not for merging

Ten cards: the Cherokee, the Cessna STOL, the 172 (the user's T-RUEX of 26 Dec), Twin Otter v2 and the Pipistrel Starter
(test copy), each in both choices of the row
"nose leg anchor" (Third wheel > station):

- `*_fuselage.json`: the card as filed (no s2Anchor: on the fuselage, b01's frame).
- `*_cowl.json`: the same card with `spec.cage.s2Anchor = 1` (on the cowl, COWL-FRAME's gear of 23-26 Dec); only the
  name has " (nose leg on the cowl)" added.

The cowl's choice exists only on a tree with claude/planes-noseanchor-1, which carries noseleg-1. On a tree without it,
the `_cowl` cards draw as the `_fuselage` ones.
