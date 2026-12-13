export interface GitHubProfile {
  login: string
  name: string | null
  avatarUrl: string
  bio: string | null
  htmlUrl: string
  publicRepos: number
  followers: number
  following: number
  createdAt: string
}

export interface GitHubRepository {
  name: string
  fullName: string
  description: string | null
  htmlUrl: string
  language: string | null
  stars: number
  forks: number
  isFork: boolean
  createdAt: string
  pushedAt: string | null
  updatedAt: string
  archived: boolean
}

export interface GitHubActivityDay {
  date: string
  events: number
  commits: number
}

export interface GitHubLanguage {
  name: string
  repositories: number
}

export interface GitHubYearData {
  profile: GitHubProfile
  repositories: GitHubRepository[]
  languages: GitHubLanguage[]
  activity: GitHubActivityDay[]
  metrics: {
    publicRepositories: number
    repositoriesAnalyzed: number
    starsReceived: number
    forksReceived: number
    pushEvents: number
    commitsObserved: number
    pullRequestEvents: number
    issueEvents: number
    eventCount: number
    activityWindowDays: number
    activityWindowStart: string
    activityWindowEnd: string
  }
  coverage: {
    repositoryListComplete: boolean
    eventHistoryComplete: false
    eventHistoryLimit: number
    notes: string[]
  }
}

type RawProfile = {
  login: string
  name: string | null
  avatar_url: string
  bio: string | null
  html_url: string
  public_repos: number
  followers: number
  following: number
  created_at: string
}

type RawRepository = {
  name: string
  full_name: string
  description: string | null
  html_url: string
  language: string | null
  stargazers_count: number
  forks_count: number
  fork: boolean
  created_at: string
  pushed_at: string | null
  updated_at: string
  archived: boolean
}

type RawEvent = {
  type: string | null
  created_at: string
  payload?: { commits?: Array<{ sha?: string }> }
}

export function normalizeProfile(raw: RawProfile): GitHubProfile {
  return {
    login: raw.login,
    name: raw.name,
    avatarUrl: raw.avatar_url,
    bio: raw.bio,
    htmlUrl: raw.html_url,
    publicRepos: raw.public_repos,
    followers: raw.followers,
    following: raw.following,
    createdAt: raw.created_at,
  }
}

export function normalizeRepository(raw: RawRepository): GitHubRepository {
  return {
    name: raw.name,
    fullName: raw.full_name,
    description: raw.description,
    htmlUrl: raw.html_url,
    language: raw.language,
    stars: raw.stargazers_count,
    forks: raw.forks_count,
    isFork: raw.fork,
    createdAt: raw.created_at,
    pushedAt: raw.pushed_at,
    updatedAt: raw.updated_at,
    archived: raw.archived,
  }
}

export function normalizeActivity(events: RawEvent[], now = new Date()): {
  activity: GitHubActivityDay[]
  pushEvents: number
  commitsObserved: number
  pullRequestEvents: number
  issueEvents: number
  eventCount: number
  activityWindowStart: string
  activityWindowEnd: string
} {
  const end = new Date(now)
  const start = new Date(end)
  start.setUTCDate(start.getUTCDate() - 89)
  const days = new Map<string, { events: number; commits: number }>()
  for (let offset = 0; offset < 90; offset += 1) {
    const day = new Date(start)
    day.setUTCDate(start.getUTCDate() + offset)
    days.set(day.toISOString().slice(0, 10), { events: 0, commits: 0 })
  }

  let pushEvents = 0
  let commitsObserved = 0
  let pullRequestEvents = 0
  let issueEvents = 0
  for (const event of events) {
    const date = event.created_at.slice(0, 10)
    const bucket = days.get(date)
    if (bucket) bucket.events += 1
    if (event.type === 'PushEvent') {
      pushEvents += 1
      const count = event.payload?.commits?.length ?? 0
      commitsObserved += count
      if (bucket) bucket.commits += count
    } else if (event.type === 'PullRequestEvent') {
      pullRequestEvents += 1
    } else if (event.type === 'IssuesEvent' || event.type === 'IssueCommentEvent') {
      issueEvents += 1
    }
  }

  return {
    activity: [...days.entries()].map(([date, value]) => ({ date, ...value })),
    pushEvents,
    commitsObserved,
    pullRequestEvents,
    issueEvents,
    eventCount: events.length,
    activityWindowStart: start.toISOString().slice(0, 10),
    activityWindowEnd: end.toISOString().slice(0, 10),
  }
}

export function buildGitHubYearData(
  rawProfile: RawProfile,
  rawRepositories: RawRepository[],
  rawEvents: RawEvent[],
  repositoryListComplete: boolean,
  now = new Date(),
): GitHubYearData {
  const repositories = rawRepositories.map(normalizeRepository)
  const languageCounts = new Map<string, number>()
  for (const repository of repositories) {
    if (repository.language) {
      languageCounts.set(repository.language, (languageCounts.get(repository.language) ?? 0) + 1)
    }
  }
  const activity = normalizeActivity(rawEvents, now)
  const notes = [
    'GitHub public events are limited to the most recent 300 events and approximately 90 days; they are not a complete calendar-year contribution history.',
    'Language counts represent each repository primary language, not line-by-line language totals.',
    'Private repositories and private contributions are not included.',
  ]
  if (!repositoryListComplete) notes.unshift('The public repository list exceeded the analysis cap; repository-based totals are partial.')

  return {
    profile: normalizeProfile(rawProfile),
    repositories,
    languages: [...languageCounts.entries()]
      .map(([name, count]) => ({ name, repositories: count }))
      .sort((a, b) => b.repositories - a.repositories || a.name.localeCompare(b.name)),
    activity: activity.activity,
    metrics: {
      publicRepositories: rawProfile.public_repos,
      repositoriesAnalyzed: repositories.length,
      starsReceived: repositories.reduce((sum, repository) => sum + repository.stars, 0),
      forksReceived: repositories.reduce((sum, repository) => sum + repository.forks, 0),
      pushEvents: activity.pushEvents,
      commitsObserved: activity.commitsObserved,
      pullRequestEvents: activity.pullRequestEvents,
      issueEvents: activity.issueEvents,
      eventCount: activity.eventCount,
      activityWindowDays: 90,
      activityWindowStart: activity.activityWindowStart,
      activityWindowEnd: activity.activityWindowEnd,
    },
    coverage: {
      repositoryListComplete,
      eventHistoryComplete: false,
      eventHistoryLimit: 300,
      notes,
    },
  }
}
