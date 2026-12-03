import { defineConfig } from 'vite';

// Served as a GitHub Pages project page: https://alwih.github.io/portfolio/
export default defineConfig({
  base: '/portfolio/',
  build: {
    // three.js is one lazy chunk (about 560 kB, 140 kB gzipped) loaded only for the 3D view.
    chunkSizeWarningLimit: 600,
  },
});
