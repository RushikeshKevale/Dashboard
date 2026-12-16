import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(__dirname, "config.json");
const OUT_PATH = path.join(__dirname, "data", "github.json");

const LEVEL_MAP = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

const USER_QUERY = `
query ProfileStats($login: String!, $cursor: String) {
  user(login: $login) {
    login
    name
    followers {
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
            contributionCount
            contributionLevel
          }
        }
      }
    }
    repositories(
      first: 100
      after: $cursor
      ownerAffiliations: OWNER
      isFork: false
      orderBy: { field: UPDATED_AT, direction: DESC }
    ) {
      totalCount
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        name
        stargazerCount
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

export function computeStreaks(days) {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  let longestLength = 0;
  let longestStart = null;
  let longestEnd = null;
  let runLength = 0;
  let runStart = null;

  for (const day of sorted) {
    if (day.count > 0) {
      if (runLength === 0) runStart = day.date;
      runLength += 1;
      if (runLength >= longestLength) {
        longestLength = runLength;
        longestStart = runStart;
        longestEnd = day.date;
      }
    } else {
      runLength = 0;
      runStart = null;
    }
  }

  // Current streak walks backwards from the end; allow today to be 0 if yesterday was active.
  let currentLength = 0;
  let currentStart = null;
  let currentEnd = null;

  if (sorted.length > 0) {
    let idx = sorted.length - 1;
    if (sorted[idx].count === 0 && idx > 0 && sorted[idx - 1].count > 0) {
      idx -= 1;
    }
    if (sorted[idx].count > 0) {
      currentEnd = sorted[idx].date;
      while (idx >= 0 && sorted[idx].count > 0) {
        currentStart = sorted[idx].date;
        currentLength += 1;
        idx -= 1;
      }
    }
  }

  return {
    current: {
      length: currentLength,
      start: currentStart,
      end: currentEnd,
    },
    longest: {
      length: longestLength,
      start: longestStart,
      end: longestEnd,
    },
  };
}

export function normalizePercentages(entries) {
  const total = entries.reduce((sum, entry) => sum + entry.size, 0);
  if (total <= 0) return [];

  const withRemainder = entries.map((entry) => {
    const exact = (entry.size / total) * 100;
    const floor = Math.floor(exact);
    return {
      name: entry.name,
      size: entry.size,
      color: entry.color || null,
      pct: floor,
      remainder: exact - floor,
    };
  });

  let remaining = 100 - withRemainder.reduce((sum, item) => sum + item.pct, 0);
  withRemainder
    .slice()
    .sort((a, b) => b.remainder - a.remainder)
    .forEach((item) => {
      if (remaining > 0) {
        item.pct += 1;
        remaining -= 1;
      }
    });

  return withRemainder
    .filter((item) => item.pct > 0)
    .map(({ name, size, color, pct }) => ({ name, size, color, pct }));
}

async function graphql(token, query, variables) {
  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "rushikeshkevale-profile-cards",
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!response.ok) {
    throw new Error(`GitHub GraphQL HTTP ${response.status}: ${response.statusText}`);
  }

  const json = await response.json();
  if (json.errors?.length) {
    const summary = json.errors.map((err) => err.message).join("; ");
    throw new Error(`GitHub GraphQL error: ${summary}`);
  }
  return json.data;
}

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.log("No GITHUB_TOKEN provided — skipping GitHub fetch (cards will use existing or sample data).");
    return;
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
  const login = config.username;

  let cursor = null;
  let userMeta = null;
  const languageTotals = new Map();
  let stars = 0;
  let pages = 0;

  while (pages < 10) {
    const data = await graphql(token, USER_QUERY, { login, cursor });
    const user = data?.user;
    if (!user) {
      throw new Error(`GitHub user "${login}" not found.`);
    }

    if (!userMeta) {
      userMeta = user;
    }

    for (const repo of user.repositories.nodes || []) {
      stars += repo.stargazerCount || 0;
      for (const edge of repo.languages?.edges || []) {
        const langName = edge.node?.name;
        if (!langName || !edge.size) continue;
        const prev = languageTotals.get(langName) || { name: langName, size: 0, color: edge.node.color || null };
        prev.size += edge.size;
        languageTotals.set(langName, prev);
      }
    }

    pages += 1;
    if (!user.repositories.pageInfo?.hasNextPage) break;
    cursor = user.repositories.pageInfo.endCursor;
  }

  const contrib = userMeta.contributionsCollection;
  const weeks = (contrib.contributionCalendar.weeks || []).map((week) =>
    (week.contributionDays || []).map((day) => ({
      date: day.date,
      count: day.contributionCount,
      level: LEVEL_MAP[day.contributionLevel] ?? 0,
    }))
  );
  const days = weeks.flat();
  const streaks = computeStreaks(days);

  const sortedLangs = [...languageTotals.values()].sort((a, b) => b.size - a.size);
  const topLangs = sortedLangs.slice(0, 5);
  const otherSize = sortedLangs.slice(5).reduce((sum, item) => sum + item.size, 0);
  if (otherSize > 0) {
    topLangs.push({ name: "Other", size: otherSize, color: null });
  }

  const output = {
    isSample: false,
    fetchedAt: new Date().toISOString(),
    username: userMeta.login,
    stats: {
      commits:
        (contrib.totalCommitContributions || 0) +
        (contrib.restrictedContributionsCount || 0),
      prs: contrib.totalPullRequestContributions || 0,
      issues: contrib.totalIssueContributions || 0,
      stars,
      repos: userMeta.repositories.totalCount || 0,
      followers: userMeta.followers.totalCount || 0,
    },
    languages: normalizePercentages(topLangs),
    calendar: {
      total: contrib.contributionCalendar.totalContributions || 0,
      weeks,
      streaks,
    },
  };

  await fs.mkdir(path.dirname(OUT_PATH), { recursive: true });
  await fs.writeFile(OUT_PATH, `${JSON.stringify(output, null, 2)}\n`, "utf8");
  console.log(`Saved GitHub data for @${login} to ${path.relative(ROOT, OUT_PATH)}.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
