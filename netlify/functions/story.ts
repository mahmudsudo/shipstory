import { z } from 'zod'

const inputSchema = z.object({
  profile: z.object({ login: z.string().min(1).max(39), name: z.string().nullable() }),
  metrics: z.object({
    publicRepositories: z.number().int().nonnegative(), repositoriesAnalyzed: z.number().int().nonnegative(),
    starsReceived: z.number().int().nonnegative(), forksReceived: z.number().int().nonnegative(),
    commitsObserved: z.number().int().nonnegative(), pushEvents: z.number().int().nonnegative(),
    pullRequestEvents: z.number().int().nonnegative(), issueEvents: z.number().int().nonnegative(),
    activityWindowStart: z.string(), activityWindowEnd: z.string(),
  }),
  analytics: z.object({ archetype: z.object({ title: z.string(), evidence: z.array(z.string()) }), activeDays: z.number().int().nonnegative(), longestObservedStreak: z.number().int().nonnegative(), languageCount: z.number().int().nonnegative(), coverageLabel: z.string() }),
  languages: z.array(z.object({ name: z.string(), repositories: z.number().int().nonnegative() })).max(30),
  topRepositories: z.array(z.object({ name: z.string(), stars: z.number().int().nonnegative(), forks: z.number().int().nonnegative(), description: z.string().nullable(), htmlUrl: z.string().url() })).max(3),
})

export default async (request: Request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } })
  try {
    const parsed = inputSchema.safeParse(await request.json())
    if (!parsed.success) return Response.json({ error: 'Invalid story data.' }, { status: 400 })
    const data = parsed.data
    const fallback = {
      headline: `${data.profile.name || data.profile.login} kept building.`,
      narrative: `Your public GitHub footprint points to ${data.analytics.archetype.title.toLowerCase()} energy. Across ${data.analytics.activeDays} observed active days, you recorded ${data.metrics.commitsObserved} commits in the available public event window. Your work spans ${data.analytics.languageCount} primary languages and ${data.metrics.repositoriesAnalyzed} analyzed public repositories. These are recent public signals, not a complete calendar-year contribution record.`,
      closing: 'Keep making things worth remembering.',
      source: 'verified-fallback',
    }
    const apiKey = process.env.OPENAI_API_KEY
    const baseUrl = process.env.OPENAI_BASE_URL
    if (!apiKey || !baseUrl) return Response.json(fallback)

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 12000)
    try {
      const response = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST', signal: controller.signal,
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'gpt-5.6-sol', temperature: 0.65, max_tokens: 350,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: 'Write a concise, warm, specific developer year recap. Use only supplied facts. Never invent achievements, annual totals, employers, impact, or motivations. Explicitly call the activity recent observed public activity, not a full-year contribution history. Return JSON with headline (max 12 words), narrative (2-3 sentences), closing (one sentence).' },
            { role: 'user', content: JSON.stringify(data) },
          ],
        }),
      })
      if (!response.ok) return Response.json(fallback)
      const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> }
      const content = payload.choices?.[0]?.message?.content
      if (!content) return Response.json(fallback)
      const generated = z.object({ headline: z.string().min(1).max(120), narrative: z.string().min(1).max(700), closing: z.string().min(1).max(160) }).safeParse(JSON.parse(content))
      return Response.json(generated.success ? { ...generated.data, source: 'ai' } : fallback)
    } finally { clearTimeout(timeout) }
  } catch {
    return Response.json({ error: 'Unable to create this story right now.' }, { status: 500 })
  }
}

export const config = { path: '/api/story' }
