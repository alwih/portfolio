// Switches the calendar between the 3D chart and the 2D grid. The 3D chart (and three.js)
// loads only when it is shown, and only in a browser with WebGL2; without it the button
// stays hidden and the grid is the only view. 3D is the default on wide screens; on a phone
// the whole year in 3D is too small to read or tap, so the grid comes first there.
import type { CalendarView } from './calendar';
import type { Day } from './github';

function hasWebGL2(): boolean {
  try {
    return document.createElement('canvas').getContext('webgl2') !== null;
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
  if (!hasWebGL2()) return;

  let chart: ReturnType<typeof load> | null = null;
  function load() {
    return import('./calendar3d').then(({ mountCalendar3D }) => mountCalendar3D(host, table, weeks, view));
  }

  const show3D = async (on: boolean) => {
    button.setAttribute('aria-pressed', String(on));
    view.hide();
    if (!on) {
      view.setAnchor(null);
      section.classList.remove('is-3d');
      (await chart)?.clearHighlight();
      return;
    }
    try {
      const ready = await (chart ??= load());
      section.classList.add('is-3d');
      view.setAnchor(ready.anchor);
    } catch {
      // The chunk or WebGL failed: stay on the grid and drop the button.
      chart = null;
      button.hidden = true;
      button.setAttribute('aria-pressed', 'false');
    }
  };

  button.hidden = false;
  button.addEventListener('click', () => show3D(button.getAttribute('aria-pressed') !== 'true'));

  if (!window.matchMedia('(min-width: 40rem)').matches) return;

  // Wide screens: load the 3D view just before the calendar scrolls into view.
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      void show3D(true);
    },
    { rootMargin: '200px' },
  );
  observer.observe(section);
}
