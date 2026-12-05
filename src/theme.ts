// Theme button: a click switches to the other theme. A choice that differs from the OS setting
// is saved; a click back to the OS setting removes it, so the page follows the OS again (also
// when the OS switches by time of day). The icon and name the button shows come from CSS.
const root = document.documentElement;
const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');

const isDark = () => (root.dataset.mode ? root.dataset.mode === 'dark' : prefersDark.matches);

export function setUpThemeToggle(button: HTMLButtonElement): void {
  // The theme is read when the change runs (not on click), so a second click during the
  // cross-fade still flips it back.
  const toggle = () => {
    const mode = isDark() ? 'light' : 'dark';
    const followOS = (mode === 'dark') === prefersDark.matches;
    if (followOS) delete root.dataset.mode;
    else root.dataset.mode = mode;
    try {
      if (followOS) localStorage.removeItem('theme');
      else localStorage.setItem('theme', mode);
    } catch {
      // Storage blocked: the choice lasts for this page view only.
    }
  };
  button.addEventListener('click', () => {
    // Cross-fade the page between themes where view transitions exist; elsewhere it switches at once.
    if (document.startViewTransition) document.startViewTransition(toggle);
    else toggle();
  });
}
