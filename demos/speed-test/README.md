# Siege speed test (throwaway)

Six automatic split-screen scenes, from 2,500 to 20,000 bricks a castle, to learn what the owner's PC can handle. Not a game: nothing is controlled, and there is no sound.

- `castle.js`: bricks, what holds them up, and when a tower falls. Tested by `npm test`.
- `siege.js`: falling bricks (Rapier up to a limit, a cheap sum beyond it), balls, lines and dust.
- `scene.js`: the land, the cannon and the stone of look 1 in the colours of look 2.
- `main.js`: the scenes, the timing and the report.

In a cloud session:

```bash
cd demos/speed-test && npm ci --ignore-scripts && npm test && npx vite build
node physics.mjs                              # the physics alone, no drawing
node shoot.mjs "stage=2&hold=5.6" /tmp/a.png  # a picture of scene 2 at 5.6 seconds
```
