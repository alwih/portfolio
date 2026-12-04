// "Dark theme" toggle: a saved choice wins over the OS preference.
const root = document.documentElement;
const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');

const isDark = () => (root.dataset.mode ? root.dataset.mode === 'dark' : prefersDark.matches);

export function setUpThemeToggle(button: HTMLButtonElement): void {
  const sync = () => button.setAttribute('aria-pressed', String(isDark()));
  sync();
  prefersDark.addEventListener('change', sync);
  // The mode is read when the change runs (not on click), so a second click during the
  // cross-fade still flips it back.
  const toggle = () => {
    const mode = isDark() ? 'light' : 'dark';
    root.dataset.mode = mode;
    try {
      localStorage.setItem('theme', mode);
    } catch {
      // Storage blocked: the choice lasts for this page view only.
    }
    sync();
  };
  button.addEventListener('click', () => {
    // Cross-fade the page between themes where view transitions exist; elsewhere it switches at once.
    if (document.startViewTransition) document.startViewTransition(toggle);
    else toggle();
  });
}
