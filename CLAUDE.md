# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Working with the owner

- The owner is non-technical and works on a Windows PC in PowerShell (Windows PowerShell 5.1). The local clone is at `$env:USERPROFILE\GitHub\rampart` (cloned 2026-12-23) and is managed with GitHub Desktop. The `git` command did not work in PowerShell on 2026-12-23, so give GitHub Desktop steps instead of `git` commands. Keep the clone out of OneDrive.
- The owner kept ending up with an old copy of the game (2026-12-31). The game on a branch is not the latest one for them until it is on main. When you hand over a build, say whether it is on main or only on a branch, and give the version date its start screen shows. Do not send the game file as an attachment as well: old downloads pile up.
- The latest game on main is at https://pnode40.github.io/rampart/ (GitHub Pages, on since 2026-12-31). Point the owner there first. After a merge it can take about 10 minutes; check that it serves the new file before you say it is up.
- Explain things in plain language and say what each command does before asking them to run it.
- Give commands in PowerShell syntax, not bash. Example: `$env:USERPROFILE`, not `~`.
- End each session by updating `docs/checkpoint.md`, then committing and pushing, so the next session starts from the latest state on any machine.

## Start here

Read `docs/checkpoint.md` first. It records the current intent, decisions made, the open question and the next action. `docs/rampart-research.md` holds rules research on the 1990 arcade game and a comparison with the existing prototype.

Current state (see the checkpoint for the latest): the first version is built and being play-tested: a fresh two-player versus game in the Rampart style, in the browser with three.js, designed in `docs/first-version-design.md`. The code is in `game/`; the owner plays the built file `play/rampart.html`. `demos/block-siege-test.html` is a throwaway look test whose code does not carry over: it loads three.js r128 from the internet, while the three.js skills in `.claude/skills/` target r187. `rampartversus.html` is reference only and is not the base for the new version.

## Game project (`game/`)

three.js r187, TypeScript, Vite, Vitest and Playwright. Keep rules in `src/game/` with no browser code, so they can be unit tested. Commands and file roles are in `game/README.md`. The owner's PC is not set up to build it, so build and test in the cloud session:

```bash
cd game && npm ci --ignore-scripts && npm run test:unit
PAGE_SHOT_BROWSER=/opt/pw-browsers/chromium npm run test:e2e -- --trace off
```

Check every change with the `verify` skill (`.claude/skills/verify`): it plays whole matches unattended, jumps to any round and compares with the saved "before" numbers in `docs/verify/`.

After a change the owner should play, commit the game's source first, then run `npm run release` in `game/` and commit `play/rampart.html`. The start screen's version date is the time of the last commit to the game's files.

`docs/reference/` has three.js and browser notes and a blank game brief template.

## Running the prototype

The old prototype has no build step or tests. `rampartversus.html` is one self-contained file (HTML, CSS and JavaScript inline, no external libraries). To run it, open it in a browser:

```powershell
start rampartversus.html
```

## Prototype architecture (`rampartversus.html`)

One `<script>` block split into sections marked by `/* ===== NAME ===== */` banner comments. Search for the banner to find a section.

- **State:** a single global `G` built by `freshG()`. `G.screen` selects the active screen (title, join, menus, game). `G.round.phase` drives play: `CASTLESELECT` then a repeating `ARM` (place cannons), `COMBAT`, `BUILD` cycle. `enterPhase()` in the PHASES MODULE handles transitions. Phase lengths are `PHASE_BASE_MS` scaled by `G.settings.timerPreset`.
- **Board:** a 48x30 grid of 20px tiles. Tile types are the constants `LAND, WATER, ROCK, WALL, CASTLE, CANNON`. Maps in `MAPS` define water, rocks, each player's column range and castle positions.
- **Enclosure:** `computeEnclosure()` flood-fills from the board edges through non-solid tiles. Anything the fill cannot reach is enclosed. It sets `c.enclosedBy` on castles, and `cannonEnclosed()` reuses `board.outside`. The code labels it "fragile algorithm #1"; scoring, cannon allotment and the loss condition all depend on it.
- **Loop:** fixed 60 Hz update with an accumulator in `frame()`, separate from rendering. Rendering draws to a 960x664 canvas plus an offscreen `glowCanvas` that is blurred and composited for bloom.
- **Input:** two players on gamepads (remappable per player) with a keyboard fallback. Input handling is split between the INPUT MODULE and INPUT HANDLING PER SCREEN.
- **Audio:** generated with Web Audio (`AUDIO`), with no sound files.

Known issue (firing confirmed by running it on 2026-12-23; not known whether it is intended): cannons that are not enclosed keep firing during `COMBAT` and survive through `BUILD`, because `activeCannons` only checks `c.active` and removal happens in `evalRoundEnd`.
