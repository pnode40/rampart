# Castle look test (throwaway)

Draws the three pictures in `docs/images/castle-looks`. Stills only: not a game, and its speed has not been tested. In a cloud session:

```bash
cd demos/castle-look && npm install --no-save --no-package-lock --ignore-scripts three@0.187.0
node shoot.cjs "$PWD" mid 1920 1080 /tmp/mid.png   # real, mid or toon
```
