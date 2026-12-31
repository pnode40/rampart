// npm run build        -> dist/: the folder build, for shipping (itch.io, a website)
// npm run build:single -> dist-single/index.html: one file with everything
//                         inlined, which every check opens from disk
// Vitest reads the test block; Playwright has its own config.
import { execFileSync } from 'node:child_process';
import { defineConfig } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** When the game's own files last changed, for the start screen. Files not committed yet count as changed now. */
function changed(): string {
  const git = (...args: string[]): string => execFileSync('git', [...args, '--', 'src', 'data', 'index.html', 'package-lock.json', '../assets'], { encoding: 'utf8', cwd: import.meta.dirname }).trim();
  try { if (!git('status', '--porcelain')) return new Date(git('log', '-1', '--format=%cI')).toISOString(); } catch { /* no git here: use the time of the build */ }
  return new Date().toISOString();
}

export default defineConfig(({ mode }) => ({
  // Relative paths, so the build works from any folder, itch.io included.
  base: './',
  define: { __CHANGED__: JSON.stringify(changed()) },
  // Assets are imported in the code (new URL('../assets/x.png', import.meta.url)),
  // so Vite hashes them and the single file inlines them. A public folder would
  // not be inlined, so there is none.
  publicDir: false,
  // The Castle Kit models live in ../assets and are packed into the page.
  assetsInclude: ['**/*.glb'],
  server: { fs: { allow: ['..'] } },
  plugins: mode === 'single' || mode === 'sounds' ? [viteSingleFile()] : [],
  // The game's page only: other pages in the project (one-shots in prototypes/)
  // are not scanned for packages.
  optimizeDeps: { entries: ['index.html'] },
  build: {
    outDir: mode === 'single' ? 'dist-single' : mode === 'sounds' ? 'dist-sounds' : 'dist',
    ...(mode === 'sounds' ? { rollupOptions: { input: 'cannon-sounds.html' } } : {}),
    emptyOutDir: true,
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
  },
}));
