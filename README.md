# Alwi Hassan · Portfolio

Personal portfolio of Alwi Hassan, QA Engineer (manual and automation testing).

**Live site:** https://alwih.github.io/portfolio/

## Features

- **Profile**: photo from GitHub, name, headline and a short about text, on a navy field that
  opens the page.
- **Contribution calendar**: the last year of GitHub contributions as amber dots on the same
  field. Hover or focus a day to see how many contributions it has; arrow keys, Home and End move
  between days like any data grid. Days grow with the screen; on a phone the grid scrolls sideways
  and opens at the latest weeks. *(3D bars come in phase 3.)*
- **Repositories**: every public repo with its description, last update, stars (when there are
  any) and the share of each language in percent (one decimal, adds up to 100). UiPath projects,
  which GitHub counts no code language for, show as UiPath 100% with the UiPath logo. A summary
  shows the languages across all repos, each repo counting equally.
- **Contact**: email, LinkedIn and GitHub.
- **Light and dark theme**: follows the device setting; the "Dark theme" button overrides it and
  the choice is remembered on that device.
- **Fresh data**: the site is rebuilt every day, so the calendar and repo list stay current. The
  footer says when the data was fetched.

## Tech stack

| Part | Choice |
|---|---|
| Build | Vite 8 + TypeScript 7, no UI framework |
| Type | Gloock (display) and Figtree (body), self-hosted, SIL Open Font License |
| 3D | Three.js (WebGL), from phase 3 |
| Data | GitHub GraphQL API, read at build time and bundled; the page makes no GitHub requests |
| Hosting | GitHub Pages, deployed by GitHub Actions |

Dependencies are pinned to exact versions and checked with `npm audit` (0 vulnerabilities)
before every release. Workflow actions are pinned by commit SHA.

## Run it locally

Needs Node.js 22.12 or newer (`.nvmrc` says 24).

```bash
npm ci
npm run dev        # http://localhost:5173/portfolio/
```

Without a token the page uses sample data (`scripts/fixtures/github.sample.json`: the real public
repo list with a made-up calendar), and the footer says so. To see your real data, export a
GitHub token in your own shell before `npm run dev`; a fine-grained token with no extra
permissions is enough for public data. Never commit it.

Other scripts:

```bash
npm run build      # fetch data, type check, build into dist/
npm run preview    # serve dist/ at http://localhost:4173/portfolio/
npm run typecheck
```

## Deploy

`.github/workflows/deploy.yml` builds and deploys on every push to `master`, once a day, and on
demand (Actions → Deploy to GitHub Pages → Run workflow). The build step gets the job's own
`GITHUB_TOKEN` to read public GitHub data; in CI a missing token fails the build instead of
publishing sample data.

One-time setup: repository **Settings → Pages → Source: GitHub Actions**.

GitHub pauses scheduled workflows in a repository with no activity for 60 days; run the workflow
by hand to start it again.

## Project structure

```
index.html                 page markup: profile, about, sections, contact
src/
  main.ts                  fills the sections from the GitHub data
  github.ts                types for the data and the build-time import
  calendar.ts              contribution grid, keyboard moves, tooltip
  repos.ts                 repo cards, language shares, overall summary
  uipath.ts                UiPath logo and the rule for UiPath repos
  theme.ts                 light/dark toggle
  style.css                design tokens (colour, type, space) and layout
  fonts/                   Gloock and Figtree woff2 files with their licences
public/
  theme-boot.js            applies the saved theme before the first paint
scripts/
  fetch-github.mjs         GraphQL query -> src/data/github.json (git-ignored)
  fixtures/github.sample.json
.github/workflows/deploy.yml
```

## Progress

| Phase | What | Branch | Status |
|---|---|---|---|
| 0 | Repository setup: `.gitignore`, README | `master` | Done |
| 1 | All features with a plain look, deploy to GitHub Pages | `feat/initial-site` | Done |
| 2 | Visual design: type, colour, layout, light and dark theme | `feat/visual-design` | Done |
| 3 | 3D contribution chart with hover detail | `feat/contributions-3d` | Next |
| 4 | Motion and micro-interactions | `feat/motion` | Planned |
| 5 | Accessibility, performance and security review | `chore/quality-audit` | Planned |
