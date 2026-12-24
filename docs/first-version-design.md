# First version: design

Status: **approved by the owner on 2026-12-23.** All 4 steps are built. Updated 2026-12-23 to cover the four build rules and the gaps found in a review.

**Changed since:** there are now two boards and a new camera, wall and shot look. See `docs/superpowers/specs/2026-12-23-two-boards-and-new-look-design.md`. The board below is the small one.

Lines marked **(call)** are Claude's choices, made so the build has an answer. Any of them can change.

## What it is

Two people, two gamepads, one PC screen. You shoot holes in the other player's walls, then race a timer to patch your own with awkward-shaped pieces. This version is one full match, from first shot to a winner.

**The question it answers:** is the shoot, then patch in a panic, loop fun between two real people?

**It fails even if it works when:** rebuilding feels easy, or one early lead decides every match.

## The board

This is the small board: 38 squares wide, 22 deep, the same for both sides, mirrored. **(call)** The big board, with its winding river, is in `docs/superpowers/specs/2026-12-23-two-boards-and-new-look-design.md`.

```
.................~~~~.................
.................~~~~.................
.................~~~~.................
...cc............~~~~............cc...
...cc............~~~~............cc...
.................~~~~.................
.................~~~~.................
.....########....~~~~....########.....
.....#......#....~~~~....#......#.....
.....#......#....~~~~....#......#.....
.....#..HH..#....~~~~....#..HH..#.....
.....#..HH..#....~~~~....#..HH..#.....
.....#......#....~~~~....#......#.....
.....#......#....~~~~....#......#.....
.....########....~~~~....########.....
.................~~~~.................
.................~~~~.................
............cc...~~~~...cc............
............cc...~~~~...cc............
.................~~~~.................
.................~~~~.................
.................~~~~.................

H home castle   c other castle   # starting wall   ~ river   . land
```

- Each side starts with its home castle already walled in (28 wall squares). Up to 8 cannons fit inside that ring, so growing means claiming more land.
- Checked by script on 2026-12-23: only the two home castles start walled in, a missing corner square still counts as closed, and a missing side square does not.

## A round

The match opens with the cannon phase, so both sides start with 2 cannons. **(call)**

| Phase | Time | What happens |
|---|---|---|
| Place cannons | 10 s | Each side gets 2 for its home castle and 1 for each other castle walled in. Ends early when both sides are done or out of room. |
| Battle | 15 s | Both fire at once, at the other side. |
| Rebuild | 25 s | Loose rubble clears, then both place wall pieces. |
| Check | short pause | The game shows which castles are walled in, then the next round starts. |

The times above were in the approved outline. They live in the settings file, so they are easy to change.

**What clears, and when**
- At the start of each round: timers, counters, rubble, balls and leftover effects.
- When the next battle starts: fires and partial hits. They last through the cannon phase, so the round reset leaves them alone. **(call)**
- Never between rounds: walls and cannons. A rematch clears everything.

## Rules

**Walled in**
- A castle or cannon is walled in when nothing can walk to it from the edge of the board, moving up, down, left or right.
- Only walls block the way. Water, the map edge, castles and cannons do not count as wall. So a cannon can't plug a gap. **(call)**
- Walls that touch only at a corner count as closed. This is the default of a switch in the settings file, so the stricter rule from the original can be played too. Both home castles start walled in under either setting.

**Cannons**
- A cannon takes 2x2 squares and goes on empty land inside your closed walls.
- The game checks once, when the rebuild timer ends. A cannon that isn't walled in sits out the next battle. It stays on the board and works again once walled in.
- One press fires one cannon: the next one ready, in the order they were placed. If none is ready, nothing fires. **(call)**
- Each cannon can fire every 2.5 seconds, the timing from the upgrade test. **(call)**
- A ball takes about 0.7 to 1.7 seconds to land, longer for far targets, using the timing from the upgrade test. **(call)**
- Cannons can't be damaged. In the original's two-player mode they can, after a few hits. Leaving that out keeps the battle about walls. **(call)**

**Battle**
- You aim only at the other side's land. A ball lands on the square you aimed at. Shots at castles, cannons or water do nothing. **(call)**
- Balls already in the air when time runs out still land.
- One hit breaks a wall square. Castles can't be damaged.
- Fire: the fifth hit on the same patch of ground sets it alight. No flames before that. Nobody can build there for the whole next rebuild, or put a cannon there in the cannon phase after it. Fires and partial hits clear when the next battle starts. No limit on the number of fires. **(call)**

