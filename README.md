# Rampart remake

A new two-player castle game inspired by the 1990 arcade game Rampart. You shoot holes in the other player's walls, then race a timer to patch your own with awkward-shaped pieces.

**Status:** design stage. The real game has not been built yet.

## The idea

- Two players, one shared PC screen, played in the browser.
- Each round has a battle, a timed rebuild, and new cannons.
- As in the original, you must have at least one castle fully walled in when the rebuild timer ends, or you lose.
- A chunky 3D castle look: grey stone walls, blue and red castles, and walls that burst into cubes.
- Our own twist: hit the same patch of ground five times and it catches fire. Nobody can build there during that rebuild.

What is decided and what is still open is in [docs/checkpoint.md](docs/checkpoint.md).

## What is in here

| File or folder | What it is |
|---|---|
| `docs/checkpoint.md` | Where the project stands and the next step. Read this first. |
| `docs/rampart-research.md` | How the original game works, with sources. |
| `demos/block-siege-test.html` | A throwaway test of the 3D look, the fire rule and the rebuild. Not the game. Needs internet. |
| `demos/upgrade-test.html` | A throwaway test of one choice: spend a reward on a cannon or on iron walls. Needs internet. |
| `assets/castle-kit/` | The 3D walls, castles, trees and rocks for the new game. Free models by Kenney. |
| `rampartversus.html` | The older 2D version. Kept for reference only. |
| `.claude/skills/` | Game-making guides for Claude, copied from another project. Credits are in `THIRD-PARTY.md`. |
| `CLAUDE.md` | Instructions Claude reads at the start of each session. |

## Try it

Nothing to install. Double-click either `.html` file and it opens in your browser.

## Get a copy on your PC

1. Install [GitHub Desktop](https://desktop.github.com) and sign in with your GitHub account.
2. Choose **File**, then **Clone repository**, and pick `rampart`.
3. Note the folder it shows as the local path, then choose **Clone**.

To get the latest changes later, open GitHub Desktop and choose **Fetch origin**, then **Pull origin**.

## Rights

No license has been chosen, so the project's own files are not offered for reuse. The guides in `.claude/skills/` keep their original license, included in that folder. The models in `assets/castle-kit/` are by [Kenney](https://www.kenney.nl) and free for anyone to use (CC0). Rampart belongs to its owners; this project uses none of its code, art or sound.
