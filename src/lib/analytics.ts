import type { GitHubYearData, GitHubRepository } from './github'

export type DeveloperArchetype = {
  id: 'builder' | 'collaborator' | 'polyglot' | 'maintainer' | 'rising-star'
  title: string
  description: string
  evidence: string[]
}

export interface DeveloperAnalytics {
  archetype: DeveloperArchetype
  activeDays: number
  longestObservedStreak: number
  busiestDay: { date: string; events: number } | null
  totalObservedEvents: number
  averageEventsPerActiveDay: number
  monthlyActivity: Array<{ month: string; events: number; commits: number }>
  topRepositories: GitHubRepository[]
  languageCount: number
  coverageLabel: string
}

function chooseArchetype(data: GitHubYearData): DeveloperArchetype {
  const metrics = data.metrics
  const evidence: string[] = []

  if (metrics.pullRequestEvents + metrics.issueEvents >= 5) {
    evidence.push(`${metrics.pullRequestEvents + metrics.issueEvents} public pull-request and issue events observed`)
    return {
      id: 'collaborator',
      title: 'The Collaborator',
      description: 'Your public activity shows a strong pattern of participating in the wider developer community.',
      evidence,
    }
  }

  if (data.languages.length >= 3) {
    evidence.push(`${data.languages.length} primary repository languages represented`)
    return {
      id: 'polyglot',
      title: 'The Polyglot',
      description: 'Your public repositories span several languages and technical ecosystems.',
      evidence,
    }
  }

  if (metrics.starsReceived >= 25) {
    evidence.push(`${metrics.starsReceived} stars across analyzed public repositories`)
    return {
      id: 'rising-star',
      title: 'The Rising Star',
      description: 'Your public work has attracted notable appreciation from other GitHub users.',
      evidence,
    }
  }

  if (data.repositories.some((repository) => repository.archived) || data.repositories.length >= 10) {
    evidence.push(`${data.repositories.length} public repositories analyzed`)
    if (data.repositories.some((repository) => repository.archived)) evidence.push('At least one repository is archived')
    return {
      id: 'maintainer',
      title: 'The Maintainer',
      description: 'Your public profile shows a broad body of repositories to build and look after.',
      evidence,
    }
  }

  evidence.push(`${metrics.commitsObserved} commits observed in the available activity window`)
  evidence.push(`${metrics.pushEvents} public push events observed`)
  return {
    id: 'builder',
    title: 'The Builder',
    description: 'Your public activity is centered on shipping code and moving projects forward.',
    evidence,
  }
}

export function calculateDeveloperAnalytics(data: GitHubYearData): DeveloperAnalytics {
  const activeDays = data.activity.filter((day) => day.events > 0).length
  let longestObservedStreak = 0
  let currentStreak = 0
  for (const day of data.activity) {
    if (day.events > 0) {
      currentStreak += 1
      longestObservedStreak = Math.max(longestObservedStreak, currentStreak)
    } else {
      currentStreak = 0
    }
  }

  const busiest = data.activity.reduce<(typeof data.activity)[number] | null>((best, day) => {
    if (day.events === 0) return best
    return !best || day.events > best.events ? day : best
  }, null)

  const months = new Map<string, { events: number; commits: number }>()
  for (const day of data.activity) {
    const month = day.date.slice(0, 7)
    const value = months.get(month) ?? { events: 0, commits: 0 }
    value.events += day.events
    value.commits += day.commits
    months.set(month, value)
  }

  const totalObservedEvents = data.activity.reduce((sum, day) => sum + day.events, 0)
  const topRepositories = [...data.repositories]
    .sort((a, b) => b.stars - a.stars || b.forks - a.forks || a.fullName.localeCompare(b.fullName))
    .slice(0, 3)

  return {
    archetype: chooseArchetype(data),
    activeDays,
    longestObservedStreak,
    busiestDay: busiest ? { date: busiest.date, events: busiest.events } : null,
    totalObservedEvents,
    averageEventsPerActiveDay: activeDays ? Number((totalObservedEvents / activeDays).toFixed(1)) : 0,
    monthlyActivity: [...months.entries()].map(([month, values]) => ({ month, ...values })),
    topRepositories,
    languageCount: data.languages.length,
    coverageLabel: data.coverage.repositoryListComplete
      ? 'Public repositories analyzed; activity reflects the available 90-day public event window.'
      : 'Repository results are partial; activity reflects the available 90-day public event window.',
  }
}