**Rebuild**
- One piece at a time. Placing it brings the next. You see one piece ahead. **(call)**
- Both players get the same pieces in the same order, so luck is equal. **(call)**
- 12 shapes of 1 to 5 squares, the same set as the old 2D version. **(call)**
- A piece can go anywhere on your own land that is empty and not burning. It doesn't have to touch another wall.
- If a piece fits nowhere at all, the game swaps it for the next one. You can't skip a piece yourself. **(call)**

**Winning**
- You lose if none of your castles is walled in when the rebuild ends. Both failing is a draw.
- After 8 rounds, most castles walled in wins. If that ties, most walled-in land wins. If that ties too, it's a draw. **(call)**

## Controls

| | Gamepad | Keyboard backup, left player | Keyboard backup, right player |
|---|---|---|---|
| Move | Left stick or d-pad | W A S D | Arrow keys |
| Fire, place, confirm | Bottom face button | Space | Enter |
| Turn a piece | Left and right shoulder buttons | Q and E | , and . |
| Pause | Start | Esc | Esc |

- The first player to press the bottom button is on the left.
- In battle the aim moves smoothly. When placing, it moves square by square and repeats if held.
- If a controller disconnects, the game pauses and says which one. **(call)**
- Small stick movements near the centre are ignored in a circle, the same in every direction, so a worn stick doesn't drift. **(call)**
- If the window loses focus, the game lets go of every held button and key, so nothing stays stuck. **(call)**

## What you see

- The Castle Kit look: grey walls, blue and red castles, green trees, our own cannons, walls that burst into cubes. Fire is the only orange thing on the board.
- One fixed camera, angled down, that always shows both sides. **(call)**
- Castles are built shorter than in the tests, so they don't hide the walls behind them. **(call)**
- During rebuild, land that is walled in is tinted in your colour, and each castle's flag goes up as soon as it is safe. That is how you know you've made it. **(call)**
- A piece that can't go where you're holding it turns red.
- Each side shows its castles, cannons ready, and next piece. The timer sits in the middle and pulses in the last 5 seconds.
- Shake and flashes are reduced when Windows is set to reduce motion.
- Sounds for firing, a wall breaking, placing, a castle becoming safe, and the timer running out.

## Not in this version

Power-ups, reinforced walls, a computer opponent (added 2026-12-24 at the owner's request), online play, more maps, menus beyond start, pause and rematch, button remapping, three players.

## How it gets built

Built on the starter in `game/`: three.js, with the rules in their own files so they can be tested without graphics. The result is one file the owner double-clicks, with no internet needed.

**Build rules** (the first four confirmed by the owner on 2026-12-23)
1. The corner rule is one switch.
2. Every tuning number lives in one settings file, `game/data/config.json`: times, hits to start a fire, cannons earned, reload, rounds and the corner switch.
3. The grid data is the only truth. The 3D view draws it and never decides a rule.
4. Every round starts clean, as listed under "What clears, and when".
5. The rules run in equal time steps, 60 a second, with movement smoothed in between, so the game plays the same on a fast or slow PC. The starter already has the steps, not the smoothing. **(call)**

**How the owner gets each step:** the finished file is saved in the repo as `play/rampart.html`. In GitHub Desktop choose Fetch origin, then Pull origin, then double-click the file. **(call)**

**Approaches considered**
1. **Small playable steps (approved).** Problems show up early. There are more hand-offs.
2. All at once. Fewer interruptions, but mistakes surface late.
3. Rework the old 2D version. Gamepads already work there, but the owner chose a fresh start.

**Steps.** Each one ends with a file the owner can play.

| Step | What you can do at the end | Done when |
|---|---|---|
| 1. Board and controllers | Both players join, move, and place cannons inside their walls | Tests pass for the walled-in rule and cannon placing, and two real controllers work on the owner's PC |
| 2. Battle | Shoot at each other for 15 seconds, break walls, start fires | A wall breaks in one hit, the fifth ground hit lights a fire, reload timing is right |
| 3. Rebuild | Patch walls against the clock, see land turn your colour | Every piece turns and places correctly, fire blocks placing, both sides get the same pieces |
| 4. Full match | Play from start to a winner, then a rematch | Whole matches run to every ending: win, draw, and 8 rounds |

**Left to the builder:** file layout inside `game/`, effects, sounds, exact sizes and colours, and the wording on screen.

## Risks

- **Gamepads have to be tested by hand.** The automated checks can fake one, but only the owner's PC can prove two real controllers work. That is why they are in step 1.
- **claude.ai pages may block gamepads.** Not tested. The double-click file avoids the question.
- **The leader may still run away with it.** Unwalled cannons sitting out is the only brake for now. If early leads decide matches, the next things to try are a cap on cannons or best of 3.
- **Testing needs two people.** One person can use the keyboard for both sides to check that things work, but not whether it's fun.
