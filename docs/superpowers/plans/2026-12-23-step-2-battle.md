# Step 2, Battle: Implementation Plan

**Goal:** After the cannon phase, both sides fire at each other for 15 seconds, break walls and start fires. Then the next round begins.

**Architecture:** `src/game/battle.ts` holds the battle rules and changes the same `Match` object as step 1. Input adds a smooth aim direction next to the square-by-square one. The view reads balls, hits and fires from the match; rubble and smoke are decoration only, in `src/effects.ts`.

**Spec:** `docs/first-version-design.md`, step 2 of its build table. Step 1's constraints still apply.

## Decisions the design leaves open

- A 1.5 second "Get ready" comes before the 15 seconds, so the press that places the last cannon does not fire a shot.
- The aim starts on the wall nearest the river.
- Ground darkens a little with each hit, so players can see a fire coming. No flames before the fifth.
- **Temporary, until step 3:** the starting walls are repaired between rounds. `repairStartingWalls` goes away when rebuilding exists.

## Review focus

1. A shot in the air when time runs out still lands, and only then does the battle end.
2. A press with nothing loaded fires nothing and is not remembered for later.
3. Two balls landing on the same wall: the first breaks it, the second is a ground hit.
4. The aim cannot reach the river or the shooter's own side, and diagonals are not faster.
5. Fires last through the next cannon phase and block cannons, then clear when the next battle starts.

## Tasks

- [x] Battle rules in `battle.ts`, tests in `tests/unit/battle.test.ts`.
- [x] Smooth aim in `input.ts`.
- [x] Aim marks, balls, rubble, smoke, fires, recoil, sounds, and clear words for each phase.
- [x] Browser test: a whole round, from joining to the next round. Look at screenshots.
- [x] Release, docs, checkpoint.

**Done when:** a wall breaks in one hit, the fifth ground hit lights a fire, and reload timing is right (all tested), and the owner has played it.
