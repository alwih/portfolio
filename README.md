# Alwi Hassan · Portfolio

Personal portfolio of Alwi Hassan, QA Engineer (manual and automation testing).

**Live site:** https://alwih.github.io/portfolio/ *(goes live after the first site release)*

## Features

What the site will show:

- **Profile**: photo from GitHub, name, headline and a short about text.
- **Contribution calendar**: the last year of GitHub contributions, first as a 2D grid, then as
  3D bars you can rotate. Hover or focus a day to see how many contributions it has.
- **Repositories**: every public repo with its description, stars, last update and the share of
  each language in percent. UiPath projects show as UiPath with its logo.
- **Contact**: GitHub, LinkedIn and email.

## Tech stack

| Part | Choice |
|---|---|
| Build | Vite + TypeScript, no UI framework |
| 3D | Three.js (WebGL) |
| Data | GitHub GraphQL API, read at build time; the page loads one static JSON file |
| Hosting | GitHub Pages, deployed by GitHub Actions |

Dependencies are pinned to exact versions and checked with `npm audit` before every release.

## Progress

| Phase | What | Branch | Status |
|---|---|---|---|
| 0 | Repository setup: `.gitignore`, README | `master` | Done |
| 1 | All features with a plain look, deploy to GitHub Pages | `feat/initial-site` | Next |
| 2 | Visual design: type, colour, layout, light and dark theme | `feat/visual-design` | Planned |
| 3 | 3D contribution chart with hover detail | `feat/contributions-3d` | Planned |
| 4 | Motion and micro-interactions | `feat/motion` | Planned |
| 5 | Accessibility, performance and security review | `chore/quality-audit` | Planned |
