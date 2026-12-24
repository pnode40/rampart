# Handoff: research and asset scouting for our Rampart-style game

Written 2026-12-24 for an assistant with no background on this project. Everything needed to start is on this page. The repo is public, so the links open without a login.

## 1. Your job

1. **Research:** answer the open design questions in section 7, with sources.
2. **Asset scouting:** find free, properly licensed sounds, models and icons for the gaps in section 6, starting with GitHub.

You are finding and reporting. Please do not write game code, change the repo, or install or run anything you find. Send links and findings; the build assistant (Claude Code) checks them and adds what the owner picks.

The owner is not a programmer. Use plain language, put the recommendation first, and rank the options.

## 2. What we're building

A fresh, modern take on Rampart, the 1990 Atari Games arcade game. Two people share one PC screen, each with a gamepad. You shoot holes in the other player's castle walls, then race a timer to patch your own with awkward, Tetris-like pieces.

The two things that must stay fun:
1. The panic of rebuilding walls before the timer ends.
2. The strategy of choosing which enemy walls to break.

It runs in the browser with three.js, as one HTML file the owner double-clicks. It works with no internet. It aims for the simplicity of the 2D original with a clean 3D look.

**The question this version answers:** is the shoot, then patch in a panic, loop fun between two real people?

## 3. Where it stands

- A full match works from start to winner: joining, placing cannons, battle, rebuild, scoring, rematch.
- The owner has played it with two real Xbox controllers and said the balance feels "about right". That was on the small board, before the big board existed.
- The newest look (flat camera, hilly grass, winding river) is on the branch `claude/quirky-heisenberg-q1mtte`, not yet on `main`. Work there was active on 2026-12-24, so check for newer commits.
- **Next for the owner:** play both boards and decide which to keep, whether patching on the big board is too hard, and whether the winding river is fair to both sides.
- Not checked yet: speed on the owner's PC, and how the big board plays between two people.

**What it looks like now** (big board, newest branch):
- Battle: https://raw.githubusercontent.com/pnode40/rampart/70944db29b33266f9800acf5efc641ceced6e52b/docs/images/2026-12-24-battle.jpg
- Rebuild, with burning ground: https://raw.githubusercontent.com/pnode40/rampart/70944db29b33266f9800acf5efc641ceced6e52b/docs/images/2026-12-24-rebuild.jpg

Look at both before judging whether any art fits.

## 4. How it plays

| Phase | Time | What happens |
|---|---|---|
| Place cannons | 10 s | You get 2 cannons for your home castle and 1 for each other castle you have walled in |
| Battle | 15 s | Both players fire at once. One hit breaks one wall square |
| Rebuild | 25 s | Rubble clears, then both players place wall pieces |
| Check | 3 s | The game shows which castles are walled in, then the next round starts |

**Rules that matter for your research**
- Each side has 3 castles; the middle one is home. You lose if none of yours is walled in when the rebuild ends. If both fail, it's a draw.
- After 8 rounds, most castles walled in wins. Ties go to most walled-in land, then a draw.
- There are 12 piece shapes, 1 to 5 squares each. Both players get the same pieces in the same order.
- Cannons fill 2x2 squares, can't be destroyed, and reload in 2.5 seconds. A cannon that isn't walled in sits out the next battle.
- **Fire is our own rule.** The fifth hit on the same patch of ground sets it alight, and nobody can build there during the next rebuild. So each shot is a choice between breaking walls and creating obstacles.
- The map edge and the river don't count as wall.

**Two boards, being compared**

| | Big | Small |
|---|---|---|
| Size in squares | 44 x 28 | 38 x 22 |
| River | Winding | Straight |
| Walls touching only at a corner | Open (stricter, as in the original) | Closed |

**Already decided, so please don't reopen:** three.js in the browser, two players on one screen, gamepads first, piece-based rebuilding, the Kenney Castle Kit look, no Minecraft names or art. Phaser, Godot, Bevy, OpenGame and Roblox were all looked at and set aside.

**Not in this version:** power-ups, reinforced walls, a computer opponent, online play, more maps.

## 5. What an asset must fit

