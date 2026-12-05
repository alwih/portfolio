# Alwi Hassan · Portfolio

Personal portfolio of Alwi Hassan, QA Engineer (manual and automation testing).

**Live site:** https://alwih.github.io/portfolio/

## Features

- **Profile**: photo from GitHub, name, headline and a short about text, on a navy field that
  opens the page. The **Talk with Me** button scrolls down to the contact links.
- **Contribution calendar in 3D**: the last year of GitHub contributions as 3D bars on the same
  field, one bar per day, taller for busier days. Hover a bar (or tap it on a phone) to see how
  many contributions that day has; drag with a mouse to tilt and turn it a little. The button
  under the chart names the other view (**2D view** or **3D view**) and switches to it: a flat
  grid of amber dots, or the bars. The grid is also the keyboard and screen-reader path: Tab to
  it and use the arrow keys, Home and End; in 3D the focused day's bar lights up.
  Phones show the grid only (the whole year in 3D is too small to read or tap there), and so do
  browsers without WebGL2; three.js is then never downloaded. Wider touch screens start on the
  grid, with bigger days for fingers, and can switch to 3D.
- **Repositories**: every public repo with its description, last update, stars (when there are
  any) and the share of each language in percent (one decimal, adds up to 100). UiPath projects,
  which GitHub counts no code language for, show as UiPath 100% with the UiPath logo. A summary
  shows the languages across the repos with code, each counting equally; UiPath projects are left
  out of it.
- **Contact**: email, LinkedIn and GitHub.
- **Light and dark theme**: follows the device setting. The round button at the top switches the
  theme and shows where it goes (a moon on a light page, a sun on a dark one); the choice is
  remembered on that device, and switching back to the device's own theme forgets it, so the page
  follows the device again. The browser bar colour follows the theme in use.
- **Motion**: the name and photo arrive once on load; the first time the 3D chart is on screen
  its bars rise from the floor, week by week, as the year ran; language bars draw in as they
  scroll into view; buttons and links answer hover and press; switching the theme cross-fades
  the page; **Talk with Me** scrolls smoothly to the contact links. With the device's "reduce
  motion" setting on, nothing moves: the page stands as it ends, and colour feedback stays.
- **Fresh data**: the site is rebuilt every day, so the calendar and repo list stay current. The
  footer says when the data was fetched.
- **Small things**: a favicon (nine calendar days), link previews with the photo when the address
  is shared, and a 404 page for any address under `/portfolio/` that does not exist.

## Quality and security

Checked on the built site (`npm run build && npm run preview`) with Lighthouse 13.6:

| | Performance | Accessibility | Best practices | SEO |
|---|---|---|---|---|
| Phone | 97 | 100 | 100 | 100 |
| Desktop | 99 | 100 | 100 | 100 |

- **Content Security Policy** as a `<meta>` tag in the built pages (GitHub Pages sends no custom
  headers): scripts, styles and fonts from the site itself only, images also from
  `avatars.githubusercontent.com`; no plugins, `<base>` or form targets; Trusted Types with no
  policy, so any HTML string written into the page is blocked. Not possible without headers:
  `frame-ancestors` (framing) and violation reports.
- No token or GitHub request in the page: the data is read at build time and bundled.
- Text from GitHub reaches the page as text, never as HTML; the build escapes it where it writes
  it into `index.html`.
- Readable with scripting off: the build writes the contribution total, the repo count, the
  language shares (as text) and the repo cards into `index.html`. The page script replaces them
  with the same markup plus colours, so nothing moves. Only the contribution grid needs scripting;
  without it the section shows the total alone.
- No layout shift when the script runs late: until it fills the grid, the grid (and on wide
  screens the 3D chart's box and its button) keeps its final size. CLS 0 in every Lighthouse run.
- Dependencies pinned to exact versions, `npm audit` at 0; workflow actions pinned by commit SHA.
- Every pull request, Dependabot's too, is type checked, built and audited (`check.yml`).
- Dependabot opens weekly update PRs for npm and the workflow actions; a release must be 7 days
  old first (security updates do not wait).

## Tech stack

| Part | Choice |
|---|---|
| Build | Vite 8 + TypeScript 7, no UI framework |
| Type | Gloock (display) and Figtree (body), self-hosted, SIL Open Font License |
| 3D | Three.js 0.187 (WebGL2), loaded only when the 3D view shows (its own chunk) |
| Data | GitHub GraphQL API, read at build time and bundled; the page makes no GitHub requests |
| Motion | CSS transitions and keyframes, scroll-driven animations (`animation-timeline: view()`), view transitions; no animation library |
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
404.html                   page for a missing address
vite.config.ts             base path, the Content Security Policy, the two pages, the GitHub
                           data written into index.html
src/
  main.ts                  fills the sections from the GitHub data (replaces the build's markup)
  github.ts                types for the data and the build-time import
  calendar.ts              contribution grid, keyboard moves, tooltip
  calendar3d.ts            3D bars (Three.js): colours from tokens, hover/tap, focus marker, rise
  calendar-views.ts        3D/grid switch, WebGL2 check, lazy loading
  repos.ts                 repo cards, language shares, overall summary
  shares.ts                language share maths and card texts, shared by the page and the build
  static-content.ts        the same sections as escaped HTML for index.html (build step)
  uipath.ts                UiPath logo and the rule for UiPath repos
  theme.ts                 light/dark toggle with a cross-fade
  style.css                design tokens (colour, type, space, motion), layout and motion
  fonts/                   Gloock and Figtree woff2 files with their licences
public/
  theme-boot.js            applies the saved theme before the first paint; browser bar colour
  favicon.svg
scripts/
  fetch-github.mjs         GraphQL query -> src/data/github.json (git-ignored)
  fixtures/github.sample.json
.github/workflows/deploy.yml
.github/workflows/check.yml  type check, build and npm audit on every pull request
.github/dependabot.yml
```

## Progress

| Phase | What | Branch | Status |
|---|---|---|---|
| 0 | Repository setup: `.gitignore`, README | `master` | Done |
| 1 | All features with a plain look, deploy to GitHub Pages | `feat/initial-site` | Done |
| 2 | Visual design: type, colour, layout, light and dark theme | `feat/visual-design` | Done |
| 3 | 3D contribution chart with hover detail | `feat/contributions-3d` | Done |
| 4 | Motion and micro-interactions | `feat/motion` | Done |
| 5 | Accessibility, performance and security review | `chore/quality-audit` | Done |
| 5.1 | Content with scripting off (GitHub data in the HTML at build time), no layout shift while the script loads | `feat/static-content` | Done |
| 5.2 | Browser bar colour follows the theme toggle | `fix/theme-color` | Done |
| 6 | Theme icon button, 3D/2D button names the view it opens, new headline, Talk with Me button, UiPath out of the overall language bar | `feat/hero-and-toggles` | Done |
