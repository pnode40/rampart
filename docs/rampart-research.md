# Rampart research notes

Collected 2026-11-15. Sources are listed at the end. Most rules detail comes from one fan-written strategy series (Arcade Mermaid, Set Side B), whose author says much of it is "self-discovered." Treat numbers as one player's findings, not official specs. The series mostly covers single-player.

## Basics
- 1990 arcade strategy game by Atari Games; Namco distributed in Japan. Designers John Salwitz and Dave Ralston. Trackball control.
- Release date conflicts: Wikipedia says limited US release October 1990, wide release February 1991; one database says 31 December 1990; Arcade Mermaid says 1989.
- Often called a precursor to tower defense.

## Core loop
- After picking a home castle (the game auto-walls it) and placing starting cannons, each round repeats Battle, Building, Cannon.
- Lose: fail to enclose at least one castle by the end of Building.
- Single-player: six levels against ships. Multiplayer: players shoot each other's walls across rivers; ends when others are out, or after a set number of battles (highest score wins). A "Final Battle" ends continues.
- Players can only join at the lobby screen, not mid-game.
- Semi-secret mode: two players, one rejoining after a finished game, unlocks a map with both players and color-coded ships that act like extra cannons.

## Battle
- Crosshair aim; each cannon has at most one shot in the air. Distant shots arc higher and take longer, so close targets mean more shots.
- Cannons fire in the order they were placed.
- Ships move in straight lines in 8 directions, stop at shore or other ships. Max 16 ships on screen.
- Level clears after most ships are sunk (exact rule unknown).

## Ships (single-player)
| Type | Hits | Notes |
|---|---|---|
| Gunship | 2 | From level 1 |
| Lander | 3 | Drops grunts on diagonal shorelines |
| Red Ship | 5 | From level 3; shots leave craters |
| Dark versions (levels 4-6) | 3 / 4 / 6 | One extra hit each |

- Grunts move and multiply during Building, block pieces, and can destroy castles in the next Battle (the only thing that can). Walling them in kills them.
- Craters block placement and fade over three rounds (two if you recently continued).

## Building
- Pieces arrive one at a time; place one to get the next. Shapes range from 1x1 to large plus and U shapes, getting larger and more complex over time.
- Rotate is clockwise. A piece can't overlap wall, shore, castle, cannon, crater, grunt or the screen edge.
- Enclosing a castle with a continuous wall captures it and anything inside.

## Cannons
- Cannon phase: 10 seconds. Cannons are 2x2.
- Start of game: 3 cannons (4 after a continue, 2 at the start of later levels). Each later phase: 2 for the home castle, 1 per other enclosed castle, only if there's room.
- Cannons can't be removed except by losing. Unowned (unenclosed) cannons sit idle during Battle.
- Five illegal placements in a row end the Cannon phase early.
- Wikipedia: losing an enclosure after combat also loses the cannons inside it.

## Levels (single-player)
- Recruit always starts on the "J" map; Veteran adds 5,000 points. Four starting maps; author's ease order: Hat, J, C, Lowercase N.
- Level 5: two peninsula maps ("slash" and "backslash") with Red Ship limits removed.
- Level 6: one island with a lake and two castles, attacked from both sides.
- Four continues allowed in single-player; continuing changes cannon strength and crater timing.

## Ports (from search snippets, not full reads)
- Many home ports. NES (North America) by Bitmasters for Jaleco; separate Konami Famicom version with seven training levels, three difficulties and an extensive two-player mode (fan translation May 2017). SNES and DOS let cannons convert into powerups; SNES drops three-player mode. Master System lacks the countdown timer.
- Not confirmed: Game Boy version details; co-publisher mentions (Midway, Domark).

## Comparison with rampartversus.html (old prototype)
Matches: Cannon then Battle then Build cycle; home castle pick with auto wall ring; 2 cannons for home plus 1 per other castle; 2x2 cannons; one shot in the air per cannon; placement-order firing; distance-based flight time; lose on zero enclosed castles; score tiebreak at cycle limit; castles immune to shots; 10 s cannon phase; river-split maps.

