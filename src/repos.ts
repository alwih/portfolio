// Repository cards with each repo's language share, plus an overall summary in which every
// repo with code counts equally (UiPath repos only on their own cards). The build writes the
// same markup into index.html with no colours (static-content.ts); these functions replace it,
// box for box.
import type { Repo } from './github';
import { percentText, repoMetaTexts, repoShares, safeUrl, type Share } from './shares';
import { UIPATH, uipathLogo } from './uipath';

const FALLBACK_COLOR = 'var(--color-muted)'; // a language GitHub has no colour for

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
      el('span', 'share-percent', percentText(share)),
    );
    list.append(item);
  }
  wrap.append(bar, list);
  return wrap;
}

/** A click anywhere on a card opens its repo, as the name link would: the main button in the
 * same tab, the middle button (auxclick) or Ctrl/Cmd in a new tab. Not on a link (it acts
 * itself), not when the click ends a text selection, not with Shift or Alt. The name stays the
 * card's one link for the keyboard and screen readers. */
function openFromCard(event: MouseEvent, link: HTMLAnchorElement): void {
  if (event.button > 1 || event.shiftKey || event.altKey) return;
  if (event.target instanceof Element && event.target.closest('a')) return;
  if (getSelection()?.toString()) return;
  if (event.button === 1 || event.ctrlKey || event.metaKey) window.open(link.href, '_blank', 'noopener');
  else link.click();
}

export function renderRepos(list: HTMLElement, repos: Repo[]): void {
  list.replaceChildren(
    ...repos.map((repo) => {
      const card = el('li', 'repo');
      const title = el('h3');
      const link = el('a', undefined, repo.name);
      link.href = safeUrl(repo.url);
      title.append(link);

      const meta = el('p', 'repo-meta muted');
      meta.append(...repoMetaTexts(repo).map((text) => el('span', undefined, text)));

      card.addEventListener('click', (event) => openFromCard(event, link));
      card.addEventListener('auxclick', (event) => openFromCard(event, link));

      card.append(title);
      if (repo.description) card.append(el('p', 'repo-description', repo.description));
      card.append(meta, renderShares(repoShares(repo)));
      return card;
    }),
  );
}
