import type { Handler } from '@netlify/functions'
import { z } from 'zod'
import { buildGitHubYearData } from '../../src/lib/github'

const usernameSchema = z.string().trim().regex(/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/)
const API = 'https://api.github.com'
const USER_AGENT = 'ShipStory/0.2.0 (+https://github.com)'
const GITHUB_TOKEN = process.env.GITHUB_TOKEN
const MAX_REPOSITORIES = 300
const MAX_EVENTS = 300
const PER_PAGE = 100

class GitHubApiError extends Error {
  constructor(message: string, readonly status: number, readonly retryAfter?: string | null) {
    super(message)
    this.name = 'GitHubApiError'
  }
}

async function githubGet<T>(path: string): Promise<{ data: T; nextPage: boolean }> {
  const response = await fetch(`${API}${path}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': USER_AGENT,
      ...(GITHUB_TOKEN ? { Authorization: `Bearer ${GITHUB_TOKEN}` } : {}),
    },
    signal: AbortSignal.timeout(15_000),
  })

  if (!response.ok) {
    const retryAfter = response.headers.get('retry-after')
    if (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0') {
      throw new GitHubApiError('GitHub API rate limit reached. Please try again later.', 429, retryAfter)
    }
    if (response.status === 404) throw new GitHubApiError('That GitHub username was not found.', 404)
    if (response.status === 403) throw new GitHubApiError('GitHub temporarily denied this request. Please wait and retry.', 403)
    throw new GitHubApiError(`GitHub returned an unexpected response (${response.status}).`, response.status)
  }

  const data = await response.json() as T
  const link = response.headers.get('link') ?? ''
  return { data, nextPage: /rel="next"/.test(link) }
}

async function fetchPages<T>(path: string, limit: number): Promise<{ items: T[]; complete: boolean }> {
  const items: T[] = []
  let page = 1
  let hasNext = true
  while (hasNext && items.length < limit) {
    const { data, nextPage } = await githubGet<T[]>(`${path}${path.includes('?') ? '&' : '?'}per_page=${PER_PAGE}&page=${page}`)
    items.push(...data)
    hasNext = nextPage && data.length > 0
    page += 1
  }
  return { items: items.slice(0, limit), complete: !hasNext }
}

function json(statusCode: number, body: unknown, extraHeaders: Record<string, string> = {}) {
  return {
    statusCode,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'access-control-allow-origin': '*',
      ...extraHeaders,
    },
    body: JSON.stringify(body),
  }
}

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'GET') {
    return json(405, { error: 'Method not allowed.' }, { allow: 'GET' })
  }

  const parsed = usernameSchema.safeParse(event.queryStringParameters?.username ?? '')
  if (!parsed.success) return json(400, { error: 'Enter a valid GitHub username.' })

  const username = parsed.data
  try {
    const profileResult = await githubGet<Parameters<typeof buildGitHubYearData>[0]>(`/users/${encodeURIComponent(username)}`)
    const [repositories, events] = await Promise.all([
      fetchPages<Parameters<typeof buildGitHubYearData>[1][number]>(`/users/${encodeURIComponent(username)}/repos?sort=updated&type=owner`, MAX_REPOSITORIES),
      fetchPages<Parameters<typeof buildGitHubYearData>[2][number]>(`/users/${encodeURIComponent(username)}/events/public`, MAX_EVENTS),
    ])
    const result = buildGitHubYearData(profileResult.data, repositories.items, events.items, repositories.complete)
    return json(200, result, { 'x-shipstory-repositories-analyzed': String(result.metrics.repositoriesAnalyzed) })
  } catch (error) {
    if (error instanceof GitHubApiError) {
      return json(error.status === 429 ? 429 : error.status, {
        error: error.message,
        ...(error.retryAfter ? { retryAfter: error.retryAfter } : {}),
      }, error.retryAfter ? { 'retry-after': error.retryAfter } : {})
    }
    if (error instanceof Error && error.name === 'TimeoutError') {
      return json(504, { error: 'GitHub took too long to respond. Please try again.' })
    }
    return json(502, { error: 'Could not reach GitHub. Check your connection and try again.' })
  }
}
