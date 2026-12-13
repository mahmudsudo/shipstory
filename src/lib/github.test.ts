import { describe, expect, it } from 'vitest'
import { buildGitHubYearData, normalizeActivity } from './github'

const profile = {
  login: 'octocat', name: 'The Octocat', avatar_url: 'https://github.com/images/error/octocat_happy.gif',
  bio: null, html_url: 'https://github.com/octocat', public_repos: 2, followers: 10, following: 5,
  created_at: '2011-01-25T18:44:36Z',
}

const repositories = [
  { name: 'hello-world', full_name: 'octocat/hello-world', description: null, html_url: 'https://github.com/octocat/hello-world', language: 'JavaScript', stargazers_count: 7, forks_count: 2, fork: false, created_at: '2020-01-01T00:00:00Z', pushed_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z', archived: false },
  { name: 'hello-rust', full_name: 'octocat/hello-rust', description: null, html_url: 'https://github.com/octocat/hello-rust', language: 'Rust', stargazers_count: 3, forks_count: 1, fork: false, created_at: '2021-01-01T00:00:00Z', pushed_at: null, updated_at: '2026-11-01T00:00:00Z', archived: false },
]

const fixedNow = new Date('2026-12-13T12:00:00.000Z')

describe('GitHub data normalization', () => {
  it('aggregates only values present in the public repository and event data', () => {
    const result = buildGitHubYearData(profile, repositories, [
      { type: 'PushEvent', created_at: '2026-12-12T10:00:00Z', payload: { commits: [{ sha: 'a' }, { sha: 'b' }] } },
      { type: 'PullRequestEvent', created_at: '2026-12-12T11:00:00Z' },
      { type: 'IssuesEvent', created_at: '2026-12-11T10:00:00Z' },
    ], true, fixedNow)

    expect(result.metrics.starsReceived).toBe(10)
    expect(result.metrics.forksReceived).toBe(3)
    expect(result.metrics.commitsObserved).toBe(2)
    expect(result.metrics.pullRequestEvents).toBe(1)
    expect(result.metrics.issueEvents).toBe(1)
    expect(result.languages).toEqual([
      { name: 'JavaScript', repositories: 1 },
      { name: 'Rust', repositories: 1 },
    ])
    expect(result.coverage.eventHistoryComplete).toBe(false)
  })

  it('creates a fixed 90-day activity timeline and ignores events outside it', () => {
    const result = normalizeActivity([
      { type: 'PushEvent', created_at: '2026-12-12T10:00:00Z', payload: { commits: [{ sha: 'a' }] } },
      { type: 'PushEvent', created_at: '2025-01-01T10:00:00Z', payload: { commits: [{ sha: 'b' }] } },
    ], fixedNow)
    expect(result.activity).toHaveLength(90)
    expect(result.eventCount).toBe(2)
    expect(result.commitsObserved).toBe(2)
    expect(result.activity.reduce((sum, day) => sum + day.commits, 0)).toBe(1)
  })
})
