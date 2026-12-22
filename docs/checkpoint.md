# Checkpoint

Read this first when resuming work on this repo.

```
=== CHECKPOINT ===
project: rampart-versus-remake
timestamp: 2026-12-22 UTC
Intent: Design a fresh, modern take on Rampart (three.js, in the browser) that keeps the 2D original's simplicity. Still in brainstorming. The real game is not built.
Decisions made: Start fresh; rampartversus.html is reference only. Core = (1) tension of rebuilding walls before the timer ends, (2) strategy of choosing which enemy walls to destroy. Versus, two players at one shared screen. Screen is a PC monitor, not a TV. Rebuilding stays piece-based (block-by-block rebuilding was considered and dropped: it removes the awkward-shape pressure). Blocky 3D look is the leading direction, using our own style (no Minecraft name, textures or characters). Roblox was considered out of curiosity and set aside; browser stays the platform. Proposed by Claude, not yet confirmed: two gamepads plus keyboard fallback, angled top-down camera, rules kept separate from visuals and input.
Current step: Thinking the design through before building more. Owner likes the crumbling blocks in the throwaway look test, demos/block-siege-test.html (private link: https://claude.ai/artifact/JVHv6PY4cftLs3XEGaqoJJ). Version 2 made at the owner's request: rubble pieces are at most half the width of a wall block, and a small fire burns for about 3 seconds where a ball lands (not on water). Its code does not carry over to the game. Seen in testing: after a long barrage, loose rubble covers most of the ground, which would hide the board while rebuilding, so the real game needs to clear or fade it before the rebuild phase.
Open questions: Is fire only a visual effect, or does burning ground block rebuilding for a while? (The 1990 game has craters that block placement, so this would be a twist on an existing idea, not a new one.) Who is the game for: people the owner knows, or strangers? (Decides how much new gameplay is needed beyond the look.) Power-ups: how players earn them, and what they do (must add a choice, not just strength). Platform, controls and camera still unconfirmed. Possible bug in old file: unenclosed cannons keep firing until the end of BUILD; unverified whether intentional. No design doc written yet.
Next action: Owner tries version 2 of the demo and decides whether fire is just for show or blocks rebuilding.
=== END CHECKPOINT ===
```

Background research and the comparison with the old file: see `docs/rampart-research.md`.
