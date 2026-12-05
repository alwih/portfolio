// Contribution calendar: a 7-row grid (Sunday to Saturday) with one column per week.
// Each day is a gridcell whose accessible name is the full readout; the floating tooltip
// repeats it for pointer users and is hidden from assistive technology.
import type { Day } from './github';

const dateFormat = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});
const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const TOOLTIP_GAP = 8; // px, --space-xs

const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);

function describeDay(day: Day): string {
  const when = dateFormat.format(toDate(day.date));
  if (day.count === 0) return `No contributions on ${when}`;
  return `${day.count} contribution${day.count === 1 ? '' : 's'} on ${when}`;
}

/** Where the tooltip points for a day: by default the day's cell; another view (the 3D chart)
 * can point it at its own drawing of that day instead. */
export type TooltipAnchor = (cell: HTMLTableCellElement) => DOMRect | null;

export interface CalendarView {
  show(cell: HTMLTableCellElement): void;
  hide(): void;
  setAnchor(anchor: TooltipAnchor | null): void;
}

export function renderCalendar(table: HTMLTableElement, tooltip: HTMLElement, weeks: Day[][]): CalendarView {
  // grid[row][col]: row 0-6 is Sunday to Saturday, col is the week; the first and last
  // weeks can be partial, so some slots are empty.
  const grid: (HTMLTableCellElement | null)[][] = WEEKDAYS.map(() => weeks.map(() => null));

  // Month labels sit above the first week that starts in a new month. A label that
  // would have under 3 weeks of room (at either end of the year) is left out.
  const head = table.createTHead().insertRow();
  head.setAttribute('aria-hidden', 'true');
  head.append(document.createElement('th'));
  const labels: { col: number; text: string }[] = [];
  let lastMonth = -1;
  weeks.forEach((week, col) => {
    const first = week[0];
    if (!first) return;
    const month = toDate(first.date).getUTCMonth();
    if (month === lastMonth) return;
    lastMonth = month;
    const prev = labels.at(-1);
    if (prev && col - prev.col < 3) labels.pop();
    labels.push({ col, text: monthFormat.format(toDate(first.date)) });
  });
  const lastLabel = labels.at(-1);
  if (lastLabel && weeks.length - lastLabel.col < 3) labels.pop();
  const labelAt = new Map(labels.map((label) => [label.col, label.text]));
  weeks.forEach((_, col) => {
    const th = document.createElement('th');
    const text = labelAt.get(col);
    if (text) {
      // Absolutely placed, so a label never widens its week column.
      const span = document.createElement('span');
      span.textContent = text;
      th.append(span);
    }
    head.append(th);
  });

  const body = table.createTBody();
  const rows = WEEKDAYS.map((name, weekday) => {
    const row = body.insertRow();
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = name.slice(0, 3);
    if (weekday % 2 === 0) th.className = 'quiet';
    row.append(th);
    return row;
  });

  weeks.forEach((week, col) => {
    const byWeekday = new Map(week.map((day) => [toDate(day.date).getUTCDay(), day]));
    rows.forEach((row, weekday) => {
      const td = row.insertCell();
      td.setAttribute('role', 'gridcell');
      const day = byWeekday.get(weekday);
      if (!day) return;
      td.dataset.level = String(day.level);
      td.dataset.row = String(weekday);
      td.dataset.col = String(col);
      td.tabIndex = -1;
      td.setAttribute('aria-label', describeDay(day));
      grid[weekday]![col] = td;
    });
  });

  const days = grid.flat().filter((cell): cell is HTMLTableCellElement => cell !== null);
  const byDate = (a: HTMLTableCellElement, b: HTMLTableCellElement) =>
    Number(a.dataset.col) - Number(b.dataset.col) || Number(a.dataset.row) - Number(b.dataset.row);
  days.sort(byDate);
  const latest = days.at(-1);
  if (latest) latest.tabIndex = 0;
  // On narrow screens the grid scrolls sideways; open it at the latest weeks.
  const scroller = table.parentElement;
  if (scroller) scroller.scrollLeft = scroller.scrollWidth;

  let anchor: TooltipAnchor | null = null;
  const hide = () => {
    tooltip.hidden = true;
  };
  const show = (cell: HTMLTableCellElement) => {
    const rect = anchor ? anchor(cell) : cell.getBoundingClientRect();
    if (!rect) return hide();
    tooltip.textContent = cell.getAttribute('aria-label');
    tooltip.hidden = false;
    const box = tooltip.offsetParent?.getBoundingClientRect() ?? new DOMRect();
    const left = rect.left - box.left + rect.width / 2 - tooltip.offsetWidth / 2;
    const maxLeft = box.width - tooltip.offsetWidth;
    tooltip.style.left = `${Math.max(0, Math.min(left, maxLeft))}px`;
    tooltip.style.top = `${rect.top - box.top - tooltip.offsetHeight - TOOLTIP_GAP}px`;
  };
  const dayCell = (target: EventTarget | null) =>
    target instanceof HTMLTableCellElement && target.dataset.row ? target : null;

  table.addEventListener('pointerover', (event) => {
    const cell = dayCell(event.target);
    if (cell) show(cell);
    else hide();
  });
  // A touch "leaves" as the finger lifts: only a mouse leaving hides the tooltip. After a tap
  // it stays until another day, a scroll of the grid, focus leaving or Escape.
  table.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse') hide();
  });
  // A scroll keeps the focused day's tooltip on its day (arrow keys scroll too); any other closes.
  scroller?.addEventListener(
    'scroll',
    () => {
      const focused = dayCell(document.activeElement);
      if (focused) show(focused);
      else hide();
    },
    { passive: true },
  );
  table.addEventListener('focusin', (event) => {
    const cell = dayCell(event.target);
    if (cell) show(cell);
  });
  table.addEventListener('focusout', hide);
  // Escape closes the tooltip wherever focus is, including one opened by hover (WCAG 1.4.13).
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') hide();
  });

  // ARIA grid keys: arrows move one cell and stop at the edges, Home/End go to the ends of
  // the row, Ctrl+Home/End to the first and last day.
  const rowCells = (row: number) => (grid[row] ?? []).filter((c): c is HTMLTableCellElement => c !== null);
  table.addEventListener('keydown', (event) => {
    const cell = dayCell(event.target);
    if (!cell || event.altKey || event.shiftKey || event.metaKey) return;
    const row = Number(cell.dataset.row);
    const col = Number(cell.dataset.col);
    let next: HTMLTableCellElement | null | undefined;
    if (event.ctrlKey) {
      if (event.key === 'Home') next = days[0];
      else if (event.key === 'End') next = days.at(-1);
    } else if (event.key === 'ArrowUp') next = grid[row - 1]?.[col];
    else if (event.key === 'ArrowDown') next = grid[row + 1]?.[col];
    else if (event.key === 'ArrowLeft') next = grid[row]?.[col - 1];
    else if (event.key === 'ArrowRight') next = grid[row]?.[col + 1];
    else if (event.key === 'Home') next = rowCells(row)[0];
    else if (event.key === 'End') next = rowCells(row).at(-1);
    if (!next || next === cell) return; // nothing there: let the page scroll as usual
    event.preventDefault();
    cell.tabIndex = -1;
    next.tabIndex = 0;
    next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    next.focus({ preventScroll: true });
  });

  return {
    show,
    hide,
    setAnchor(next) {
      anchor = next;
    },
  };
}