Differences:
- Possible bug: unenclosed cannons keep firing in COMBAT and persist through BUILD; `activeCannons` only checks `c.active`, and removal happens in `evalRoundEnd`.
- Piece weights are fixed (no progression); no U shape.
- Walls and cannons die in one hit.
- First cannon phase gives 2, not 3 (multiplayer starting count not documented).

Missing: ships, grunts, craters, levels, continues, composite mode, Final Battle, three-player, bonus squares, five-illegal-placements rule.

Added: hold slot, two-piece preview, CCW rotation, best-of-N, timer presets, 12-cannon cap, scoring numbers, three powerups (balloon, mega piece, super cannon) costing 3 cannons, gamepad remapping, color-blind palette.

## Added 2026-12-23: gameplay video notes and rule checks

**Source access.** The owner pasted a written summary of a gameplay video (https://www.youtube.com/watch?v=iHSH_v_r4uM). By its own statement it draws on the video's description and chapter summary. Claude has not seen the video, so every point below marked "video notes" is relayed, not checked. Checked directly with YouTube: the title is "Rampart Arcade 3 player Netplay", posted by arronmunroe.

### What the video notes add
- The match has three human players: blue, red and orange.
- The rebuild phase has a fixed timer, and a player with no enclosed castle at the end is out.
- Enclosed land is where cannons go, and it also gives bonus points.
- Trade-offs named: a bigger area holds more cannons but has a longer wall to repair; leftover wall bits clutter the land; players can shoot away their own walls to clear them.
- The notes mark cannon durability and the guillotine screen as not confirmed.

### Where the sources disagree
| Question | One source says | Another says |
|---|---|---|
| Can the map edge close a loop? | Video notes: yes, a loop can sit flush against the outer map border | The notes above don't say. Neither the old prototype nor the demo counts the edge as wall |
| Do corner-touching walls close a loop? | No. StrategyWiki, read directly 2026-12-23: "Diagonal gaps in walls do not count for surrounding castles" | The old prototype and the demo both count them as closed |
| What earns cannons? | Video notes: more land gives more cannons | The notes above: 2 for home, 1 per other castle, and only if there is room. A later web search summary also says the number depends on castles claimed |
| What blocks rebuilding? | Video notes: leftover rubble | The notes above: craters from Red Ships, and grunts |

The sources are left unreconciled on purpose. Pick the rule for our game rather than guessing at the original. Decided for our game on 2026-12-23: corner-touching walls count as closed by default, with a switch so the stricter rule can be tried; the map edge does not count as wall.

### StrategyWiki, read directly (2026-12-23)
Source: https://strategywiki.org/wiki/Rampart/Gameplay (arcade version), read through the wiki's public API. An earlier attempt to open it was blocked.

- **Corners:** a diagonal gap in a wall means the castle is not surrounded. Grunts can sometimes slip through one.
- **Idle cannons:** cannons only work in a battle if they are within walls. It does not say when this is checked.
- **Cannons per round:** 2 for the home castle, 1 for each other castle. It says "usual two" at the start of a level, while our notes above say 3 at the start of the game. Not reconciled.
- **Versus, cannon damage:** each cannon takes a limited number of hits, then becomes rubble that cannot be moved. Most home ports let you turn this off. It does not give the number of hits.
- **Versus, handicap:** a winner who carries on into another versus game gets one fewer castle at the start.
- **Too many cannons:** cannons placed next to a castle must be walled in together with it, so a crowded castle gets harder to enclose.
- **Map edge:** it says a line of craters from the water or screen edge to a castle makes that castle impossible to rescue. My read, not stated: the edge does not count as wall. That disagrees with the video notes.

### Checked by running the old prototype
- A missing corner tile still counts as enclosed. A missing side tile does not, unless a cannon sits in the gap: cannons count as wall.
- Every cannon waits a fixed 2 seconds between shots, longer than any shot's flight. So close targets do not give more shots, unlike the original as described above. "One shot in the air per cannon" matches only on paper.
- An unenclosed cannon does fire. In the original, as described above, it sits idle.
- Shooting your own wall scores 2 points.
- The mega piece was handed out twice in a row in one test; it looks like a bug.

## Added 2026-12-23: Bevy engine review

**Source access.** Read directly from a copy of https://github.com/bevyengine/bevy at commit `83c7de0` (23 December 2026). The whole file list was searched and about a dozen files that looked relevant were read. The full engine was not read, and nothing was built or run.

**What Bevy is.** A game engine written in Rust. Its README warns it is in early development, with breaking changes about every 3 months. It can run in a browser, but only after a Rust build. It contains no AI skill files (no `SKILL.md`, `CLAUDE.md`, `AGENTS.md` or similar). Nothing from it has been copied into this repo.

### Worth using (Claude's judgment, not confirmed by the owner)
| Bevy file | What it says or holds | Use for our game |
|---|---|---|
| `examples/movement/physics_in_fixed_timestep.rs`, with notes in `crates/bevy_time/src/fixed.rs` | Run the rules in fixed-size steps, draw positions blended between the last two steps, and remember one-off presses until the next step | Same cannonball flight and rebuild time on any PC. The demo has no fixed step; the old prototype has one (60 per second) but no blending. Bevy defaults to 64 per second because 60 can stutter against the monitor's refresh rate |
| `assets/cursors/kenney_crosshairPack/` | 200 white crosshairs, 64 px each with 5 px gaps, 20 across and 10 down. CC0 | Different aiming markers for the two players, tinted to team colours |
| `examples/showcase/mines.rs` (`get_adjacent`, `reveal`) | A flood fill that spreads in 8 directions, corners included | Shows the switch behind the corner question. Spread in 4 directions (demo and old prototype): corner-touching walls count as closed. Spread in 8: they do not. Decided 2026-12-23: keep 4 directions, so corners count as closed by default. The build keeps a switch for the 8-direction version; nothing is needed from this file |

### Already covered, so skip
- Screen shake (`examples/camera/2d_screen_shake.rs`): the `game-feel` skill teaches the same method from the same talk. The demo uses fresh random numbers each frame, which that skill warns against; fix this in the real game.
- Easing curves (`crates/bevy_curve/src/easing.rs`): the `game-feel` notes say which curve to use. Look here only if an exact formula is needed.
- Mouse to ground tile (`examples/3d/3d_viewport_to_world.rs`): the demo already does this.
- Stick dead zones (`crates/bevy_input/src/gamepad.rs`): works on each axis separately, which the `input-systems` skill advises against.

### Do not copy
- `assets/sounds/breakout_collision.ogg`: `CREDITS.md` does not list a source or license for it.
- Everything else in the engine: Rust code that does not run in a three.js page.

Bevy's code is MIT or Apache 2.0, at our choice. Its assets carry their own licenses, listed in its `CREDITS.md`.

## Not read
Hardcore Gaming 101 (site under maintenance), Destructoid and The Cutting Room Floor (Cloudflare block), Sega Retro comparison page (blocked).

## Sources
- https://en.wikipedia.org/wiki/Rampart_(video_game)
- https://setsideb.com/rampart-part-1-introduction/
- https://setsideb.com/?p=8131 (Part 2)
- https://setsideb.com/?p=8150 (Part 3)
- https://setsideb.com/?p=8167 (Part 4)
- https://arcade-museum.com/Videogame/rampart
- https://www.nintendolife.com/news/2017/05/famicom_version_of_rampart_translated_to_english
- https://www.youtube.com/watch?v=iHSH_v_r4uM (relayed summary only)
- https://strategywiki.org/wiki/Rampart/Gameplay (read through the wiki's public API, 2026-12-23)
- https://github.com/bevyengine/bevy (commit `83c7de0`)
