import { defineConfig, type Plugin } from 'vite';
import github from './src/data/github.json' with { type: 'json' };
import { fillStaticContent } from './src/static-content.ts';

// Content Security Policy of the built pages. GitHub Pages sends no custom headers, so it is a
// <meta> tag, where frame-ancestors and reporting do not work. Only the GitHub avatar comes
// from another origin; no inline script or style, no HTML sinks (Trusted Types with no policy).
const CSP = [
  "default-src 'self'",
  "img-src 'self' https://avatars.githubusercontent.com",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "require-trusted-types-for 'script'",
  "trusted-types 'none'",
].join('; ');

// Build only: the dev server injects inline styles for hot reload.
const cspMeta: Plugin = {
  name: 'csp-meta',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
  ],
};

// Writes the GitHub numbers and the repository list into index.html, so the page reads with
// scripting off. The data is a config dependency: the dev server restarts when it changes.
const staticContent: Plugin = {
  name: 'static-content',
  transformIndexHtml: {
    order: 'pre',
    handler(html, ctx) {
      if (!/(^|\/)index\.html$/.test(ctx.filename)) return html; // not 404.html
      return fillStaticContent(html, github);
    },
  },
};

// Served as a GitHub Pages project page: https://alwih.github.io/portfolio/
export default defineConfig({
  base: '/portfolio/',
  plugins: [staticContent, cspMeta],
  build: {
    // three.js is one lazy chunk (about 560 kB, 140 kB gzipped) loaded only for the 3D view.
    chunkSizeWarningLimit: 600,
    // Never turn a small asset into a data: URL, which the CSP does not allow.
    assetsInlineLimit: 0,
    // 404.html: the page GitHub Pages serves for a missing address.
    rolldownOptions: { input: ['index.html', '404.html'] },
  },
});
