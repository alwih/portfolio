// Repository cards with each repo's language share, plus an overall summary in which
// every repo with language data counts equally.
import type { Repo } from './github';
import { isUiPathRepo, UIPATH, uipathLogo } from './uipath';

export interface Share {
  name: string;
  color: string | null;
  percent: number; // one decimal; the shares of one list add up to exactly 100; 0 shows as <0.1%
}

const FALLBACK_COLOR = 'var(--color-muted)'; // a language GitHub has no colour for
const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/** Turns weights into percentages with one decimal that add up to 100 (largest remainder). */
function toShares(items: { name: string; color: string | null; weight: number }[]): Share[] {
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  if (total === 0) return [];
  const exact = items.map((item) => ({ ...item, tenths: (item.weight / total) * 1000 }));
  const floored = exact.map((item) => Math.floor(item.tenths));
  let left = 1000 - floored.reduce((sum, n) => sum + n, 0);
  const byRemainder = exact
    .map((item, i) => ({ i, remainder: item.tenths - (floored[i] ?? 0) }))
    .sort((a, b) => b.remainder - a.remainder);
  for (const { i } of byRemainder) {
    if (left-- <= 0) break;
    floored[i] = (floored[i] ?? 0) + 1;
  }
  return exact
    .map((item, i) => ({ name: item.name, color: item.color, percent: (floored[i] ?? 0) / 10 }))
    .sort((a, b) => b.percent - a.percent);
}

function repoShares(repo: Repo): Share[] {
  if (isUiPathRepo(repo.languages.length, repo.description)) return [{ ...UIPATH, percent: 100 }];
  return toShares(repo.languages.map((l) => ({ name: l.name, color: l.color, weight: l.size })));
}

export function overallShares(repos: Repo[]): Share[] {
  const weights = new Map<string, { color: string | null; weight: number }>();
  for (const repo of repos) {
    for (const share of repoShares(repo)) {
      const entry = weights.get(share.name) ?? { color: share.color, weight: 0 };
      entry.weight += share.percent;
      weights.set(share.name, entry);
    }
  }
  return toShares([...weights].map(([name, { color, weight }]) => ({ name, color, weight })));
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** A stacked bar (decorative) and a list that carries the same numbers as text. */
export function renderShares(shares: Share[]): HTMLElement {
  const wrap = el('div', 'shares');
  if (shares.length === 0) {
    wrap.append(el('p', 'muted', 'No language data'));
    return wrap;
  }
  const bar = el('div', 'share-bar');
  bar.setAttribute('aria-hidden', 'true');
  const list = el('ul', 'share-list');
  for (const share of shares) {
    const color = share.color ?? FALLBACK_COLOR;
    const segment = el('span', 'share-segment');
    segment.style.flexGrow = String(share.percent);
    segment.style.backgroundColor = color;
    bar.append(segment);

    const item = el('li');
    const dot = el('span', 'share-dot');
    dot.style.backgroundColor = color;
    item.append(
      share.name === UIPATH.name ? uipathLogo() : dot,
      el('span', 'share-name', share.name),
      el('span', 'share-percent', share.percent > 0 ? `${share.percent.toFixed(1)}%` : '<0.1%'),
    );
    list.append(item);
  }
  wrap.append(bar, list);
  return wrap;
}

export function renderRepos(list: HTMLElement, repos: Repo[]): void {
  for (const repo of repos) {
    const card = el('li', 'repo');
    const title = el('h3');
    const link = el('a', undefined, repo.name);
    link.href = repo.url;
    title.append(link);

    const meta = el('p', 'repo-meta muted');
    meta.append(el('span', undefined, `Updated ${dateFormat.format(new Date(repo.pushedAt))}`));
    if (repo.stars > 0) meta.append(el('span', undefined, `${repo.stars} star${repo.stars === 1 ? '' : 's'}`));

    card.append(title);
    if (repo.description) card.append(el('p', 'repo-description', repo.description));
    card.append(meta, renderShares(repoShares(repo)));
    list.append(card);
  }
}
