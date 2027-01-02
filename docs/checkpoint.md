# Checkpoint

Read this first when resuming work on this repo.

**How to edit this file:** keep one decision or question per line. When two threads change it, keep the lines from both. On 2026-12-23, merges that kept only one side dropped several decisions; they were restored the same day from the git history.

- **Project:** rampart-versus-remake
- **Updated:** 2027-01-02 UTC
- **Intent:** design a fresh, modern take on Rampart (three.js, in the browser) that keeps the 2D original's simplicity. The design is approved and the first version is built: a full match from start to winner.

## New direction: first-person siege (2027-01-01, being designed, no game code yet)

The owner shared three recordings (the browser game https://echohive.ai/experiments/ancient-city-siege, an earthquake simulator, and a castle city being destroyed) and called this the future direction for Rampart.

**What the owner said**
- Battle is first-person, from the cannon. Cannonballs only for now, with more arc and time in the air than in the recording.
- Walls crumble brick by brick. This is the part they love.
- Rebuild by making castle walls from Tetris pieces, seeing only your own walls. The view is not decided.
- A few reinforcement pieces each rebuild round, to protect weak spots.
- Soldiers on walls and in windows as targets. Battles limited by time or by shots.
- Score by fallen bricks; first to 15,000 was their example.
- Graphics can be simpler if the game plays better. Cartoony or realistic is open.
- Later: wind, hidden setups like Stratego, maybe other shot types.
- Later: more features to keep Brick race engaging, maybe different castle types. The owner said to think this through later.
- **Owner's decision (2027-01-01):** both players share one screen.
- **Owner's decision (2027-01-01):** two game modes, both 1v1.
  - Brick race: knock down as many bricks as possible within a time limit.
  - Castle duel: break the other player's castle walls, and rebuild your own with Tetris pieces between battles.

**Claude's proposals, not confirmed**
- Battle: both play at once, screen split left and right.
- Hidden setups do not work on one shared screen, so leave them out.
- Rebuild head-on, stacking from the ground up. This would replace the closed-ring rule.
- Cannons and soldiers stand on the walls, so a lost wall costs firepower. Otherwise rebuilding only gives the enemy more bricks to score.
- Mode names "Brick race" and "Castle duel" are Claude's.
- Brick race: each player shoots their own identical castle, no rebuilding, most bricks wins.
- Castle duel is not scored by bricks. You lose if your wall still has a gap through to your castle when the rebuild timer ends.
- Build Brick race first: Castle duel needs the same shooting and crumbling, plus rebuilding.
- Chunky, slightly cartoony look.
- First step: a throwaway shooting test with one cannon, one castle, 30 seconds and a brick counter. The current game stays as it is.

**Decided by the owner later on 2027-01-01** (these replace anything above that differs)
- The brick numbers they gave were only to paint a picture. Aim for about 80% of the look for 20% of the effort. Testers: the owner's sons.
- Good means: a ball with a real arc that wind can push, a sound that goes up, comes down and crashes, and bricks that crumble, all seen in first person.
- Wind from any side, in your face or at your back. It shifts a little during play.
- A thin line follows each ball and fades right after it lands. No landing marker.
- Rapid fire: you may fire while a ball is in the air.
- Castle duel: pieces can be placed anywhere they fit, so a hole can be patched.
- Castle duel iron: fewer pieces than places to put them, so it is a gamble. Iron stays between rounds. Picking a spot that already has iron gives a buzz (vibration, or a sound if that is hard). Two hits destroy it, even in different rounds.
- The old sounds do not have to be kept.

**Brick race plan, draft, not approved yet.** A fresh reviewer checked it. Claude's numbers:
- Castle 80 m away. Ball speed 32 m/s, about 3 s in the air, peak 12 to 20 m. Strong wind 1 m/s2 (4 m sideways). A slower ball cannot reach the castle against the wind.
- 30 s battles, ready every 2.5 s (about 12 shots), best of 3, ties replayed, same wind for both.
- Collapse: a hit clears 1.5 m; a tower falls when a row has under 75% of its bricks. Up to 200 realistic falling bricks a player.
- Physics to compare in the speed test: Rapier and three-avbd (needs WebGPU, early version, needs a safety check).
- Steps: speed test on the owner's PC, solo shooting test, real build with tests run by GitHub, two players, the sons play.
- Risks: wind may not matter enough; with rapid fire the second shot is blind.

**Castle duel, draft ideas by Claude:** 25 s rebuild seen head-on, a safe line the wall must reach, cannons on flat spots on the wall, 6 iron spots chosen secretly with buttons, 2 iron a round and at most 3 in place, cracked iron shown to both.

**Look:** three stills are in `docs/images/castle-looks` (1 realistic, 2 in-between, 3 cartoon), made by `demos/castle-look`. Claude recommends 2.

**Known flaws in the stills:** the castle looks small at 80 m, and split screen halves the width, so move it closer or make it bigger (then redo the ball speed and wind numbers); the ball's line looks like a narrow loop from behind; the cannon metal and the mountains in 1 and 2 need work. The falling tower was posed by hand. Speed and movement are not tested.

**How the owner wants to work (2027-01-01)**
- Plan first, then pictures to approve, then build. Fresh reviewers check plans and finished steps.
- Claude chooses how tests are enforced: GitHub runs them on every pull request and blocks a failing merge. Not set up yet.
- The owner sends tools and posts from X. Sort each into use it, borrow the idea, or skip it, in plain language. So far only three could help: three-avbd (https://github.com/sbobyn/three-avbd, demo https://github.com/sbobyn/three-voxel-destruction), free textures from Poly Haven, and maybe Blender run by script. The owner does not want to use Blender themselves.

**Owner's decisions (2027-01-02):** the look is 1's rough stone with 2's colours (they first said "1 realistic mixed with the coloring and graphics of 2"). They approved the Brick race plan, including moving the castle closer or making it bigger, and a big castle in the speed test. Bigger castles with turrets, levels and more detail, like the videos, are wanted later.

**Speed test built and run on the owner's PC (2027-01-02, results below):** `demos/speed-test`, given to the owner as a private claude.ai page, not on main.
- Six automatic split-screen scenes: castles of 2,544, 12,130 and 20,438 bricks, with up to 200, 600 or 1,500 realistic falling bricks a player. It ends with a report to copy. No sound, nothing to control.
- The castle is about 73 m away and the big one nearly fills each half. Balls fly 3.2 s. A tower falls when a row has under 70% of its bricks, or under 30% on one side; two or three hits do it.
- Physics alone, in the cloud, one player: slowest 1% of steps 5 ms with 600 bricks falling, 11 ms with 1,500.
- Only Rapier is in the test. three-avbd (MIT, release candidate, needs WebGPU) is left out unless Rapier is too slow.
- Corner shadows (ambient occlusion) drew dark lines on the walls, so they are out.

**Results on the owner's PC:** RTX 4050 laptop graphics, 145 Hz, window 4096x1152 at 1.25 scale (5120x1440 pixels, so each half is 16:9).

| Scene | Frames a second | Slowest 1% | Graphics ms | Physics ms, typical / slowest 1% |
|---|---|---|---|---|
| Small, 200 falling a player | 143.5 | 140.8 | 5.3 | 0.5 / 2.0 |
| Big, 200 | 144.0 | 140.8 | 4.6 | 1.2 / 4.0 |
| Big, 600 | 144.0 | 140.8 | 4.8 | 1.8 / 7.5 |
| Big, 600, sharper shadows and glow | 73.8 | 71.4 | 12.3 | 3.6 / 7.5 |
| Huge, 600 | 144.0 | 140.8 | 5.4 | 2.5 / 8.7 |
| Huge, 1,500 | 111.7 | 47.8 | 4.8 | 5.5 / 15.8 |

- Claude's reading: Rapier is fast enough, so three-avbd is not needed. Falling bricks are the limit, not castle size.
- Claude's proposal, not confirmed: big castle, 600 falling bricks a player, glow and sharper shadows off at first.
- The owner has not said yet how the falling towers looked.

**Owner's feedback after the speed test (2027-01-02), replaces the over-the-cannon view and the 73 m distance:**
- The castle was far too close. They want the far, raised view of their recording of Ancient City Siege, for distance and view only, not for how its balls fly.
- The ball needs much more arc and much longer in the air, so the wind has more effect. Watching it soar is part of the fun.
- They asked for a picture before the build.

**Pictures of the far view:** `docs/images/far-view`, made by `demos/speed-test/far.js` and `far-shot.mjs`. Claude's numbers, not confirmed: camera 36 m up and about 245 m from the front wall, cannon about 165 m from it, 8 s flight, 78 m peak, wind 0.5 m/s2 pushes the ball 16 m (a corner tower is 11 m wide). The castle is 142 m wide, 63 m tall, 32,118 bricks, each 1.8 times bigger than in the speed test. This size has not been speed tested.

**Claude's proposals, not confirmed:** hold-to-zoom spyglass, 60 s rounds, and sliders in the shooting test for distance, time in the air and wind.

**Solo shooting test built and played by the owner (2027-01-02):** `demos/shooting-test`, given to the owner as a private claude.ai page, not on main. The owner asked for it after seeing the far view, with the spyglass, bigger dust, sound and the three sliders.
- Aiming: in still air the ball lands on the crosshair, so the player must allow for the wind. Checked: within about 1 m in still air; wind 5 pushes 16 m at 8 s.
- Sliders: distance 100 to 300 m (starts at 165), time 4 to 14 s (8), wind 0 to 15 (5). The wind turns slowly and gusts. "Copy my numbers" gives the owner's settings.
- Claude's calls, not confirmed: a hit clears 3.7 m, so one or two good hits fell a small tower; reload 2.5 s; 1,000 realistic falling bricks; a marker shows a ball above the picture; no timer or rounds.
- Cannon A and wall explosion A are kept. The flight sound (rises, falls, swells), the collapse rumble and the wind are new. Nobody has listened to them yet.
- Not checked: a real controller, speed on the owner's PC.

**Owner's first numbers (2027-01-02):** distance 230 m, 5 s in the air, wind 5. 23 shots, 2,624 bricks down, 144 frames a second in a 726x890 window. No comment yet on feel, sound or crumbling.
- Not settled: that window is taller than it is wide. At the starting 165 m the castle did not quite fit across it, which may be why they moved back. Full screen shows far more to the sides.
- 5 s goes against their earlier wish for a long flight where wind matters. The ball peaks about 31 m up (78 m at 8 s), lower than the 63 m castle, and wind 5 pushes it 6 m (16 m at 8 s). Wind 13 would give 16 m at 5 s.
- Speed at full screen size is not known yet.

**Owner's latest numbers (2027-01-02, replace the 5 s above):** distance 230 m, 7 s in the air, wind 5, after 46 shots. At 7 s the ball peaks about 60 m up and wind 5 pushes it about 12 m, a little more than a corner tower is wide. They sent 5 s twice before this. The window was still 726x890, so 230 m is not settled for a wide half screen.

**Owner (2027-01-02):** "everything is good for now", 7 seconds seems good. Asked for dust 15% more transparent, and the reaction to balls landing and the flying bricks up 15%. Done in the shooting test: dust 15% thinner; clouds 15% wider; bricks thrown 15% faster, and about 15% more of them a hit (32 to 37 on average). It now starts at 230 m and 7 s.

**Next action:** the owner says yes or no to the two-player split-screen test (Claude's proposal): these numbers to start with, full screen on Start, 60 s rounds, most bricks wins, same wind for both. Still to hear: how a real controller feels.

## Next action for the current game (the new direction above comes first)

The owner plays from https://pnode40.github.io/rampart/ and tests both controllers there. GitHub Pages was turned on by the owner on 2026-12-31 (from main, root folder). Claude checked that day that the link serves the same file as main. It follows main by itself, up to about 10 minutes behind.

The cannon, whistle and wall explosion are all chosen. To change one: `CANNON` and `WALL` in `game/src/soundbank.ts`, `WHISTLE` in `game/src/whistle-voice.ts`, one word each. On 2026-12-31 the owner said to merge these sounds into main.

**Why the owner kept getting an old game (2026-12-31, likely, not seen on their PC):** each session has its own branch, work was announced before it was on main, and attached copies pile up in Downloads. Fix: one web link that follows main, and a version date on the start and pause screens.

After that, still open: the owner plays one match with another person on the 72 x 48 board and answers the pull request 18 questions below: do the four starting shapes feel equally good, and are the trees the right size?

**Owner's answers after playing alone (2026-12-28):** the computer "feels about right" and the new sounds stay. Keep the `computer...` numbers and the sounds as they are.

**Fixed 2026-12-28, found by the owner:** a lone player could get stuck on "Choose your walls". The game listened only to the device that picked single player, so C followed by a controller did nothing, and the arrow keys and Enter never worked. Now a lone player can use any controller and both halves of the keyboard. The mouse does not work on that screen. Branch `claude/quirky-heisenberg-q1mtte`; on main once its pull request is merged.

**Playing alone (2026-12-24, owner's request, "so I can test it when I don't have someone to play with"):**
- This changes the approved design, which left out a computer opponent. Two players stay the main mode.
- Pull requests 16 to 20 are all merged (2026-12-24), and none are open. Checked on main together: `play/rampart.html` is identical to a fresh build, and 168 rules tests and 13 browser tests pass. One long rules test failed once on a busy test machine and passed every time after; it now has a longer time limit.
- Claude read the request as one simple opponent for testing: no difficulty levels, no menus. It makes only moves a player can make, at the same reload and aiming speed.
- How it plays: aims at one stretch of wall, walls in its easiest castle first, then its cannons and other castles, then more land. Code: `game/src/game/computer.ts` and `repair.ts`.
- Strength is the four `computer...` numbers in `game/data/config.json`; higher is easier. At the first, faster numbers it held all 3 castles nearly every round. Now it holds 1 at first and often 2 or 3 later. This was set by computer against computer; no person has played it yet.
- Playing alone tests the controls, look, pace and rebuild panic. It does not tell us whether the match is fair or fun between two people.

**From pull request 18:** The owner plays `play/rampart.html` (pull request 18) and says whether the four starting shapes feel equally good, and whether the trees are the right size. The owner said yes on 2026-12-24 to adapting castle-defense art and sounds with credit (MIT, https://github.com/rupertgermann/castle-defense, commit 24801b3). Its full copyright notice must be in the repo and inside `play/rampart.html`. Another thread is doing the sounds in `game/src/sound.ts`, in its own pull request.

**Owner's answers after playing (2026-12-24):**
- Keep the big board with the winding river. The river is fair but adds little yet; making it strategic comes later, and is out of scope now.
- Closing the corners fully was harder than expected: go back to the original design. Claude reads that as this game's first rule, where walls touching at a corner count as closed. (The arcade original is stricter.)

**Upgrade the owner asked for, in this order, stopping after each to test:**
1. Board and cannonballs: 5 more columns on each side and 10 more rows top and bottom, castles spread out, all on one screen; 2 more seconds of flight, a higher arc and a ground shadow.
2. Terrain: hilly land with each castle on a raised hill, visual only.
3. Castles, walls and cannons: Team 1 warm stone, red roofs, square towers, bronze cannons. Team 2 cool gray stone, blue pointed roofs, round towers, dark iron cannons. Different by shape, not only colour. Original pixel-style art made in code.
- The brief's 48x30 is the old prototype's size; the current board is 44x28. Mock-ups at 1920x1080: 54x48 makes squares about 39% smaller and leaves wide empty sides; 54x36 fills the screen with squares about 19% smaller. Claude recommends 54x36.
- **Owner's choice (2026-12-24):** 48 rows as asked, with more columns so the board fills the screen, plus small random forests. That gives 72 x 48.
- **Part 1 built (2026-12-24):** 72 x 48; ball flight 2.55 s plus 0.03 s a square (was 0.55), a higher arc, bigger balls and darker shadows; corner-touching walls count as closed; the small board is gone from the game and kept only for the tests.
- Claude's calls in part 1, not confirmed: trees are looks only (building on one or hitting it clears it), forests are new every match, and aiming and piece moving run faster (20 squares a second) because squares are smaller. Battle stays 15 s and reload 2.5 s.
- The owner played part 1 and said "this was perfect" (2026-12-24). Claude reads that as: keep the 15 s battle and trees as decoration.
- **Part 2 built (2026-12-24):** each castle stands on a raised hill with a path to its gate. All painted in `game/src/land.ts` on flat ground; no rule changed.
- **Part 3 built (2026-12-24):** Red (Team 1) has warm stone, square towers, red roofs and short bronze cannons on low carriages. Blue (Team 2) has cool grey stone, round towers, pointed blue roofs and long iron cannons on big wheels. Walls match, and are all in `game/src/teams.ts`.
- The owner's four reference images arrived 2026-12-24. They were used for inspiration only. No castle-defense code was needed for the art. The Castle Kit now supplies only trees, rocks and flags; this replaces the earlier "Castle Kit look" decision for castles and walls.
- The owner asked how walls work on cliffs: the cliffs are paint, so walls build on them as on grass. The owner then asked for a clear, visible hill instead of cliffs (2026-12-24), so cliffs and rocky ledges were replaced with smooth grassy hills.
- **Added 2026-12-24, owner's request:** towers on the wall corners, a choice of starting wall shape, different brick sizes for each team, more small castle details, trees in proportion to the walls, and two tower styles (plain with windows and staggered tops, or pointed).
- **Starting walls** (`game/src/game/shapes.ts`): Square, Cross, Wide, Tall. Each has 28 wall squares and 36 squares of land; a test checks it. Not equal: how many cannons fit inside (8, 6, 7, 7) and how wide a front faces the river. Both sides choose from the same four, on a screen before every match.
- Claude's calls, not confirmed: each player also picks the tower style (looks only; Blue starts pointed, Red plain), trees are 15% bigger (a large one is about as tall as a castle), and corner towers are kept low enough that a hole two squares behind still shows.
- The owner's ideas of a turret that can be knocked out and of tower defense elements are thoughts only. The owner said not to build them yet.
- Not checked: speed on the owner's PC, and how it plays between two people.

**Built 2026-12-23, after the owner's notes from more matches** (design: `docs/superpowers/specs/2026-12-23-two-boards-and-new-look-design.md`):
- The owner's notes: the board feels cramped, the outer castles are close and easy to take, shots should fly high like the original (video sent), and the walls look very short.
- The owner asked for "option 1 and option 2". Claude read that as both, to compare, so the game has two boards.
- Both boards have the new look: lower camera, taller walls with battlements, high arcs, a shadow under each ball, a smoke trail, and see-through walls in front of what you are holding.
- Big board (44 x 28, shown first): outer castles further away, and walls touching at a corner count as open. Small board: the old size and corner rule.
- Found: an outer castle takes 8 wall squares wherever it stands, or 12 with the stricter corner rule. Distance alone does not make castles harder to take.
- Merged into main as pull request 15 on 2026-12-24 (UTC).
- Added 2026-12-24: a flat view with no perspective on both boards, like the original (owner's choice). Merged into main as pull request 16 on 2026-12-24.
- Added 2026-12-24: smooth hilly grass and water on both boards, and a winding river on the big board. The owner chose "smooth, winding river" from two mock-ups. Merged in the same pull request.
- Checked on main 2026-12-24: `play/rampart.html` is identical to a fresh build, and 96 rules tests and 11 browser tests pass. Nothing is left over on the old branches from this work.
- The big board is now the same when turned halfway round instead of mirrored, so both sides have equal land. Watch in play: Red's top castle is near the river and Blue's is near the outer edge.
- The small board keeps the straight river on purpose, to compare.
- Not checked: how it plays between two people, real controllers with the X button, and speed on the owner's PC.

**Balance:** asked whether rounds 2 and 3 feel survivable or too harsh, the owner said "Feels about right" (2026-12-23). Keep the current numbers. That was on the small board; the big board's corner rule makes patching harder, so ask again. Claude's worry was arithmetic only: 4 cannons can fire about 24 shots at a starting ring of 28 wall squares. If it comes up later, try a longer reload, a shorter battle or a cap on cannons.

Still to learn from more matches between two people (the owner did not say who played):
- Is the shoot, then patch in a panic, loop fun? The first version exists to answer this.
- Do boards clog up with loose wall pieces?
- Does an early lead decide the match?

All the numbers are in `game/data/config.json`. After a change, run `npm run release` in `game/`.

**Build progress:** all 4 steps of the first version were built on 2026-12-23.
- Step 1, board and controllers: played by the owner with two real Xbox controllers (one Bluetooth, one USB). Open the downloaded file, not a preview: controllers did not work in the preview. Once, the second controller did not join; it did on a later try, cause not known. The join screen shows what each controller sends, in case it happens again.
- Step 2, battle: tested here, and part of the match the owner tried.
- Steps 3 and 4, rebuild and full match: built together because the owner asked for the full match. Tested here, including 24 whole matches of random play. The owner tried it and called the balance about right.
- Plans: `docs/superpowers/plans/`.

## Hits and river (2026-12-29)

The owner asked other people on X for ideas, pasted the answers, and chose four to build. Looks and sound only: the 24-match check came out the same, square for square. Choices: `implementation-notes.md`. Each point is one commit and undoes alone.

- A broken wall flashes white. Ordinary hits no longer shake the screen; only a fire starting or a castle's walls being opened does.
- Hits on the same patch of ground rise in pitch, and the fifth, which starts the fire, thumps deep.
- Ball shadows are wide and faint up high, and small and dark just before landing.
- The river flows. It stands still when paused or when Windows is set to reduce motion.
- **Owner's decision (2026-12-31):** keep all four. The owner gave no notes on feel, sound or speed.
- **Open question:** does taking the shake off ordinary wall hits make them feel lighter or clearer?
- Turned down: freezing the game on each hit, fire that spreads or can be shot out, a slower river, bridges.
- Tested and turned down: 3 cannons for the home castle instead of 2. In 60 computer matches the weaker side won 5 instead of 4, and knockouts before the last round rose from 28 to 37. From round 3 on it had about 4 cannons stuck outside its walls and 1.3 working, so getting cannons back inside is the real problem. Computers only, not people.
- Ideas for later, not started: a few more rebuild seconds for the side that is behind; glow and colour grading.

## Sprint: computer, crosshair, paths, whistle, cannon (2026-12-28)

Built on branch `claude/compassionate-feynman-5hatu5`. **Owner's rule: do not merge to main until they have played it.** Each point is one commit and undoes alone. Choices and trade-offs: `implementation-notes.md`.

- Computer against the accurate shooter, round 3 on: a working cannon in 85% of battles (16% before). Against itself: 100% (77% before). Numbers: `docs/verify/2026-12-28-after-sprint.md`.
- Cost: on 160 other matches the computer lost its last castle early in 59% (15% before).
- Crosshair: the wall you will hit lights up, grass gets a cross, one square per tap, landing marks.
- Dirt paths gone, hills kept. Cannonballs whistle.
- Three cannons to choose from: `play/cannon-sounds.html`. The owner picked A.
- **Owner's decision (2026-12-31):** cannon A, rolling thunder. It was already the one in the game.
- **Owner's decision (2026-12-31):** whistle A, falling shell. It replaces the thin whistle in the game.
- **Owner's decision (2026-12-31):** wall explosion A, powder blast. It replaces the old wall hit.
- **Open question:** is the computer more fun now that it fires back but falls sooner?

**Later, agreed as ideas and not started:**
- Castle shapes become playing styles.
- Choose the starting castle, in random places. Owner's idea: rock paper scissors (X rock, A paper, B scissors), and the winner picks or defers.
- Cannon type comes from the castle (near, middle, far).

**Verify skill (2026-12-28):** `.claude/skills/verify` with tools in `game/tools/verify/`. "Before" numbers: `docs/verify/2026-12-28-before.md`.

## Visual pass (2026-12-28)

- The owner asked for it. Looks only, no rule changed: open ground no longer falls into diagonal stripes (it is flatter, and the castle hills stand out more), cannonballs are shaded round iron with a pale edge, and their smoke trail is bigger and denser.
- Checked: 169 rules tests and 14 browser tests pass. Screenshots used software drawing; not seen on the owner's PC or in motion by a person.
- Left from the critique: tree clumps look copied, and water has little depth.
- Screenshot note: stepping the game with the test hook wipes smoke before the picture, so take effect screenshots during live play.
- Skill pack majidmanzarpour/threejs-game-skills: Claude advised not adding it. It was read in part, not fully safety checked.
- On branch `claude/compassionate-feynman-5hatu5`; on main once its pull request is merged.

## Sound test (2026-12-24)

- **Owner's decision (2026-12-24):** castle-defense (MIT, https://github.com/rupertgermann/castle-defense, commit 24801b3) may be adapted for castle art and sounds, with credit. Castle art belongs to part 3 of the board and art upgrade.
- **Built, and kept by the owner (2026-12-28):** new cannon, wall hit, wall piece, cannon placed, horn, drums and victory sounds. The other sounds are unchanged. No music: it could cover the rebuild countdown.
- Claude's calls, not confirmed: the last-five-seconds tick is louder and the big sounds dip under it, and only a few of the same sound play at once.
- Checked by measuring: nothing distorts, even with 40 shots and hits in 4 seconds. Not checked: how it sounds to a person, or on the owner's speakers.

## Decisions by the owner

**The game**
- Start fresh; `rampartversus.html` is reference only.
- Core: (1) the tension of rebuilding walls before the timer ends, (2) the strategy of choosing which enemy walls to destroy.
- Versus, two players at one shared screen, on a PC monitor, not a TV.
- Stay on three.js in the browser (confirmed 2026-12-23). Roblox was considered out of curiosity and set aside.
- Controls: two gamepads (2026-12-23).
- Look: the Castle Kit (2026-12-23). Kit walls, castles, flags, trees and rocks in grey stone with green trees, plus our own cannons, fire and flying-cube rubble. This replaces the plain-block look in the demo. No Minecraft name, textures or characters.

**Rules**
- Rebuilding stays piece-based. Block-by-block rebuilding was considered and dropped: it removes the awkward-shape pressure.
- Players can turn pieces and move them anywhere on their land, so they can expand the walls and claim more land.
- Loose rubble is cleared before the rebuild starts.
- Fire (owner's idea): hitting the same ground tile 5 times sets it on fire, with no flames before the fifth hit. Burning ground blocks rebuilding for the whole rebuild phase, so each shot is a choice between breaking walls and creating obstacles.
- Cannons are earned per castle walled in (2026-12-23): each cannon phase gives 2 for the home castle and 1 for each other castle, only if there is room. Land size does not earn cannons.
- A cannon outside a closed wall sits out the next battle (2026-12-23). It stays on the board and works again once walled in.
- The game checks that once, when the rebuild timer ends (2026-12-23), so a walled-in cannon fires for the whole next battle even if its wall breaks during it.
- Walls that touch only at corners count as closed (2026-12-23). Since the same day this holds on the small board only; the big board uses the stricter rule. This is the default setting of the switch in build rule 1. The original is stricter, so watch how it feels.
- Reinforced walls are parked, maybe later (2026-12-23). Every reward is a cannon for now.

**Build rules** (from the OpenGame review, confirmed 2026-12-23)
1. Whether corner-touching walls count as closed is one switch, so both versions can be played.
2. Every tuning number (timers, hits to start a fire, cannons earned) lives in one settings file.
3. The grid data is the only truth, and the 3D view just draws it.
4. Every round starts by clearing timers, counters and leftover visuals. Fires are the exception; see the next section.

**First version outline** (approved 2026-12-23, including these calls by Claude)
- Place cannons 10 s, battle 15 s, rebuild 25 s. Three castles per side, the middle one is home.
- You lose with no castle walled in when the rebuild ends; both failing is a draw. After 8 rounds, most castles walled in wins.
- The map edge and water do not count as wall.
- The keyboard works as a backup.
- Built in small playable steps, as a file the owner double-clicks.

## Claude's recommendations, final since the design was approved

The owner approved `docs/first-version-design.md` on 2026-12-23, including these.

- Fires and partial hits last through the cannon phase and clear when the next battle starts, so build rule 4 does not put fires out early.
- One press fires one cannon: the next one ready.
- Cannons cannot be destroyed in this version. In the original's two-player mode they can.
- Fixed-step game loop, round stick deadzone, and letting go of all held buttons when the window loses focus.

## Open questions

- Is the sit-out rule enough to stop a runaway leader, or do we also need a cap on cannons, or best of 3? It may also hurt a player who is already losing. Only test games will show.
- If the home castle is not walled in but another one is, does the home castle still earn its 2 cannons? Claude recommends no, as in the old prototype, and the game is built that way.
- Can boards clog up? Players cannot remove their own walls or cannons, or skip a piece. Watch for it in test games.
- Claude's picks from the demo, not confirmed: one fire covers one tile, and wall hits flash but leave no flame, so a flame always means blocked ground.
- Do smashed Castle Kit walls feel good in motion? The upgrade test shows them; the owner has not said.
- Should there be a limit on fires? The design says no limit.
- Who is the game for: people the owner knows, or strangers? (Decides how much new gameplay is needed beyond the look.)
- Power-ups: how players earn them, and what they do. They must add a choice, not just strength.
- No license chosen for this public repo.
- Old prototype: cannons that are not walled in keep firing. Not known whether that was intended; it does not affect the new game.

## Repo and tests

- `game/` holds the first version of the real game. On 2026-12-23 its 93 rules tests and 11 browser tests passed. `npm run release` inside `game/` rebuilds `play/rampart.html`.
- The owner's local copy is at `$env:USERPROFILE\GitHub\rampart`, managed with GitHub Desktop and kept out of OneDrive.
- `docs/research-handoff.md` (2026-12-24) briefs an outside assistant on research questions and asset scouting. Its asset order and licence filter are Claude's suggestions, not confirmed by the owner. Screen anything it sends back before adding it.
- Six game development skills are in `.claude/skills` (three.js setup, lighting, model loading, game feel, controls, playtesting), in this repo only; move them to an account plugin if a second game project starts. Source and changes: `.claude/skills/THIRD-PARTY.md`.
- `demos/block-siege-test.html` (link: https://claude.ai/artifact/JVHv6PY4cftLs3XEGaqoJJ) and `demos/upgrade-test.html` are throwaway tests. Their code does not carry over.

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

## OpenGame review (2026-12-23)

Reviewed https://github.com/leigest519/OpenGame at commit `c9bea37` (Apache 2.0). Read directly: the README and the grid, tower defense, two-player and debugging material. Not read in full: the command-line program and the platformer and top-down material. Nothing was run, installed or copied into this repo.

**Decision (owner confirmed 2026-12-23): copy no files, do not install it, use the four ideas below.**

- **Why not copy:** the README says it scaffolds three.js, but the only templates in the repo are 2D and built on Phaser. Its grid guide rules out 3D and player-versus-player, and its tower defense guide rules out player-versus-player and changing the ground mid-level. It has no `SKILL.md` files, so nothing drops into `.claude/skills/`.
- **Why not install:** it is a separate AI coding tool that needs its own paid AI key, and it sends usage statistics to an Alibaba Cloud address unless turned off.
- **Idea 1, corner rule as a setting:** its fill function (`agent-test/templates/modules/grid_logic/src/utils.ts`, `floodFill`) can spread in 4 or 8 directions. With 4, walls touching only at corners count as closed. With 8, they leak. Our own version can make this one switch, so the open corner question can be settled by playing both.
- **Idea 2, one settings file:** keep every tuning number (timers, hits to start a fire, cannons earned) in one place.
- **Idea 3, one board:** the grid data is the only truth and the 3D view just draws it.
- **Idea 4, round reset checklist:** clear timers, counters and leftover visuals at the start of each round.

## Godot repo review (2026-12-23)

Reviewed godotengine/godot at commit `1d0a6fe97e8e19781f4915dafa6f745f795ce73e` (version 4.9 dev, MIT license): full file list, plus a direct read of the parts below. It is not a full read of about 14,500 files or a security check. Nothing was copied into this repo.

- **Skills:** none. The repo has no SKILL.md, CLAUDE.md or AGENTS.md files.
- **Worth using as a pattern when we build controls:** `platform/web/js/libs/library_godot_input.js` lines 175-305 (safe gamepad reading, connect and disconnect), `core/input/input.cpp` lines 586-610 (round stick deadzone) and 1706 on (release all held inputs when the window loses focus).
- **Only if a controller has scrambled buttons:** `core/input/godotcontrollerdb.txt` lines 27-52 (browser button layouts).
- **Skip, three.js r187 already ships it:** easing curves (`tween.module.js`), edge smoothing (`SMAAPass.js`), noise (`SimplexNoise.js`).
- **Skip, does not fit:** everything else, unless the project moves from three.js to Godot. The browser and three.js decision stands.
- **Found in the old prototype:** a held key stays held after the page loses focus (tested with a simulated focus loss). It also applies the stick deadzone to each axis separately. Avoid both in the new game.

## Phaser review (2026-12-23)

phaserjs/phaser 4.3.0, commit f23171b, MIT license: nothing copied or installed. Owner confirmed 2026-12-23: stay on three.js, use Phaser for ideas only. Reason: Phaser's 3D feature (World3D) states it has no model loader, so the Castle Kit models would not load directly, and its 33 skills teach Phaser's own commands. Ideas worth borrowing when the real game is built: seeded random pieces so both players can get the same sequence (src/math/random-data-generator/RandomDataGenerator.js), and its written notes on overlapping faces that flicker (skills/world3d/SKILL.md). No walled-in (flood fill) check was found in it. Eight of the 269 mechanics tutorials on phaser.io were read; use them for ideas only, because no license for their text or code was seen on the pages read. Most useful: https://phaser.io/tutorials/game-mechanics/territory-capture (walled-in check), /shuffled-decks (fair piece order), /rubber-banding and /handicaps (helping the player who is behind). Corner rule: a fill that spreads in 4 directions treats walls touching at corners as closed; 8 directions treats them as open.

## Bevy review (2026-12-23)

Bevy is a Rust engine and has no AI skill files. Nothing was copied. Claude recommends taking two things from it: the fixed-step game loop method and the free Kenney crosshairs. The game loop is now in the design; the crosshairs are not confirmed by the owner. Details in docs/rampart-research.md.

Background research and the comparison with the old file: see `docs/rampart-research.md`.
