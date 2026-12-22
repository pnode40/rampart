# Checkpoint

Read this first when resuming work on this repo.

```
=== CHECKPOINT ===
project: rampart-versus-remake
timestamp: 2026-12-22 UTC
Intent: Design a fresh, modern take on Rampart (three.js, in the browser) that keeps the 2D original's simplicity. Still in brainstorming. The real game is not built.
Decisions made: Start fresh; rampartversus.html is reference only. Core = (1) tension of rebuilding walls before the timer ends, (2) strategy of choosing which enemy walls to destroy. Versus, two players at one shared screen. Screen is a PC monitor, not a TV. Rebuilding stays piece-based (block-by-block rebuilding was considered and dropped: it removes the awkward-shape pressure). Blocky 3D look is the leading direction, using our own style (no Minecraft name, textures or characters). Roblox was considered out of curiosity and set aside; browser stays the platform. Fire rule (owner's idea): hitting the same ground tile 5 times sets it on fire, with no flames shown before the fifth hit; burning ground blocks rebuilding and stays lit for the whole rebuild phase, so each shot is a choice between breaking walls and creating obstacles. Loose rubble is cleared before the rebuild starts. Players can turn pieces and move them anywhere on their land, so they can expand the walls and claim more land. Players gain more cannons as the game goes on, like the original. Proposed by Claude, not yet confirmed: two gamepads plus keyboard fallback, angled top-down camera, rules kept separate from visuals and input.
Current step: Owner is trying version 4 of the throwaway test, demos/block-siege-test.html (link: https://claude.ai/artifact/JVHv6PY4cftLs3XEGaqoJJ). It has a battle phase and a rebuild phase, the 5-hit fire rule, and pieces that can be dragged. Claiming land and earning cannons are not in the demo. Its code does not carry over to the game. Claude's picks in the demo, not confirmed by the owner: one tile per fire, fires and partial hits reset when the next battle starts, walls touching only at corners count as closed, wall hits flash but leave no flame (so a flame always means blocked ground).
Open questions: How do players earn more cannons: per castle enclosed (the original: 2 for home, 1 per other castle, only if there is room), or by amount of land? How do we stop the leader running away with it, since more cannons means more shots and more fires? Should there be a limit on fires? Who is the game for: people the owner knows, or strangers? (Decides how much new gameplay is needed beyond the look.) Power-ups: how players earn them, and what they do (must add a choice, not just strength). Platform, controls and camera still unconfirmed. Possible bug in old file: unenclosed cannons keep firing until the end of BUILD; unverified whether intentional. No design doc written yet.
Next action: Owner decides how players earn more cannons (Claude recommends per castle captured, like the original). Also waiting on a yes or no: let players tap the piece itself to drop it, since the Place piece button was easy to miss.
=== END CHECKPOINT ===
```

Background research and the comparison with the old file: see `docs/rampart-research.md`.
