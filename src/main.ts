import { renderCalendar } from './calendar';
import { github } from './github';

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const { calendar } = github;
byId('contributions-total').textContent =
  `${calendar.total.toLocaleString('en-US')} contributions in the last year`;
renderCalendar(byId<HTMLTableElement>('calendar'), byId('calendar-tooltip'), calendar.weeks);
