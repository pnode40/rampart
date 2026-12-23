# Checkpoint

Read this first when resuming work on this repo.

```
=== CHECKPOINT ===
project: rampart-versus-remake
timestamp: 2026-12-23 UTC
Intent: Design a fresh, modern take on Rampart (three.js, in the browser) that keeps the 2D original's simplicity. Still in brainstorming. The real game is not built.
Decisions made: Start fresh; rampartversus.html is reference only. Core = (1) tension of rebuilding walls before the timer ends, (2) strategy of choosing which enemy walls to destroy. Versus, two players at one shared screen. Screen is a PC monitor, not a TV. Rebuilding stays piece-based (block-by-block rebuilding was considered and dropped: it removes the awkward-shape pressure). Blocky 3D look is the leading direction, using our own style (no Minecraft name, textures or characters). Roblox was considered out of curiosity and set aside; browser stays the platform. Fire rule (owner's idea): hitting the same ground tile 5 times sets it on fire, with no flames shown before the fifth hit; burning ground blocks rebuilding and stays lit for the whole rebuild phase, so each shot is a choice between breaking walls and creating obstacles. Loose rubble is cleared before the rebuild starts. Players can turn pieces and move them anywhere on their land, so they can expand the walls and claim more land. Players gain more cannons as the game goes on, like the original. Added six game development skills to .claude/skills (three.js setup, lighting, model loading, game feel, controls, playtesting), kept in this repo only; move to an account plugin if a second game project starts. Source and changes: .claude/skills/THIRD-PARTY.md. Kenney Castle Kit (free, CC0, version 2.0) opened and test-rendered; findings are in the section below the checkpoint. Claude recommends using part of it; the owner has not confirmed. Four build rules taken from the OpenGame review, confirmed by the owner 2026-12-23: (1) whether corner-touching walls count as closed is one switch, so both versions can be played; (2) every tuning number (timers, hits to start a fire, cannons earned) lives in one settings file; (3) the grid data is the only truth and the 3D view just draws it; (4) every round starts by clearing timers, counters and leftover visuals. No OpenGame files are used. Proposed by Claude, not yet confirmed: two gamepads plus keyboard fallback, angled top-down camera, rules kept separate from input (separate from visuals is now confirmed, see build rule 3).
Current step: Owner is trying version 4 of the throwaway test, demos/block-siege-test.html (link: https://claude.ai/artifact/JVHv6PY4cftLs3XEGaqoJJ). It has a battle phase and a rebuild phase, the 5-hit fire rule, and pieces that can be dragged. Claiming land and earning cannons are not in the demo. Its code does not carry over to the game. Claude's picks in the demo, not confirmed by the owner: one tile per fire, fires and partial hits reset when the next battle starts, walls touching only at corners count as closed, wall hits flash but leave no flame (so a flame always means blocked ground).
Open questions: How do players earn more cannons: per castle enclosed (the original: 2 for home, 1 per other castle, only if there is room), or by amount of land? How do we stop the leader running away with it, since more cannons means more shots and more fires? Should there be a limit on fires? Who is the game for: people the owner knows, or strangers? (Decides how much new gameplay is needed beyond the look.) Power-ups: how players earn them, and what they do (must add a choice, not just strength). Platform, controls and camera still unconfirmed. Possible bug in old file: unenclosed cannons keep firing until the end of BUILD; unverified whether intentional. Art style: Castle Kit walls and castles (Claude's pick), or plain blocks like the demo? No design doc written yet. Do corner-touching walls count as closed? Settle by playing both, using the switch. (StrategyWiki, seen only as a search result, suggests the original says no; the demo says yes.) Does the map edge close a loop? No license chosen for this public repo.
Repo setup (2026-12-23, separate thread): added README.md, .gitignore and .gitattributes, plus video notes and rule checks in docs/rampart-research.md. The owner's local copy is at `$env:USERPROFILE\GitHub\rampart`, managed with GitHub Desktop and kept out of OneDrive. CLAUDE.md was corrected to match.
Bevy review (2026-12-23, separate thread): Bevy is a Rust engine and has no AI skill files. Nothing was copied. Claude recommends taking two things from it: the fixed-step game loop method and the free Kenney crosshairs. Not confirmed by the owner. Details in docs/rampart-research.md.
Next action: Owner decides how players earn more cannons (Claude recommends per castle captured, like the original). Also waiting on a yes or no: let players tap the piece itself to drop it, since the Place piece button was easy to miss.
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

## OpenGame review (2026-12-23)

Reviewed https://github.com/leigest519/OpenGame at commit `c9bea37` (Apache 2.0). Read directly: the README and the grid, tower defense, two-player and debugging material. Not read in full: the command-line program and the platformer and top-down material. Nothing was run, installed or copied into this repo.

**Decision (owner confirmed 2026-12-23): copy no files, do not install it, use the four ideas below.**

- **Why not copy:** the README says it scaffolds three.js, but the only templates in the repo are 2D and built on Phaser. Its grid guide rules out 3D and player-versus-player, and its tower defense guide rules out player-versus-player and changing the ground mid-level. It has no `SKILL.md` files, so nothing drops into `.claude/skills/`.
- **Why not install:** it is a separate AI coding tool that needs its own paid AI key, and it sends usage statistics to an Alibaba Cloud address unless turned off.
- **Idea 1, corner rule as a setting:** its fill function (`agent-test/templates/modules/grid_logic/src/utils.ts`, `floodFill`) can spread in 4 or 8 directions. With 4, walls touching only at corners count as closed. With 8, they leak. Our own version can make this one switch, so the open corner question can be settled by playing both.
- **Idea 2, one settings file:** keep every tuning number (timers, hits to start a fire, cannons earned) in one place.
- **Idea 3, one board:** the grid data is the only truth and the 3D view just draws it.
- **Idea 4, round reset checklist:** clear timers, counters and leftover visuals at the start of each round.

Background research and the comparison with the old file: see `docs/rampart-research.md`.
