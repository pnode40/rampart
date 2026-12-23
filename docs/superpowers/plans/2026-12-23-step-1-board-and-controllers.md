# Step 1, Board and Controllers: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two players join with gamepads (keyboard backup), move a marker on the real board, and place cannons inside their walls, in one file the owner double-clicks.

**Architecture:** Rules are plain TypeScript in `game/src/game/` that change one `Match` object in fixed steps. `input.ts` turns pads and keys into per-side intents. `view.ts` reads the match and draws it; it never decides a rule. `main.ts` wires them to screens and the loop.

**Tech Stack:** three.js 0.187.0, TypeScript, Vite single-file build, Vitest, Playwright.

**Spec:** `docs/first-version-design.md` (approved 2026-12-23), step 1 of its build table.

## Global Constraints

- No browser code in `src/game/`. The grid is the only truth; the view draws it.
- Every tuning number is in `game/data/config.json`. Later steps add theirs.
- 60 rule steps a second. Board 38 x 22, copied from the design.
- Only walls block the walled-in fill. Water, the map edge, castles and cannons do not.
- One HTML file, no internet requests. Fire will be the only orange thing, so nothing here is orange.
- Not in this step: battle, rebuild, fire, winning, piece turning.

## Review Focus

1. A controller comes back with a different number after unplugging: the player can reclaim their side.
2. The bottom button is still held from joining: it must not place a cannon.
3. A stick is held while the window loses focus: nothing moves until it is let go.
4. One person uses the keyboard for both sides: both can join and act at once.
5. The browser lists empty controller slots: they are skipped without an error.

## Tasks

### Task 1: Board and walled-in rule

**Files:** create `src/game/board.ts`, `tests/unit/board.test.ts`; move `makeRng` to `src/game/rng.ts` (step 3 needs it).

**Produces:** `W=38`, `H=22`, `Side=0|1`, `Cell` (LAND, WATER, WALL, CASTLE, CANNON), `Castle {x,y,side,home}`, `Board {cells, castles, cannons}`, `at(x,y)`, `sideOf(x)`, `newBoard()`, `outside(board, cornersClosed): Uint8Array`, `isWalledIn(out, x, y, size=2)`.

- [ ] Tests: 22 rows of 38, mirrored; 28 walls a side; 3 castles a side; only the two home castles start walled in, under both corner settings; a missing corner square stays closed when `cornersClosed` and leaks when not; a missing side square leaks; a cannon in the gap does not plug it.
- [ ] Run, see them fail; implement with a fill from the edge in 4 directions, or 8 when corners are not closed; run, see them pass; commit.

### Task 2: Cannon placing and the cannon phase

**Files:** create `src/game/match.ts`, `tests/unit/match.test.ts`; rewrite `data/config.json`.

**Produces:** `Rules` (the config's rule numbers), `Intent {dx,dy,fire}`, `Match {board, phase:'cannons'|'check', round, timeLeft, players:[Player,Player], events}`, `Player {side, x, y, left}`, `newMatch(rules)`, `nextRound(match, rules)`, `canPlace(match, side, x, y, rules)`, `hasRoom(match, side, rules)`, `update(match, intents, rules, dt)`.

- [ ] Tests: each side starts with 2; another walled-in castle adds 1; a home castle that is not walled in earns 0; a cannon needs four empty land squares inside your own closed walls; not on a castle, wall, cannon, outside the ring, or the other side; exactly 8 fit in the starting ring; the marker stops at the side's edges; the phase ends at 10 s, when both are out of cannons, or when both are out of room; a refused press costs nothing.
- [ ] Fail, implement, pass, commit.

### Task 3: Controllers and keyboard

**Files:** create `src/input.ts`, `tests/unit/input.test.ts`.

**Produces:** `roundDeadzone(x,y,dead)`, `eightWay(x,y)`, `class Repeat { step(dir, dt) }`, `class Input` with `poll(pads)`, `keyDown/keyUp(code)`, `letGo()`, `slots:[Slot,Slot]`, `join()`, `lost(): Side[]`, `intents(dt)`, `anyPause()`.

- [ ] Tests: the deadzone is a circle; a held direction steps once, waits, then repeats; first pad to press is left; Space joins left and Enter joins right; one pad cannot take both sides; null slots are skipped; a lost pad is reported, and a pad with a new number can reclaim the side; after `letGo()` a held stick and button do nothing until released.
- [ ] Fail, implement, pass, commit.

### Task 4: Screen, sound and the playable file

**Files:** create `src/view.ts`, `src/hud.ts`, `src/sound.ts`; rewrite `src/main.ts`, `tests/integration/boot.spec.ts`; modify `vite.config.ts`, `index.html`, `package.json` (script `release` writes `play/rampart.html`).

- [ ] Browser tests on the built file: boots with no errors and no network requests; two simulated pads join, move and place, and the held join button places nothing; keyboard plays both sides; unplugging pauses and names the side, and replugging under a new number carries on; losing focus pauses.
- [ ] Look at screenshots at 1920x1080, 1366x768 and 1024x768 and fix what is wrong.
- [ ] Build `play/rampart.html`, update the READMEs, `CLAUDE.md` and the checkpoint, commit, push.

**Done when:** all tests pass here, and the owner has confirmed two real controllers on the PC. The second part cannot be done in the cloud.
