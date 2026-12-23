# Checkpoint

Read this first when resuming work on this repo.

```
=== CHECKPOINT ===
project: rampart-versus-remake
timestamp: 2026-12-23 UTC
Intent: Design a fresh, modern take on Rampart (three.js, in the browser) that keeps the 2D original's simplicity. The design is written; the real game is not built.
Decisions made: Start fresh; rampartversus.html is reference only. Core = (1) tension of rebuilding walls before the timer ends, (2) strategy of choosing which enemy walls to destroy. Versus, two players at one shared screen. Screen is a PC monitor, not a TV. Rebuilding stays piece-based (block-by-block rebuilding was considered and dropped: it removes the awkward-shape pressure). Art style (owner confirmed 2026-12-23): the Castle Kit look. Kit walls, castles, flags, trees and rocks in grey stone with green trees, plus our own cannons, fire and flying-cube rubble. This replaces the plain-block look in the demo. Still no Minecraft name, textures or characters. Roblox was considered out of curiosity and set aside; browser stays the platform. Fire rule (owner's idea): hitting the same ground tile 5 times sets it on fire, with no flames shown before the fifth hit; burning ground blocks rebuilding and stays lit for the whole rebuild phase, so each shot is a choice between breaking walls and creating obstacles. Loose rubble is cleared before the rebuild starts. Players can turn pieces and move them anywhere on their land, so they can expand the walls and claim more land. Players gain more cannons as the game goes on, per castle walled in (owner confirmed 2026-12-23): each cannon phase gives 2 for the home castle and 1 for each other castle walled in, only if there is room, like the original. Land size does not earn cannons. A cannon that is not inside a closed wall when the rebuild timer ends sits out the next battle (owner confirmed 2026-12-23). It stays on the board and works again once walled in. The game checks once, when the timer ends, so every walled-in cannon fires for the whole next battle even if its wall breaks during it. This is the first brake on a runaway leader; it may also hurt a player who is already losing, so playtest it. Added six game development skills to .claude/skills (three.js setup, lighting, model loading, game feel, controls, playtesting), kept in this repo only; move to an account plugin if a second game project starts. Source and changes: .claude/skills/THIRD-PARTY.md. The needed pieces of the Kenney Castle Kit (free, CC0, version 2.0) are in assets/castle-kit; how to use them is in the section below the checkpoint. Controls (owner confirmed 2026-12-23): two gamepads. Proposed by Claude, not yet confirmed: keyboard as a backup, angled top-down camera, rules kept separate from visuals and input.
Current step: Design for the first two-player version is written and waiting for approval. Earlier throwaway tests: demos/upgrade-test.html (parked idea) and demos/block-siege-test.html (link: https://claude.ai/artifact/JVHv6PY4cftLs3XEGaqoJJ). The second one has a battle phase and a rebuild phase, the 5-hit fire rule, and pieces that can be dragged. Claiming land and earning cannons are not in the demo. Its code does not carry over to the game. Claude's picks in the demo, not confirmed by the owner: one tile per fire, fires and partial hits reset when the next battle starts, walls touching only at corners count as closed, wall hits flash but leave no flame (so a flame always means blocked ground).
Open questions: Is the sit-out rule enough to stop a runaway leader, or do we also need a cap on cannons, or best of 3? (Only test games will show.) Reinforced walls are parked (owner, 2026-12-23), maybe later; every reward is a cannon for now. Should there be a limit on fires? Who is the game for: people the owner knows, or strangers? (Decides how much new gameplay is needed beyond the look.) Power-ups: how players earn them, and what they do (must add a choice, not just strength). Camera still unconfirmed. Possible bug in old file: unenclosed cannons keep firing until the end of BUILD; unverified whether intentional. The Castle Kit look has only been seen as a still picture: do smashed walls still feel good in motion? No design doc written yet. The original does not count corner-touching walls as closed (StrategyWiki, read directly 2026-12-23); the first version does, by the approved plan, so watch how it feels. No license chosen for this public repo.
Repo setup (2026-12-23, separate thread): added README.md, .gitignore and .gitattributes, plus video notes and rule checks in docs/rampart-research.md. The owner's local copy is at `$env:USERPROFILE\GitHub\rampart`, managed with GitHub Desktop and kept out of OneDrive. CLAUDE.md was corrected to match.
Phaser reviewed (2026-12-23, phaserjs/phaser 4.3.0, commit f23171b, MIT license): nothing copied or installed. Owner confirmed 2026-12-23: stay on three.js, use Phaser for ideas only. Reason: Phaser's 3D feature (World3D) states it has no model loader, so the Castle Kit models would not load directly, and its 33 skills teach Phaser's own commands. Ideas worth borrowing when the real game is built: seeded random pieces so both players can get the same sequence (src/math/random-data-generator/RandomDataGenerator.js), and its written notes on overlapping faces that flicker (skills/world3d/SKILL.md). No walled-in (flood fill) check was found in it. Eight of the 269 mechanics tutorials on phaser.io were read; use them for ideas only, because no license for their text or code was seen on the pages read. Most useful: https://phaser.io/tutorials/game-mechanics/territory-capture (walled-in check), /shuffled-decks (fair piece order), /rubber-banding and /handicaps (helping the player who is behind). Corner rule: a fill that spreads in 4 directions treats walls touching at corners as closed; 8 directions treats them as open.
Next action: Owner reads docs/first-version-design.md and approves or changes it, and checks that two controllers work on the PC (open rampartversus.html, reach the join screen, press the bottom face button on each). Nothing gets built before that. After approval: write the build plan, then step 1.
=== END CHECKPOINT ===
```

