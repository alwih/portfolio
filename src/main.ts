import { renderCalendar } from './calendar';
import { setUpCalendarViews } from './calendar-views';
import { github } from './github';
import { renderRepos, renderShares } from './repos';
import { dataNoteText, overallShares, totalText } from './shares';
import { setUpThemeToggle } from './theme';

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

setUpThemeToggle(byId<HTMLButtonElement>('theme-toggle'));

const { calendar, repos } = github;
// The build already wrote these texts and the repository list into index.html (for scripting
// off); each line below sets the same text, or replaces the list with the coloured one.
byId('contributions-total').textContent = totalText(calendar.total);
const table = byId<HTMLTableElement>('calendar');
const calendarView = renderCalendar(table, byId('calendar-tooltip'), calendar.weeks);
setUpCalendarViews(
  byId('contributions'),
  byId('calendar-3d'),
  table,
  byId<HTMLButtonElement>('view-toggle'),
  calendar.weeks,
  calendarView,
);

byId('repo-count').textContent = String(repos.length);
byId('languages-overall').replaceChildren(renderShares(overallShares(repos)));
renderRepos(byId('repo-list'), repos);

byId('data-note').textContent = dataNoteText(github.source, github.generatedAt);
