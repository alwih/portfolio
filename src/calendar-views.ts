// Switches the calendar between the 3D chart and the 2D grid. The 3D chart (and three.js)
// loads only when it is shown, and only in a browser with WebGL2 on a screen 40rem or wider:
// on a narrow screen the whole year in 3D is too small to read or tap, so it keeps the grid.
// 3D is the default only with a mouse or trackpad; a touch screen starts on the grid (bigger
// targets) and can switch. Without 3D the button stays hidden and the grid is the only view.
// The button names the view a click opens: "3D view" under the grid, "2D view" under the chart.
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
  let on3D = false; // the view asked for: shown, or still loading
  // The label changes with the view on screen, not with the click: while the chart loads, the
  // grid is still there and the button still offers 3D.
  const setLabel = (shown3D: boolean) => {
    button.textContent = shown3D ? '2D view' : '3D view';
  };

  const show3D = async (on: boolean) => {
    on3D = on;
    view.hide();
    if (!on) {
      view.setAnchor(null);
      section.classList.remove('is-3d');
      setLabel(false);
      chart?.then((ready) => ready.clearHighlight(), () => {});
      return;
    }
    try {
      const ready = await (chart ??= load());
      if (!on3D) return; // switched back to the grid while loading
      section.classList.add('is-3d');
      setLabel(true);
      view.setAnchor(ready.anchor);
    } catch {
      // The chunk or WebGL failed: stay on the grid and drop the button, keeping focus on
      // the calendar if it was on the button.
      chart = null;
      failed = true;
      on3D = false;
      sync();
    }
  };

  button.addEventListener('click', () => show3D(!on3D));

  // Offer 3D only on wide screens; going narrow (a rotated tablet) returns to the grid.
  const sync = () => {
    const on = can3D();
    // A button about to hide hands its focus to the grid, so the keyboard keeps its place.
    if (!on && document.activeElement === button) table.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
    button.hidden = !on;
    section.classList.toggle('has-3d', on);
    if (!wide.matches && on3D) void show3D(false);
  };
  sync();
  wide.addEventListener('change', sync);
  if (!can3D() || !window.matchMedia('(pointer: fine)').matches) return;

  // 3D is the default on wide screens with a fine pointer: load it just before the calendar
  // scrolls into view. (A screen that only becomes wide later gets the button, not the default.)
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
