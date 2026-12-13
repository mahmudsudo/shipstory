import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('ShipStory landing page', () => {
  it('renders the product promise and GitHub entry point', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: /your year\. your builds\. your story\./i })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /github username/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /unwrap my year/i })).toBeInTheDocument()
  })

  it('asks for a username when the form is submitted empty', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /unwrap my year/i }))
    expect(screen.getByRole('status')).toHaveTextContent(/enter a github username/i)
  })

  it('requests public GitHub data and displays verified profile metrics', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        profile: { login: 'octocat', name: 'The Octocat', avatarUrl: 'https://github.com/octocat.png', htmlUrl: 'https://github.com/octocat', bio: null, publicRepos: 1, followers: 1, following: 1, createdAt: '2011-01-25T18:44:36Z' },
        repositories: [{ name: 'hello', fullName: 'octocat/hello', description: 'A demo', htmlUrl: 'https://github.com/octocat/hello', language: 'TypeScript', stars: 21, forks: 1, isFork: false, createdAt: '2026-01-01', pushedAt: null, updatedAt: '2026-12-01', archived: false }],
        languages: [{ name: 'TypeScript', repositories: 1 }],
        activity: Array.from({ length: 90 }, (_, index) => ({ date: new Date(Date.UTC(2026, 8, 15 + index)).toISOString().slice(0, 10), events: index === 89 ? 2 : 0, commits: index === 89 ? 4 : 0 })),
        coverage: { repositoryListComplete: true, eventHistoryComplete: false, eventHistoryLimit: 300, notes: [] },
        metrics: { publicRepositories: 1, repositoriesAnalyzed: 1, starsReceived: 21, forksReceived: 1, commitsObserved: 4, pushEvents: 1, pullRequestEvents: 0, issueEvents: 0, eventCount: 2, activityWindowDays: 90, activityWindowStart: '2026-09-15', activityWindowEnd: '2026-12-13' },
      }),
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)
    await user.type(screen.getByRole('textbox', { name: /github username/i }), 'octocat')
    await user.click(screen.getByRole('button', { name: /unwrap my year/i }))
    expect(await screen.findByText('21')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/github?username=octocat')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/story',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'Content-Type': 'application/json',
        }),
      }),
    )
  })
})
