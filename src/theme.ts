// "Dark theme" toggle: a saved choice wins over the OS preference.
const root = document.documentElement;
const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');

const isDark = () => (root.dataset.mode ? root.dataset.mode === 'dark' : prefersDark.matches);

export function setUpThemeToggle(button: HTMLButtonElement): void {
  const sync = () => button.setAttribute('aria-pressed', String(isDark()));
  sync();
  prefersDark.addEventListener('change', sync);
  button.addEventListener('click', () => {
    const mode = isDark() ? 'light' : 'dark';
    root.dataset.mode = mode;
    try {
      localStorage.setItem('theme', mode);
    } catch {
      // Storage blocked: the choice lasts for this page view only.
    }
    sync();
  });
}
