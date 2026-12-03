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

const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);

export function describeDay(day: Day): string {
  const when = dateFormat.format(toDate(day.date));
  if (day.count === 0) return `No contributions on ${when}`;
  return `${day.count} contribution${day.count === 1 ? '' : 's'} on ${when}`;
}

export function renderCalendar(table: HTMLTableElement, tooltip: HTMLElement, weeks: Day[][]): void {
  const days = weeks.flat();
  const cells: HTMLTableCellElement[] = [];

  // Month labels: shown above the first week that starts in a new month.
  const head = table.createTHead().insertRow();
  head.setAttribute('aria-hidden', 'true');
  head.append(document.createElement('th'));
  let lastMonth = -1;
  let lastLabel: HTMLTableCellElement | null = null;
  let weeksSinceLabel = 0;
  for (const week of weeks) {
    const th = document.createElement('th');
    const first = week[0];
    const month = first ? toDate(first.date).getUTCMonth() : lastMonth;
    weeksSinceLabel++;
    if (first && month !== lastMonth) {
      // A month that shows for under 3 weeks has no room for its label.
      if (lastLabel && weeksSinceLabel < 3) lastLabel.textContent = '';
      th.textContent = monthFormat.format(toDate(first.date));
      lastMonth = month;
      lastLabel = th;
      weeksSinceLabel = 0;
    }
    head.append(th);
  }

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

  for (const week of weeks) {
    const byWeekday = new Map(week.map((day) => [toDate(day.date).getUTCDay(), day]));
    rows.forEach((row, weekday) => {
      const td = row.insertCell();
      td.setAttribute('role', 'gridcell');
      const day = byWeekday.get(weekday);
      if (!day) return;
      td.dataset.level = String(day.level);
      td.dataset.index = String(cells.length);
      td.tabIndex = -1;
      td.setAttribute('aria-label', describeDay(day));
      cells.push(td);
    });
  }

  // Cells were created week by week, so cells[i] is days[i] in date order.
  const latest = cells.at(-1);
  if (latest) latest.tabIndex = 0;
  // On narrow screens the grid scrolls sideways; open it at the latest weeks.
  const scroller = table.parentElement;
  if (scroller) scroller.scrollLeft = scroller.scrollWidth;

  const show = (cell: HTMLTableCellElement) => {
    const day = days[Number(cell.dataset.index)];
    if (!day) return;
    tooltip.textContent = describeDay(day);
    tooltip.hidden = false;
    const box = tooltip.offsetParent?.getBoundingClientRect() ?? new DOMRect();
    const rect = cell.getBoundingClientRect();
    const left = rect.left - box.left + rect.width / 2 - tooltip.offsetWidth / 2;
    const maxLeft = box.width - tooltip.offsetWidth;
    tooltip.style.left = `${Math.max(0, Math.min(left, maxLeft))}px`;
    tooltip.style.top = `${rect.top - box.top - tooltip.offsetHeight - 6}px`;
  };
  const hide = () => {
    tooltip.hidden = true;
  };
  const dayCell = (target: EventTarget | null) =>
    target instanceof HTMLTableCellElement && target.dataset.index ? target : null;

  table.addEventListener('pointerover', (event) => {
    const cell = dayCell(event.target);
    if (cell) show(cell);
  });
  table.addEventListener('pointerleave', hide);
  table.addEventListener('focusin', (event) => {
    const cell = dayCell(event.target);
    if (cell) show(cell);
  });
  table.addEventListener('focusout', hide);

  // Arrow keys move by day (up/down) and by week (left/right), like the visual layout.
  const STEP: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 };
  table.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      hide();
      return;
    }
    const cell = dayCell(event.target);
    if (!cell || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const index = Number(cell.dataset.index);
    const target =
      event.key === 'Home' ? 0 : event.key === 'End' ? cells.length - 1 : index + (STEP[event.key] ?? NaN);
    const next = cells[target];
    if (!next || next === cell) return; // no day there: let the page scroll as usual
    event.preventDefault();
    cell.tabIndex = -1;
    next.tabIndex = 0;
    next.focus();
    next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
}
