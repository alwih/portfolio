// Build step: the GitHub numbers and the repository list as HTML, written into index.html by
// the static-content plugin in vite.config.ts, so the page reads with scripting off. The page
// script (main.ts) replaces each part with the same markup plus colours, so nothing moves.
// Every text from the data is escaped; no style attribute (the CSP forbids them), so dots and
// bar segments have no colour here and the empty bar keeps its height.
// vite.config.ts loads this file: its imports (and those of shares.ts) name the .ts file, as
// Vite's native config loader needs.
import type { GitHubData, Repo } from './github';
import { dataNoteText, overallShares, percentText, repoMetaTexts, repoShares, totalText, type Share } from './shares.ts';
import { UIPATH, UIPATH_PATH, UIPATH_VIEWBOX } from './uipath.ts';

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (text: string) => text.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);

/** Only web links into the page: a data URL that is not http(s) becomes an inert "#". */
const safeUrl = (url: string) => (/^https?:\/\//i.test(url) ? url : '#');

const uipathSvg = () =>
  `<svg viewBox="${UIPATH_VIEWBOX}" aria-hidden="true" class="share-logo">` +
  `<path d="${UIPATH_PATH}" fill="${UIPATH.color}"></path></svg>`;

export function sharesHtml(shares: Share[]): string {
  if (shares.length === 0) return '<div class="shares"><p class="muted">No language data</p></div>';
  const items = shares.map(
    (share) =>
      `<li>${share.name === UIPATH.name ? uipathSvg() : '<span class="share-dot"></span>'}` +
      `<span class="share-name">${esc(share.name)}</span>` +
      `<span class="share-percent">${esc(percentText(share))}</span></li>`,
  );
  return `<div class="shares"><div class="share-bar" aria-hidden="true"></div><ul class="share-list">${items.join('')}</ul></div>`;
}

function repoHtml(repo: Repo): string {
  const meta = repoMetaTexts(repo).map((text) => `<span>${esc(text)}</span>`);
  return (
    `<li class="repo"><h3><a href="${esc(safeUrl(repo.url))}">${esc(repo.name)}</a></h3>` +
    (repo.description ? `<p class="repo-description">${esc(repo.description)}</p>` : '') +
    `<p class="repo-meta muted">${meta.join('')}</p>${sharesHtml(repoShares(repo))}</li>`
  );
}

/** Fills each empty target element of index.html; throws when one is missing, so a renamed
 * id fails the build instead of shipping an empty page. */
export function fillStaticContent(html: string, data: GitHubData): string {
  const fills: [string, string][] = [
    ['<span id="contributions-total"></span>', `<span id="contributions-total">${esc(totalText(data.calendar.total))}</span>`],
    ['<span id="repo-count"></span>', `<span id="repo-count">${data.repos.length}</span>`],
    ['<div id="languages-overall"></div>', `<div id="languages-overall">${sharesHtml(overallShares(data.repos))}</div>`],
    ['<ul id="repo-list" class="repo-list"></ul>', `<ul id="repo-list" class="repo-list">${data.repos.map(repoHtml).join('')}</ul>`],
    ['<p id="data-note" class="muted"></p>', `<p id="data-note" class="muted">${esc(dataNoteText(data.source, data.generatedAt))}</p>`],
  ];
  return fills.reduce((out, [target, filled]) => {
    if (out.split(target).length !== 2) throw new Error(`static-content: expected one ${target} in index.html`);
    return out.replace(target, () => filled);
  }, html);
}
