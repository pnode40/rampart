# Game project

The first version of the real game: two players, or one against the computer, place cannons, battle for 15 seconds, rebuild for 25, and repeat until someone has no castle walled in or 8 rounds are over.

## Where things go

| File or folder | What it is |
|---|---|
| `src/game/board.ts` | The board and the walled-in rule. A small second board is kept for the tests |
| `src/game/shapes.ts` | The starting walls players choose from, drawn as text, and where corner towers stand |
| `src/game/match.ts` | Rounds and phases, cannons earned, and who wins |
| `src/game/battle.ts` | Aiming, firing, breaking walls and starting fires |
| `src/game/rebuild.ts`, `src/game/pieces.ts` | Moving, turning and placing the 12 wall pieces |
| `src/game/computer.ts` | The computer opponent for playing alone. It asks for the same moves a player can make |
| `src/game/repair.ts` | Works out the fewest wall squares still needed to close a wall, for the computer |
| `src/game/rng.ts` | Repeatable random numbers, for the wall pieces |
| `src/input.ts` | Controllers and keyboard |
| `src/view.ts`, `src/models.ts` | Drawing (three.js), and the Castle Kit trees, rocks and flags |
| `src/teams.ts` | Each side's castles, walls and cannons, built and painted in code |
| `src/land.ts` | Painting the hilly grass, and the river that flows over it (looks only) |
| `src/forest.ts` | Random small groups of trees (looks only) |
| `src/arc.ts` | How high a cannonball is drawn, and the shadow under it |
| `src/effects.ts` | Rubble, smoke and flames |
| `src/hud.ts`, `index.html` | The words on screen |
| `src/sound.ts` | Sounds, made in code |
| `src/whistle.ts` | Which cannonballs whistle, and how high |
| `src/whistle-voice.ts` | What a whistle sounds like. `WHISTLE` picks which one the game uses |
| `whistle-sounds.html`, `src/whistle-sounds.ts` | The page for choosing a whistle. `npm run release:whistles` builds `play/whistle-sounds.html` |
| `wall-sounds.html`, `src/wall-sounds.ts` | The page for choosing a wall explosion. `npm run release:walls` builds `play/wall-sounds.html`. `WALL` in `src/soundbank.ts` picks the one in the game |
| `src/volley.ts` | Six shots for those two pages, timed as in a match |
| `src/soundbank.ts` | The big sounds (cannon, walls, horn, drums, victory), adapted from castle-defense. `CANNON` picks which cannon the game uses |
| `cannon-sounds.html`, `src/cannon-sounds.ts` | The page for choosing a cannon. `npm run release:sounds` builds `play/cannon-sounds.html` |
| `src/main.ts` | Joining, pausing and the game loop |
| `src/hook.ts` | Lets the tests drive the game |
| `data/config.json` | Every number to tune, such as the timer. Higher `computer...` numbers make the computer easier to beat. `cornersCountAsClosed` decides whether walls touching only at a corner count as closed |
| `tools/verify/` | Plays whole matches unattended, for checking changes. The game never loads it. How to use it: `.claude/skills/verify/SKILL.md` |
| `tests/` | `unit/` tests the rules and input; `integration/` plays the built page in a browser |

Nothing in `src/game/` may use the browser, so the rules can be tested on their own.

## Commands (for Claude, or anyone with Node.js 22.12 or later)

Run these inside `game/`:

- `npm ci --ignore-scripts` installs the exact package versions.
- `npm run test:unit` tests the rules.
- `npm run test:e2e` builds the single file, then plays it in a browser. Set `PAGE_SHOT_BROWSER` to a Chrome path if Playwright's own browser is not installed.
- `npm run build:single` makes `dist-single/index.html`, one file that opens by double-click with no internet.
- `npm run release` does the same and saves it as `play/rampart.html`, the file the owner plays.

Do not run the dev server with `--host`; it opens it to the network.

## Where this came from

Claude Code Game Studios 1.3.0, commit `abc0de79d6ceb0b5d7aa693945849b3937afbe6a`, MIT license (`LICENSE-claude-code-game-studios.txt`): https://github.com/Donchitos/Claude-Code-Game-Studios. It is the web scaffold plus the three.js starter.

Changes: Vite 8.3.4 to 8.3.8 (fixes GHSA-p4f5-76q4-ffq7), three.js 0.186.1 to 0.187.0 with matching types, the title, the package name, and `playwright.config.ts` no longer looks for a helper script we did not copy.

`src/soundbank.ts` is adapted from castle-defense, commit `24801b386a81c0bfc5a7ad38c99cf7615e4127f8`, MIT license (`LICENSE-castle-defense.txt`): https://github.com/rupertgermann/castle-defense. The license must stay in the played file too, so it is at the top of `index.html`; do not remove it.