## First version

The owner approved the outline on 2026-12-23. The full design is in `docs/first-version-design.md`, not yet approved.

## Castle Kit findings (2026-12-23)

Tested by rendering one messy two-player board in three.js r187 at the demo's camera angle. The 12 models we need, three colour images and the license are in `assets/castle-kit` (see its README). For any other piece, the free download is on Kenney's site (www.kenney.nl).

- **Fits our grid:** 76 models, one tile = 1 unit, same as the demo. One small shared colour image; swapping it changes team colour (blue, red, green, yellow) and stone (tan or grey). No animations; siege weapon arms and wheels are separate parts we could move in code.
- **Use:** `wall`, `wall-corner`, `tower-square` (stands in for junctions, ends and single tiles, which the kit lacks), castle from `tower-square-base` + `tower-square-mid-windows` + `tower-square-top-roof-high`, flags, trees, rocks. These files total about 190 KB.
- **Make ourselves:** cannons (the kit has none), fire, rubble (kit walls have no broken version, so swap a hit wall for flying cubes).
- **Adjust:** grey stone and green trees, so fire is the only orange thing (the grey colour images turn trees orange, so trees need the default image). Squash walls to about 75% height, because full height hides weapons behind them.
- **Skip:** bridges, gates, stairs, doors, narrow walls. Siege weapons are possible power-ups later: they fit a 2x2 space, but their aim direction is harder to read than a cannon's.
- **Watch for:** separate model files do not load when a page is opened by double-clicking. Embed them in the page or run a small local server.

## Parked: cannon or reinforced wall (2026-12-23)

The owner passed on this for now and may come back to it. Kept here so the findings aren't lost.

Owner's idea: start with two options, maybe add more later. Claude's proposed version, not confirmed:

- **One reward, two uses.** Each reward earned per castle can be placed on open ground (a cannon) or on your own wall (reinforces a stretch of it). Where you place it is the choice, so there is no menu.
- **Reinforced means two hits, not two tiles thick.** Players can already build a double-thick wall with normal pieces, for free. Suggested look: iron bands, dropping to broken blocks after the first hit. In the test, the first hit knocks the bands off and leaves a cracked normal wall, so it never looks like a hole.
- **Balance risk:** in the old prototype a cannon fires about 10 shots a battle (20 seconds, 2 second reload), every battle. A reinforced tile absorbs one extra hit, once, and only if the enemy aims at it. So one reward must cover a long stretch or nobody will pick it.
- **Playable test built (2026-12-23):** `demos/upgrade-test.html`. Three rounds, one reward each, 15 second battles, both sides start with one cannon, red always takes a cannon, 40 wall tiles each. Settings after a match: tiles per reward, and whether red shoots around the iron. Throwaway code. No fire, rebuilding or sit-out rule in it.
- **What a computer found playing it 4,000 times per setup** (the score is walls broken minus walls lost; simple random shooting, not real players): 8 tiles loses to a cannon in every round (1 to 10 behind). About 20 tiles, half the wall, is roughly even (1 behind to 4 ahead). If red shoots around the iron, 20 tiles loses again (4 to 15 behind), and only covering the whole wall keeps up. So iron needs a reason enemies can't just aim elsewhere, or must cover everything. Cannons are worth most early because they fire in every later battle.
- **Owner's first four matches (2026-12-23, 20 tiles, red aims at any wall):** iron, iron, cannon: 3 behind, then level. Cannon, cannon, iron: 4 ahead, then 3 ahead. This matches the simulation (about level, and about 4 ahead). Not yet played: red aiming around the iron. The owner has not said whether choosing felt fun.
- **Claude's suggested next version, not confirmed:** iron covers the whole wall but can be picked only once per match, so there is no gap to aim at.
- **Prior art, from search summaries only (pages not opened):** the SNES and MS-DOS versions let players convert cannons into power-ups. The SNES super cannon reportedly left fire that could not be built on, close to our fire rule. Recent similar games to look at: Battlements, Siege Island, QUADFORT.

