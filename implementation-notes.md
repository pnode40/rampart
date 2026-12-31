# Implementation notes: sprint of 2026-12-28

Choices made without asking, because each is easy to undo. Nothing here changes a rule of the game.

## Undoing one point

Each point is its own commit on `claude/compassionate-feynman-5hatu5`. Ask Claude to "undo point 3" and it reverts that commit and rebuilds `play/rampart.html`.

| Point | Commit title |
|---|---|
| 1 | Computer keeps its cannons inside its walls, and a no-room warning |
| 2 | Crosshair: the wall you will hit lights up, no lag, one square per tap |
| 3 | Remove the dirt paths at the castles; the grassy hills stay |
| 4 | Cannonballs whistle: up to the top of the arc, then down |
| 5 | A deep cannon with a long tail, in three versions to choose from |

## 1. Computer

- It weighs a bare castle against a castle with a cannon. It uses the time left, the next piece on show and the odds of the pieces to come. It cannot see further ahead than a player.
- It places cannons in a tight clump by the castle, which is quicker to wall in again.
- With one castle still clear of cannons, it keeps it clear while another cannon works. It is the fallback.
- No setting in `data/config.json` changed: same thinking time, moving speed, reload and misses.
- **The cost:** it now loses its last castle early far more often against the accurate shooter: 59% of 160 other matches, from 15%. Part of that is a stronger shooter, which shares the computer's brain. Keeping the fallback castle clear at all times cuts those losses a lot, but drops working cannons to about 57% of rounds, under the target.
- "No room for a cannon" shows under a side's bar during the rebuild, when at least one castle is walled in and no free 2 x 2 spot is left inside. With no castle walled in, the flashing "Safe castles 0" stays the only warning, because that is what loses the match.

## 2. Crosshair

- Blue's is cyan and Red's is magenta. Neither colour is used elsewhere on the board.
- A wall lights up. Everything else (grass, castles, cannons) gets a cross, because a shot there breaks nothing.
- A ball in the air marks its landing square: a tint and a dot on a wall, a dot elsewhere. A wall stays lit while an earlier ball is on its way to it, so a second shot there can be wasted.
- The light is bigger round towers than round straight walls, and its top shows even behind a tower.
- The ring sits at one height on every wall, so it does not bob as you sweep along a wall with towers.
- A tap moves one square. Held for more than 0.15 seconds, the crosshair glides at the same speed as before. A flick of the stick past about half way also moves one square; held for more than 0.2 seconds it glides. A gentler tilt only glides, slowly, for fine aim, so a worn stick cannot jump whole squares.
- A shot now fires before that instant's movement instead of after it, so it goes to the square that was lit. The difference was at most a third of a square.
- The check that plays the real page now sends Blue's moves in the rules-only copy through the same controller code, because a tap no longer equals a raw stick push. The 24-match test is untouched.

## 4. Whistle

- A volley is everything one side fires within one reload (2.5 seconds). The first three shots whistle.
- Red's whistle is about three notes lower.
- With both sides firing hard, the limit of four leaves about one volley in seven with no whistle.

## 5. Cannon

- You chose A (2026-12-31). To change it, `CANNON` in `game/src/soundbank.ts` is one letter.
- Up to six cannon sounds can overlap (four before), because the tails are longer.

# Implementation notes: hits and river, 2026-12-29

Choices made without asking, on branch `claude/ecstatic-sagan-um0sli`. Each point is its own commit.

| Point | Commit title |
|---|---|
| 1 | Broken walls flash white, and only a fire or an opened castle shakes the screen |
| 2 | Ground hits rise in pitch towards the fire, which starts with a deep thump |
| 3 | Ball shadows tighten and darken as the ball comes down |
| 4 | The river flows |

- **Flash:** at least two pictures and at least 0.06 seconds, so it shows on a slow PC too. It is the size of the wall that stood there. With reduced motion there is none.
- **Shake:** 0.12 squares for a fire (about 3 pixels on a 1920 screen) and 0.2 for a castle whose walls are opened (about 5). It was 0.22 for every wall.
- **Pitch:** the hits climb one octave from the first to the fire. A hit on ground already burning gains nothing and sounds lowest.
- **Loudness:** the first version of the thump peaked at 1.29 at the speakers, which would crackle (over 1). Now a fire alone peaks at about 0.5, and walls, fires and cannons together at about 0.87 (0.88 before this work).
- **River:** the first version was too bright and drew the eye from the balls, so its ripples were toned down. It is drawn by the graphics card, with no added library. Speed on the owner's PC is not checked.

# Implementation notes: whistles to choose from, 2026-12-31

- `play/whistle-sounds.html` has three new whistles and the one in the game. You chose A (2026-12-31), and it is in the game. To change it, `WHISTLE` in `game/src/whistle-voice.ts` is one word.
- A, falling shell: one long falling note, almost silent on the way up. B, rushing air: wind with no note. C, tumbling iron: a low hum that flutters faster as it falls.
- The page plays through the game's own sound code, with the same flight times and the same limit of four whistles at once. Red's is lower in all of them.
- Measured to be about equally loud to the ear, and far from crackling, with cannons and walls on top.

# Implementation notes: explosions to choose from, 2026-12-31

- `play/wall-sounds.html` has three new explosions for a ball breaking a wall, and the one from before. You chose A (2026-12-31), and it is in the game. To change it, `WALL` in `game/src/soundbank.ts` is one word.
- A, powder blast: a sharp crack and a round explosion, then a light patter. B, stone burst: short and hard, with a longer trickle. C, deep boom: heavy and slow, then big pieces sliding.
- Only wall hits change. A hit on open ground keeps its thud that climbs towards the fire, because players use it to hear how close a fire is.
