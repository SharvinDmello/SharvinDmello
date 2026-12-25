import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.join(__dirname, 'config.json');
const OUTPUT_DIR = path.join(__dirname, 'data');
const OUTPUT_PATH = path.join(OUTPUT_DIR, 'github.json');

const QUERY = `
query ($login: String!) {
  user(login: $login) {
    followers {
      totalCount
    }
    pullRequests {
      totalCount
    }
    issues {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            weekday
            contributionCount
            contributionLevel
          }
        }
      }
    }
    repositories(
      first: 100
      ownerAffiliations: OWNER
      isFork: false
      privacy: PUBLIC
      orderBy: { field: PUSHED_AT, direction: DESC }
    ) {
      totalCount
      nodes {
        name
        description
        pushedAt
        stargazerCount
        defaultBranchRef {
          target {
            ... on Commit {
              history {
                totalCount
              }
            }
          }
        }
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}
`;

function computeStreaks(weeks) {
  const days = weeks.flatMap((w) => w.contributionDays);
  let longest = { count: 0, start: null, end: null };
  let run = { count: 0, start: null, end: null };

  for (const day of days) {
    if (day.contributionCount > 0) {
      if (run.count === 0) run.start = day.date;
      run.count += 1;
      run.end = day.date;
      if (run.count > longest.count) {
        longest = { ...run };
      }
    } else {
      run = { count: 0, start: null, end: null };
    }
  }

  let current = { count: 0, start: null, end: null };
  if (days.length > 0) {
    let idx = days.length - 1;
    // Allow today to have 0 contributions if yesterday had contributions
    if (days[idx].contributionCount === 0 && idx > 0 && days[idx - 1].contributionCount > 0) {
      idx -= 1;
    }
    while (idx >= 0 && days[idx].contributionCount > 0) {
      if (current.count === 0) current.end = days[idx].date;
      current.start = days[idx].date;
      current.count += 1;
      idx -= 1;
    }
  }

  return { currentStreak: current, longestStreak: longest };
}

async function main() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.log('GITHUB_TOKEN is not set. Skipping GitHub GraphQL fetch; renderer will use sample data.');
    process.exit(0);
  }

  const config = JSON.parse(await readFile(CONFIG_PATH, 'utf8'));
  const username = config.username;

  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': `${username}-profile-readme`
    },
    body: JSON.stringify({
      query: QUERY,
      variables: { login: username }
    })
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`GitHub GraphQL API failed (${response.status}): ${body}`);
  }

  const payload = await response.json();
  if (payload.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(payload.errors)}`);
  }

  const user = payload.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${username}" not found.`);
  }

  const repos = user.repositories.nodes ?? [];
  const stars = repos.reduce((sum, repo) => sum + (repo.stargazerCount ?? 0), 0);

  const langTotals = new Map();
  for (const repo of repos) {
    for (const edge of repo.languages?.edges ?? []) {
      const name = edge.node?.name;
      if (!name) continue;
      const existing = langTotals.get(name) ?? { name, color: edge.node.color || '#8246C5', size: 0 };
      existing.size += edge.size ?? 0;
      langTotals.set(name, existing);
    }
  }

  const totalLangBytes = [...langTotals.values()].reduce((sum, l) => sum + l.size, 0);
  const languages = [...langTotals.values()]
    .sort((a, b) => b.size - a.size)
    .map((l) => ({
      name: l.name,
      color: l.color,
      size: l.size,
      percent: totalLangBytes > 0 ? Number(((l.size / totalLangBytes) * 100).toFixed(2)) : 0
    }));

  const calendar = user.contributionsCollection.contributionCalendar;
  const { currentStreak, longestStreak } = computeStreaks(calendar.weeks);

  const result = {
    username,
    fetchedAt: new Date().toISOString(),
    stats: {
      commits: user.contributionsCollection.totalCommitContributions,
      prs: user.pullRequests.totalCount,
      issues: user.issues.totalCount,
      stars,
      repos: user.repositories.totalCount,
      followers: user.followers.totalCount
    },
    languages,
    // Every public repo except this profile repo, which the bot pushes to on each refresh
    repos: repos
      .filter((repo) => repo.name !== username)
      .map((repo) => {
        const edges = repo.languages?.edges ?? [];
        const bytes = edges.reduce((sum, e) => sum + e.size, 0) || 1;
        return {
          name: repo.name,
          description: repo.description,
          pushedAt: repo.pushedAt,
          stars: repo.stargazerCount,
          commits: repo.defaultBranchRef?.target?.history?.totalCount,
          languages: edges.map((e) => ({ name: e.node.name, percent: Number(((e.size / bytes) * 100).toFixed(1)) }))
        };
      }),
    calendar: {
      totalContributions: calendar.totalContributions,
      weeks: calendar.weeks,
      currentStreak,
      longestStreak
    }
  };

  await mkdir(OUTPUT_DIR, { recursive: true });
  await writeFile(OUTPUT_PATH, JSON.stringify(result, null, 2) + '\n', 'utf8');
  console.log(`Saved GitHub data for ${username} to ${OUTPUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