## What to use from this repo (review, 2026-12-23)

Claude read every tracked file except the license text. The recommendations are Claude's; the owner has not confirmed them.

- **Use directly:** this checkpoint, `docs/rampart-research.md`, and the skills `threejs-scene-setup`, `threejs-materials-lighting` and `web-game-playtest`.
- **Use for ideas, rewrite the code:** `input-systems` (Godot code) and `game-feel` (Godot and Unity code).
- **Use, since the Castle Kit was chosen:** `threejs-gltf-loading`.
- **Reference only:** `rampartversus.html` (rules, two-gamepad handling, maps, pieces) and `demos/block-siege-test.html` (fire rule, effects, dragging, many blocks drawn at once).
- **No skill in the repo covers:** automated rules tests, browser gamepad code, menus and score display, or sound. The playtest tool has no gamepad step, so gamepads need a hand test.
- **Tested:** a page that loads a separate local `.js` module fails when opened by double-click. three.js r187 packed into one HTML file (about 540 KB) opened offline and passed the playtest tool. The demo fails that tool's offline mode because it loads three.js from the internet.
- **Board size, phase lengths and match end:** now in `docs/first-version-design.md`.

## What to use from Claude Code Game Studios (review, 2026-12-23)

Source: https://github.com/Donchitos/Claude-Code-Game-Studios, version 1.3.0, commit `abc0de79d6ceb0b5d7aa693945849b3937afbe6a`, MIT license. The owner approved copying the starter, the two reference pages and the brief template on 2026-12-23. They are in `game/` and `docs/reference/`. Everything else stays out. Screening verdict: yellow (a screen, not a security audit).

- **Copied (paths inside that repo):**
  - `.claude/engines/web/scaffold/` with the three files from `.claude/engines/web/starters/three/`: a small three.js project with the rules in their own file, automated rules tests, a title/play/pause skeleton, and a build that makes one HTML file for double-clicking.
  - `docs/engine-reference/web/threejs.md` and `current-best-practices.md`.
  - `.claude/docs/templates/game-brief.md`: a one-page brief. Not used: `docs/first-version-design.md` covers the same ground in more detail.
- **Read for ideas only:** `competitive-multiplayer.md`, `party-game.md` and `tower-defense.md` in `.claude/genres/chipsets/`.
- **Do not copy:** its `CLAUDE.md`, `.claude/settings.json`, hooks, scripts, agents and skills. They replace our checkpoint setup, run automatically, and 69 of its 78 skill folders call a shared helper script.
- **Changed:** Vite 8.3.4 to 8.3.8 (fixes GHSA-p4f5-76q4-ffq7), three.js 0.186.1 to 0.187.0 to match our skills. Full list in `game/README.md`.
- **Tested in the cloud workspace:** 3 rules tests and 2 browser tests passed; `npm audit` found 0 known vulnerabilities; the single-file build opened from disk with no internet requests, and real key presses started, moved and paused it. Breaking a rule on purpose made a test fail, as it should. Not tested: Windows, a real graphics card, sound, gamepads.
- **Still missing after this:** gamepad code, and anything about Rampart's wall-enclosure rules.
- **Not read in full:** `validate-commit.sh`, `yaml-helper.sh`, most of `.claude/scripts/`, and most skills and agents.

Background research and the comparison with the old file: see `docs/rampart-research.md`.
