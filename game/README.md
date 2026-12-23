# Game project

The starting point for the real game. Right now it is only the starter: a title screen, a block you move with the arrow keys, pause (P) and mute (M). No Rampart rules yet.

## Where things go

| File or folder | What it is |
|---|---|
| `src/game/rules.ts` | The rules, with no graphics in them, so they can be tested |
| `src/main.ts` | Screen, keys, sound and drawing (three.js) |
| `src/hook.ts` | Lets the tests drive the game |
| `data/config.json` | Numbers to tune, such as speed |
| `tests/` | `unit/` tests the rules; `integration/` plays the built page in a browser |

## Commands (for Claude, or anyone with Node.js 22.12 or later)

Run these inside `game/`:

- `npm ci --ignore-scripts` installs the exact package versions.
- `npm run test:unit` tests the rules.
- `npm run test:e2e` builds the single file, then plays it in a browser. Set `PAGE_SHOT_BROWSER` to a Chrome path if Playwright's own browser is not installed.
- `npm run build:single` makes `dist-single/index.html`, one file that opens by double-click with no internet.

Do not run the dev server with `--host`; it opens it to the network.

## Where this came from

Claude Code Game Studios 1.3.0, commit `abc0de79d6ceb0b5d7aa693945849b3937afbe6a`, MIT license (`LICENSE-claude-code-game-studios.txt`): https://github.com/Donchitos/Claude-Code-Game-Studios. It is the web scaffold plus the three.js starter.

Changes: Vite 8.3.4 to 8.3.8 (fixes GHSA-p4f5-76q4-ffq7), three.js 0.186.1 to 0.187.0 with matching types, the title, the package name, and `playwright.config.ts` no longer looks for a helper script we did not copy.
