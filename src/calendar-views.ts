// Switches the calendar between the 3D chart and the 2D grid. The 3D chart (and three.js)
// loads only when it is shown, and only in a browser with WebGL2 on a screen 40rem or wider:
// on a phone the whole year in 3D is too small to read or tap, so phones keep the grid.
// Without 3D the button stays hidden and the grid is the only view.
import type { CalendarView } from './calendar';
import type { Day } from './github';

function hasWebGL2(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    // Only a test: hand the context back so it does not hold GPU memory.
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}

export function setUpCalendarViews(
  section: HTMLElement,
  host: HTMLElement,
  table: HTMLTableElement,
  button: HTMLButtonElement,
  weeks: Day[][],
  view: CalendarView,
): void {
  const wide = window.matchMedia('(min-width: 40rem)');
  let chart: ReturnType<typeof load> | null = null;
  let failed = false;
  // WebGL2 is checked once, and only on a wide screen: a GL context costs a phone real time.
  let webgl2: boolean | undefined;
  const can3D = () => !failed && wide.matches && (webgl2 ??= hasWebGL2());

  function load() {
    return import('./calendar3d').then(({ mountCalendar3D }) => mountCalendar3D(host, table, weeks, view));
  }
  const pressed = () => button.getAttribute('aria-pressed') === 'true';

  const show3D = async (on: boolean) => {
    button.setAttribute('aria-pressed', String(on));
    view.hide();
    if (!on) {
      view.setAnchor(null);
      section.classList.remove('is-3d');
      chart?.then((ready) => ready.clearHighlight(), () => {});
      return;
    }
    try {
      const ready = await (chart ??= load());
      if (!pressed()) return; // switched back to the grid while loading
      section.classList.add('is-3d');
      view.setAnchor(ready.anchor);
    } catch {
      // The chunk or WebGL failed: stay on the grid and drop the button, keeping focus on
      // the calendar if it was on the button.
      chart = null;
      failed = true;
      button.setAttribute('aria-pressed', 'false');
      if (document.activeElement === button) table.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
      button.hidden = true;
      section.classList.remove('has-3d');
    }
  };

  button.addEventListener('click', () => show3D(!pressed()));

  // Offer 3D only on wide screens; going narrow (a rotated tablet) returns to the grid.
  const sync = () => {
    const on = can3D();
    button.hidden = !on;
    section.classList.toggle('has-3d', on);
    if (!wide.matches && pressed()) void show3D(false);
  };
  sync();
  wide.addEventListener('change', sync);
  if (!can3D()) return;

  // 3D is the default on wide screens: load it just before the calendar scrolls into view.
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      if (!button.hidden) void show3D(true);
    },
    { rootMargin: '200px' },
  );
  observer.observe(section);
}
