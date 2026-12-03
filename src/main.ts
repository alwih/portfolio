import { renderCalendar } from './calendar';
import { setUpCalendarViews } from './calendar-views';
import { github } from './github';
import { overallShares, renderRepos, renderShares } from './repos';
import { setUpThemeToggle } from './theme';

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

setUpThemeToggle(byId<HTMLButtonElement>('theme-toggle'));

const { calendar, repos } = github;
byId('contributions-total').textContent = calendar.total.toLocaleString('en-US');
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
byId('languages-overall').append(renderShares(overallShares(repos)));
renderRepos(byId('repo-list'), repos);

const updated = new Date(github.generatedAt).toLocaleDateString('en-US', { dateStyle: 'medium' });
byId('data-note').textContent =
  github.source === 'github'
    ? `GitHub data updated ${updated}.`
    : 'Showing sample data: the real GitHub data is fetched when the site is deployed.';
