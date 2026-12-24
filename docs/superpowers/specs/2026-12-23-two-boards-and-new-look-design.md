# Two boards and a new look: design

Status: the owner asked for options 1 and 2 on 2026-12-23, after seeing mock-up pictures. Claude reads that as: build both, so they can be compared. Lines marked **(call)** are Claude's choices.

## Why

After more matches the owner said: the board feels cramped, the outer castles are close and easy to take, shots should fly high before landing like the original, and the walls look very short.

What Claude measured:
- The old camera looked almost straight down (67 degrees), which hides height. Shots rose about a tenth of the distance they travelled. In the owner's video it is about a third.
- An outer castle takes 8 wall squares wherever it stands, because walls that touch at a corner count as closed. With the stricter rule it takes 12. Distance does not change this.
- The video's board is about 37 x 26 squares and its castles are 6 to 8 squares apart. Ours was 38 x 22 with castles about 8 apart.

## What gets built

**The new look, on both boards (option 2)**
- A lower camera, walls about 50% taller with battlements, slightly taller castles.
- Shots fly in a high arc. The time in the air does not change.
- A ball grows as it rises, leaves a faint smoke trail, and has a shadow straight below it.
- A wall between the camera and the piece or cannon you are holding turns see-through.

**Two boards, chosen on the join screen and again after a match (call)**

| | Big (option 1, shown first) | Small (option 2) |
|---|---|---|
| Size | 44 x 28 | 38 x 22, as before |
| Outer castles from home | about 12 squares | about 8 squares |
| Walls touching at a corner | open, as in the original | closed, as before |

Press X on a controller, or B on the keyboard, to change board. **(call)**

Timers, reload, cannons earned and everything else stay the same.

## Flat view (added 2026-12-24)

The owner compared the game with a picture of the original, said it looks different and further away, then chose "flat board like the original" from a mock-up. The camera now has no perspective: every square is the same size, near or far, and the board fills the screen. The tilt stays 53 degrees. This replaces the perspective camera on both boards.

## Smooth land and a winding river (added 2026-12-24)

The owner asked whether the board must look so blocky, then chose "smooth, winding river" from two mock-ups.

- **Both boards:** the ground is one painted picture (`game/src/land.ts`): soft hills, grass, curved banks and a faint line around each square for lining up pieces. The hills are shading, not real slopes. Scorch marks fade into the grass and get darker with each hit.
- **Big board only:** the river winds. It is 4 squares wide in every row and moves at most 1 square sideways from one row to the next. The board is the same when turned halfway round, not mirrored, so both sides have equal land. The other castles of the two sides are therefore not opposite each other: Red's top castle is near the river and Blue's is near the outer edge.
- The aim, the cannon marker and the wall pieces follow the bank and cannot cross it.
- The small board keeps its straight river, so a match there still shows whether the river is what feels different.

## Not in this change

New features, power-ups, more castles, other maps.

## Approaches considered

1. New look, bigger board and stricter corners. Claude's pick. Patching your own wall also gets harder, which may upset the balance.
2. New look only. Least risk, but the board stays cramped and castles stay easy.
3. Bigger board only. Dropped: walls would look even smaller.

One file with a choice was picked over two files, so there is only one thing to download and both boards can be played in one sitting. **(call)**

## Done when

- Rules tests pass on both boards, including whole random matches.
- Browser tests pass, including switching boards.
- Screenshots of placing, battle and rebuild on both boards have been looked at.
- The owner has played both. Only that can say whether patching is now too hard.
