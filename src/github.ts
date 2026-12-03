// GitHub data built by scripts/fetch-github.mjs before every dev and build run.
import raw from './data/github.json';

export interface Day {
  date: string; // YYYY-MM-DD
  count: number;
  level: number; // 0 (none) to 4 (busiest quarter)
}

export interface Language {
  name: string;
  color: string | null;
  size: number; // bytes of code
}

export interface Repo {
  name: string;
  description: string | null;
  url: string;
  stars: number;
  pushedAt: string;
  languages: Language[];
}

export interface GitHubData {
  source: string; // "github" or "sample"
  generatedAt: string;
  calendar: { total: number; weeks: Day[][] };
  repos: Repo[];
}

export const github: GitHubData = raw;
