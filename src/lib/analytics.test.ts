import { describe, expect, it } from 'vitest'
import { buildGitHubYearData } from './github'
import { calculateDeveloperAnalytics } from './analytics'

const profile = {
  login: 'octocat', name: 'The Octocat', avatar_url: 'https://github.com/octocat.png', bio: null,
  html_url: 'https://github.com/octocat', public_repos: 4, followers: 10, following: 5,
  created_at: '2011-01-25T18:44:36Z',
}

const repositories = [
  { name: 'alpha', full_name: 'octocat/alpha', description: null, html_url: 'https://github.com/octocat/alpha', language: 'TypeScript', stargazers_count: 8, forks_count: 2, fork: false, created_at: '2025-01-01T00:00:00Z', pushed_at: null, updated_at: '2026-01-01T00:00:00Z', archived: false },
  { name: 'beta', full_name: 'octocat/beta', description: null, html_url: 'https://github.com/octocat/beta', language: 'Rust', stargazers_count: 20, forks_count: 1, fork: false, created_at: '2025-01-01T00:00:00Z', pushed_at: null, updated_at: '2026-01-01T00:00:00Z', archived: false },
  { name: 'gamma', full_name: 'octocat/gamma', description: null, html_url: 'https://github.com/octocat/gamma', language: 'Go', stargazers_count: 3, forks_count: 0, fork: false, created_at: '2025-01-01T00:00:00Z', pushed_at: null, updated_at: '2026-01-01T00:00:00Z', archived: false },
  { name: 'delta', full_name: 'octocat/delta', description: null, html_url: 'https://github.com/octocat/delta', language: 'Python', stargazers_count: 0, forks_count: 0, fork: false, created_at: '2025-01-01T00:00:00Z', pushed_at: null, updated_at: '2026-01-01T00:00:00Z', archived: false },
]

const now = new Date('2026-12-13T12:00:00.000Z')

describe('developer analytics', () => {
  it('derives activity streaks, busiest day, monthly totals and top repositories', () => {
    const data = buildGitHubYearData(profile, repositories, [
      { type: 'PushEvent', created_at: '2026-12-11T10:00:00Z', payload: { commits: [{ sha: 'a' }] } },
      { type: 'PushEvent', created_at: '2026-12-12T10:00:00Z', payload: { commits: [{ sha: 'b' }, { sha: 'c' }] } },
      { type: 'IssuesEvent', created_at: '2026-12-12T11:00:00Z' },
    ], true, now)

    const result = calculateDeveloperAnalytics(data)
    expect(result.activeDays).toBe(2)
    expect(result.longestObservedStreak).toBe(2)
    expect(result.busiestDay).toEqual({ date: '2026-12-12', events: 2 })
    expect(result.totalObservedEvents).toBe(3)
    expect(result.averageEventsPerActiveDay).toBe(1.5)
    expect(result.monthlyActivity.at(-1)).toEqual({ month: '2026-12', events: 3, commits: 3 })
    expect(result.topRepositories.map((repo) => repo.name)).toEqual(['beta', 'alpha', 'gamma'])
    expect(result.archetype.id).toBe('polyglot')
  })

  it('handles a profile with no observed activity without inventing a streak', () => {
    const data = buildGitHubYearData(profile, repositories, [], true, now)
    const result = calculateDeveloperAnalytics(data)
    expect(result.activeDays).toBe(0)
    expect(result.longestObservedStreak).toBe(0)
    expect(result.busiestDay).toBeNull()
    expect(result.averageEventsPerActiveDay).toBe(0)
    expect(result.totalObservedEvents).toBe(0)
  })

  it('labels partial repository coverage clearly', () => {
    const data = buildGitHubYearData(profile, repositories, [], false, now)
    expect(calculateDeveloperAnalytics(data).coverageLabel).toMatch(/partial/i)
  })
})