**Look**
- Low-poly and flat-coloured, to sit beside Kenney's Castle Kit 2.0: grey stone, green trees, blue against red teams.
- Orange is meant to be saved for fire, so a flame always means "you can't build here".
- The camera is flat (no perspective) and looks down steeply, about 53 degrees. **The top of an object matters more than its sides.**
- One square is only about 40 pixels wide on a 1920-wide screen. Clear shapes beat fine detail.

**Technical**

| Item | What we need |
|---|---|
| 3D format | `.glb` or `.gltf` preferred. `.obj` or `.fbx` can be converted, which is extra work |
| 3D compression | None. No Draco, Meshopt or KTX2, because we have no decoders for them |
| Scale | One square is 1 unit, Y is up. A cannon must fit in 2 x 2 units |
| Detail | Our kit models have 28 to 364 triangles. Under about 1,000 for anything that repeats **(suggestion)** |
| Textures | One small shared colour image is ideal, so teams can be recoloured |
| Moving parts | Separate named parts, such as a barrel apart from its carriage |
| Sound | Short one-shots, `.mp3`, `.ogg` or `.wav` |
| Size | Everything is packed inside the one HTML file, now about 0.9 MB. Aim to add under 2 MB in total **(suggestion)** |

**Licence** (our suggested filter; the owner hasn't set a formal policy)
- **Best:** CC0 or public domain.
- **Usable, but flag it:** CC-BY, and MIT when it clearly covers the art. Give the exact credit line needed.
- **Reject:** non-commercial, no-derivatives, share-alike, GPL, "free for personal use", or no licence stated.
- **Reject:** anything taken from Rampart itself, Minecraft or another commercial game.

🔴 **The main trap on GitHub:** a repo's licence often covers only its code. Art and sound inside it may belong to someone else. Trace each file to its original creator and check the licence there. If you can't, mark it "origin unknown" and leave it out of your picks.

GitHub is good for finding things, but creators often publish the official copy elsewhere (kenney.nl, itch.io, OpenGameArt, Freesound). If that copy is better, send that link.

## 6. Assets: what we have and what we want

**Already covered, no need to look:** walls, castles, flags, trees and rocks (Castle Kit, CC0); grass, hills and river (painted in code); aiming rings; cannonballs.

**Wanted, most useful first.** This order is Claude's suggestion, not confirmed by the owner.

| # | Asset | What we have now | What to look for |
|---|---|---|---|
| 1 | **Sound effects** | Simple tones and noise made in code. No sound files at all | See the list below |
| 2 | **Controller button icons** | Plain words such as "shoulder buttons" | Xbox A, X, LB, RB, Start, stick and d-pad, as SVG or PNG, in one matching set |
| 3 | **Broken wall and rubble** | Flying cubes. The Castle Kit has no broken wall | Low-poly stone chunks or a broken wall piece that matches the kit |
| 4 | **Cannon** | Our own, built from boxes and cylinders. The owner chose this, so a new one must be clearly better | Low-poly, readable from above, separate barrel, room for a team-colour band |
| 5 | **Fire and smoke** | Cone flames and cube smoke | A small low-poly flame, or a flat-style flame and smoke image set |
| 6 | **Font** | Whatever Windows provides | A sturdy, readable font with an open licence (SIL OFL) and numbers of equal width |

**Sounds needed, in priority order**
1. Cannon firing (2 or 3 variations, because it repeats constantly)
2. Stone wall breaking (2 or 3 variations)
3. Cannonball hitting dirt
4. Stone piece set down, and a "can't place that" sound
5. Fire catching, and a quiet burning loop
6. Castle made safe (short, rewarding)
7. Last-five-seconds tick
8. Battle start, rebuild start, match won
9. Small ones: turning a piece, placing a cannon, player joined

Music hasn't been discussed. If you find an outstanding CC0 track, mention it, but don't spend time on it.

**Leads to start from.** These came from quick web searches. Nobody has opened or checked the files, so confirm contents and licence yourself.
- **Kenney** (made our Castle Kit, so the style should match): https://kenney.nl/assets
  - Input Prompts is listed as CC0 and covers Xbox controllers: https://kenney.nl/assets/input-prompts
  - Look for a pirate or tower defense kit that includes a cannon, and for impact and interface sound packs.
  - Kenney also has code starter kits on GitHub that bundle CC0 assets. Example: https://github.com/KenneyNL/Starter-Kit-Basic-Scene
- **KayKit Medieval Hexagon Pack**, listed as CC0. One store listing mentions a cannon and a catapult. It also has a GitHub page, which we haven't located: https://kaylousberg.itch.io/kaykit-medieval-hexagon
- **awesome-cc0**, a GitHub list of public domain assets: https://github.com/madjin/awesome-cc0
- **OpenGameArt** (https://opengameart.org) and **Freesound** (https://freesound.org) for sound. Licences vary by file on both.

## 7. Research questions, most useful first

**A. How do similar games stop one player running away with the match?**
Our biggest design risk. Walled-in castles earn cannons, and cannons break more walls. Our only brake is that cannons outside a wall sit out. Look for catch-up rules, cannon caps, handicaps and best-of-3 formats, and whether players liked them. Our brake may also hurt the player who is already behind.

**B. How do they stop boards clogging up with loose wall pieces?**
Our players can't remove their own walls or cannons, or skip a piece.

For A and B, these are worth a look (none reviewed by us yet):
- Battlements, Siege Island, QUADFORT and Castle Chaos
- Open-source Rampart clones: `karlb/castle-combat` (listed as GPL), `BenLorantfy/Rampart` and `fras2560/Rampart` on GitHub. Read them for ideas only. Do not send code from them.

**C. What are the original's real two-player rules?** Our sources disagree or stay silent on these:

| Question | What we have |
|---|---|
| How many hits destroy a cannon in versus? | StrategyWiki says "limited", with no number |
| How many cannons do you start with? | One source says 3, another says 2 |
| Can the screen edge close a wall? | A video summary says yes; StrategyWiki suggests no |
| Do bigger enclosures earn more cannons? | A video summary says yes; other sources say only castles count |
| How long are battle and rebuild in versus? | Not found |
| How many battles are in a versus match? | "A set number", not stated |

Best sources: the arcade operator manual, home version manuals, or footage with timestamps.

**D. How did the SNES and MS-DOS power-ups work?**
Players could turn cannons into power-ups. We'd like the full list, the cost of each, and what players thought. For our game a power-up must add a choice, not just strength.

**E. Is the name a problem?**
Our working title is "Rampart Versus". Find who holds rights to the Rampart name for video games today, from public trademark records if possible. This matters only if the game goes beyond people the owner knows, which isn't decided. Report facts, not legal advice.

## 8. How to report back

**For each asset**

```
Name:
What it's for: (number from section 6)
Direct link to the file or pack:
GitHub link pinned to a commit, if on GitHub:
Original creator, and link to their page:
Licence, and link to where it is stated:
Credit line required: (or "none")
Format, file size, triangle count: (or "not checked")
Fit with the Castle Kit look: good / okay / poor, and why
What I did not check:
```

Give your top 3 per item, best first. Three checked options beat twenty unchecked ones. If nothing good exists, say so.

**For each research answer**
- Start with the answer, then the source link, then how sure you are.
- Say whether you opened the page yourself or only saw a search summary.
- If sources disagree, show both. Don't pick one silently.
- Keep what the source says apart from what you conclude.

**Suggested first delivery:** sounds 1 and 2 (cannon firing, wall breaking), controller icons, and question A.

## 9. Where to read more

Newest versions, on the active branch:
- Checkpoint, with every decision and open question: https://github.com/pnode40/rampart/blob/claude/quirky-heisenberg-q1mtte/docs/checkpoint.md
- The two boards and new look: https://github.com/pnode40/rampart/blob/claude/quirky-heisenberg-q1mtte/docs/superpowers/specs/2026-12-23-two-boards-and-new-look-design.md
- First version design. It describes the small board, but most rules still hold: https://github.com/pnode40/rampart/blob/claude/quirky-heisenberg-q1mtte/docs/first-version-design.md
- The playable file (download it, then double-click): https://github.com/pnode40/rampart/blob/claude/quirky-heisenberg-q1mtte/play/rampart.html

On `main`:
- Research so far, with sources. Read it before starting question C: https://github.com/pnode40/rampart/blob/main/docs/rampart-research.md
- Castle Kit pieces we use, to compare style: https://github.com/pnode40/rampart/tree/main/assets/castle-kit

If the active branch is gone, it was probably merged. Use the same paths on `main`.

Ignore `rampartversus.html` and the `demos` folder. They are an old prototype and throwaway tests.
