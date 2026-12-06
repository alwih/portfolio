// The numbers and words of the repository section, with no DOM: the page script (repos.ts)
// and the build step that writes them into index.html (static-content.ts) share them.
import type { Repo } from './github';
import { isUiPathRepo, UIPATH } from './uipath.ts';

export interface Share {
  name: string;
  color: string | null;
  percent: number; // one decimal; the shares of one list add up to exactly 100; 0 shows as <0.1%
}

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

export function repoShares(repo: Repo): Share[] {
  if (isUiPathRepo(repo.languages.length, repo.description)) return [{ ...UIPATH, percent: 100 }];
  return toShares(repo.languages.map((l) => ({ name: l.name, color: l.color, weight: l.size })));
}

/** The languages across the repos, each repo with code counting equally. UiPath repos are left
 * out: they hold workflow files, not code (their own cards still show UiPath 100%). */
export function overallShares(repos: Repo[]): Share[] {
  const weights = new Map<string, { color: string | null; weight: number }>();
  for (const repo of repos) {
    if (isUiPathRepo(repo.languages.length, repo.description)) continue;
    for (const share of repoShares(repo)) {
      const entry = weights.get(share.name) ?? { color: share.color, weight: 0 };
      entry.weight += share.percent;
      weights.set(share.name, entry);
    }
  }
  return toShares([...weights].map(([name, { color, weight }]) => ({ name, color, weight })));
}

/** Only web links reach the page: a URL in the data that is not http(s) becomes an inert "#". */
export const safeUrl = (url: string) => (/^https?:\/\//i.test(url) ? url : '#');

export const percentText = (share: Share) => (share.percent > 0 ? `${share.percent.toFixed(1)}%` : '<0.1%');

/** The meta line of a repository card: when it was last pushed, and its stars if any. */
export function repoMetaTexts(repo: Repo): string[] {
  const texts = [`Updated ${dateFormat.format(new Date(repo.pushedAt))}`];
  if (repo.stars > 0) texts.push(`${repo.stars} star${repo.stars === 1 ? '' : 's'}`);
  return texts;
}

export const totalText = (total: number) => total.toLocaleString('en-US');

export const dataNoteText = (source: string, generatedAt: string) => {
  const updated = new Date(generatedAt).toLocaleDateString('en-US', { dateStyle: 'medium' });
  return source === 'github'
    ? `GitHub data updated ${updated}.`
    : 'Showing sample data: the real GitHub data is fetched when the site is deployed.';
};
