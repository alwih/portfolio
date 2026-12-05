// Builds src/data/github.json from the GitHub GraphQL API.
// With GITHUB_TOKEN set (CI) it fetches real data; without it, it copies the sample fixture
// so local development needs no token. In CI a missing token is an error, so sample data
// is never deployed.
import { copyFile, mkdir, writeFile } from 'node:fs/promises';

const LOGIN = 'alwih';
const OUT_DIR = new URL('../src/data/', import.meta.url);
const OUT = new URL('github.json', OUT_DIR);
const SAMPLE = new URL('./fixtures/github.sample.json', import.meta.url);

const QUERY = `
query ($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount contributionLevel } }
      }
    }
    repositories(first: 100, privacy: PUBLIC, ownerAffiliations: OWNER, isFork: false,
                 orderBy: { field: PUSHED_AT, direction: DESC }) {
      nodes {
        name description url stargazerCount pushedAt
        languages(first: 20, orderBy: { field: SIZE, direction: DESC }) {
          edges { size node { name color } }
        }
      }
    }
  }
}`;

const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

await mkdir(OUT_DIR, { recursive: true });

const token = process.env.GITHUB_TOKEN;
if (!token) {
  if (process.env.CI) {
    console.error('GITHUB_TOKEN is not set in CI; refusing to build with sample data.');
    process.exit(1);
  }
  await copyFile(SAMPLE, OUT);
  console.log('No GITHUB_TOKEN: using sample data from scripts/fixtures/github.sample.json');
  process.exit(0);
}

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': 'web-portfolio-build',
  },
  body: JSON.stringify({ query: QUERY, variables: { login: LOGIN } }),
  // A hung request must not hold the Pages deploy queue.
  signal: AbortSignal.timeout(30_000),
});
if (!res.ok) throw new Error(`GitHub GraphQL request failed: ${res.status} ${res.statusText}`);

const { data, errors } = await res.json();
if (errors?.length) throw new Error(`GitHub GraphQL errors: ${errors.map((e) => e.message).join('; ')}`);
const user = data?.user;
if (!user) throw new Error(`GitHub user "${LOGIN}" not found`);

const calendar = user.contributionsCollection.contributionCalendar;
const out = {
  source: 'github',
  generatedAt: new Date().toISOString(),
  calendar: {
    total: calendar.totalContributions,
    weeks: calendar.weeks.map((week) =>
      week.contributionDays.map((day) => ({
        date: day.date,
        count: day.contributionCount,
        level: LEVEL[day.contributionLevel] ?? 0,
      })),
    ),
  },
  repos: user.repositories.nodes.map((repo) => ({
    name: repo.name,
    description: repo.description,
    url: repo.url,
    stars: repo.stargazerCount,
    pushedAt: repo.pushedAt,
    languages: repo.languages.edges.map((edge) => ({
      name: edge.node.name,
      color: edge.node.color,
      size: edge.size,
    })),
  })),
};

await writeFile(OUT, JSON.stringify(out, null, 2) + '\n');
console.log(`Wrote ${out.repos.length} repos and ${out.calendar.total} contributions to src/data/github.json`);
