# Checkpoint

Read this first when resuming work on this repo.

```
=== CHECKPOINT ===
project: rampart-versus-remake
timestamp: 2026-12-22 UTC
Intent: Design a fresh, modern take on Rampart (three.js, in the browser) that keeps the 2D original's simplicity. Still in brainstorming. The real game is not built.
Decisions made: Start fresh; rampartversus.html is reference only. Core = (1) tension of rebuilding walls before the timer ends, (2) strategy of choosing which enemy walls to destroy. Versus, two players at one shared screen. Screen is a PC monitor, not a TV. Rebuilding stays piece-based (block-by-block rebuilding was considered and dropped: it removes the awkward-shape pressure). Blocky 3D look is the leading direction, using our own style (no Minecraft name, textures or characters). Roblox was considered out of curiosity and set aside; browser stays the platform. Fire rule (owner's idea): hitting the same ground tile enough times sets it on fire; burning ground blocks rebuilding and stays lit for the whole rebuild phase, so each shot is a choice between breaking walls and creating obstacles. Loose rubble is cleared before the rebuild starts. Proposed by Claude, not yet confirmed: two gamepads plus keyboard fallback, angled top-down camera, rules kept separate from visuals and input.
Current step: Owner is trying version 3 of the throwaway test, demos/block-siege-test.html (link: https://claude.ai/artifact/JVHv6PY4cftLs3XEGaqoJJ). It now has a battle phase and a rebuild phase, half the smoke and half the rubble of version 2, and the fire rule. Its code does not carry over to the game. Claude's picks in the demo, not confirmed by the owner: 3 hits to light a tile, one tile per fire, fires and partial hits reset when the next battle starts, walls touching only at corners count as closed.
Open questions: How many hits should light a tile (demo uses 3)? It depends on how many shots a player gets per battle, which is not decided. Should there be a limit on fires, so a player cannot ring a castle with them? Who is the game for: people the owner knows, or strangers? (Decides how much new gameplay is needed beyond the look.) Power-ups: how players earn them, and what they do (must add a choice, not just strength). Platform, controls and camera still unconfirmed. Possible bug in old file: unenclosed cannons keep firing until the end of BUILD; unverified whether intentional. No design doc written yet.
Next action: Owner tries the fire rule and says whether 3 hits feels too cheap, too expensive or right.
=== END CHECKPOINT ===
```

Background research and the comparison with the old file: see `docs/rampart-research.md`.
