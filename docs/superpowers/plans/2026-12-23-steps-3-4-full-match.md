# Steps 3 and 4, Rebuild and Full Match: Implementation Plan

**Goal:** A full match from the first cannon to a winner, then a rematch. The owner asked for both steps together on 2026-12-23.

**Architecture:** `src/game/pieces.ts` holds the 12 shapes and deals them. `src/game/rebuild.ts` moves, turns and places them. `match.ts` decides the round and the winner. The view and the bar at the top read all of it from the match.

**Spec:** `docs/first-version-design.md`, steps 3 and 4 of its build table. The constraints of steps 1 and 2 still apply.

## Decisions the design leaves open

- A 1.5 second "Rebuild your walls" comes before the 25 seconds, so a last battle press does not drop a piece.
- Shapes keep the old 2D version's odds: single squares are rarest, 4-square shapes most common.
- Each round deals a new list of pieces; both sides start it from the top.
- The check lasts 3 seconds, so everyone sees which flags are up. Then the next round starts by itself, or the winner is shown.
- Land for the tie-break counts every walled-in square that is not wall.
- The cannon marker starts each round on a free spot.
- The stand-in wall repair from step 2 is removed.

## Review focus

1. A piece turned at the edge of the board or the river moves inside instead of sticking out.
2. A piece that fits nowhere is swapped, and a side with no room at all does not freeze the game.
3. Fire blocks single squares of a piece, and the piece shows red.
4. Both sides run out of castles in the same rebuild: a draw, not a win for one of them.
5. A press at the moment the match ends does not skip the winner screen.

## Tasks

- [x] Pieces and rebuild rules, tests in `tests/unit/rebuild.test.ts`.
- [x] Round check, winner and tie-breaks, tests in `tests/unit/ending.test.ts`, with whole random matches.
- [x] Turning with the shoulder buttons, Q and E, comma and period.
- [x] The held piece, the next piece, warnings, left-out cannons in grey, sounds, winner screen, rematch.
- [x] Browser tests for a rebuild and for a win and rematch. Look at screenshots.
- [x] Release, docs, checkpoint.

**Done when:** every piece turns and places correctly, fire blocks placing, both sides get the same pieces, and whole matches run to every ending: win, draw and 8 rounds. All tested here; whether it is fun needs two people.
