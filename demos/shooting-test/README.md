# Siege shooting test (prototype)

One player aims and fires at the big castle from the far view. Sliders for distance, time in the air and wind; a spyglass; sound. Made to find the numbers that feel right, before two players.

It uses the castle, land and physics in `../speed-test`, and the chosen cannon and wall sounds in `../../game/src/soundbank.ts`.

```bash
cd demos/speed-test && npm ci --ignore-scripts && cd ../shooting-test
node build.mjs            # dist/index.html, one file
node check.mjs aim /tmp   # also far, glass, slow and play: checks and pictures
```
