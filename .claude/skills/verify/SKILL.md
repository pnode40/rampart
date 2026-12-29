---
name: verify
description: Use when checking the Rampart game in this repo - before and after any change to rules, the computer opponent, controls, looks or sound, when asked to start or run the game, play full matches unattended, jump to or screenshot a given round or phase, repeat the 24-match accurate-shooter test, or compare against the "before" numbers.
---

# Verify Rampart

The tools play the real rules and the real page. They never change how the game plays: nothing in `game/src` or `game/data` loads them.

Run everything from `game/`. Once per session: `npm ci --ignore-scripts`.

## Which check to run

| You changed | Run |
|---|---|
| Rules, `data/config.json`, the computer opponent | Full matches with `--compare`, then all tests, then the page |
| Looks, crosshair, effects | A test or count of what can be seen, not only where a thing is, then a picture of the affected round and phase, before and after, then all tests |
| Sound | All tests. No tool here hears it: the owner must listen |
| Looks or sound only | Also `--compare`, which must say SAME |

## Start the game

- **Owner's PC:** double-click `play\rampart.html`. They have no build tools.
- **Here:** `npm run release` rebuilds `play/rampart.html` from the source. The page tools open that file, so rebuild first or you test the old game.

## Play full matches with nobody there

```bash
npm run verify:page
```

One whole match in the real page, in seconds. An autopilot holds a made-up controller as Blue; Red is the game's computer. It fails on a page error, an internet request, or if the final board differs from the rules-only run. `--seed 2` plays another match; `--foe accurate` makes Blue a sharp shooter.

## Jump to any round

```bash
npm run verify:page -- --round 5 --phase battle --live 3 --shot /tmp/round5.png
```

- Phases: `cannons`, `ready`, `battle`, `regroup`, `rebuild`, `check`. Rounds: 1 to 8.
- It gets there by playing the earlier rounds fast, so the board is one that can really happen. If a match ends too soon it tries the next seed and says which.
- `--live` is seconds of game time played normally before the picture. Balls, smoke and rubble only show with `--live` of 1 or more. For balls in the air, use `battle` with 3.
- Open the picture and look at it. A clean exit does not mean it looks right.

## The 24-match test

```bash
npm run verify:matches -- --compare ../docs/verify/2026-12-28-before.json
```

About 2 minutes. Plays 24 fixed matches against an accurate shooter (never misses, fires fast) and 24 of the computer against itself. Prints then → now, whether every match was the SAME, and which settings changed.

- Main number: **battles with no working cannon, round 3 on**. Before: 84% against the accurate shooter, 23% against itself. After the sprint of 2026-12-28 (`2026-12-28-after-sprint.json`): 15% and 0%. Compare new work with that file.
- Read "castles held" and "wins" beside it: fewer empty battles is no gain if the computer now loses its castles.
- 24 matches is a small sample. Treat a few points either way as noise and repeat both versions with `--matches 100` before claiming a small gain. A 100-match run needs its own saved "before".
- Save a new result under a new name: `--save ../docs/verify/YYYY-MM-DD-name`. Keep `2026-12-28-before` as it is.
- The accurate shooter is made from the computer's own aim. It is not a person, so it cannot say whether the game is fun or fair.

## All tests

Run the two together; about 2 minutes:

```bash
npm run test:unit &
npm run build:single && PAGE_SHOT_BROWSER=/opt/pw-browsers/chromium npx playwright test --trace off --fully-parallel --workers 3
wait
```

Now: 201 rules tests and 21 browser tests pass (169 and 14 before that sprint). If a long rules test times out, run `npm run test:unit` alone before calling it broken.

## Report

Tell the owner in plain words: what was run, then → now for the main numbers, anything that failed, and what only a person can judge (sound, feel, fun, real controllers, speed on their PC).
