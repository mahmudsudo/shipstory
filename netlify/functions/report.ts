import { getDatabase } from '@netlify/database'
import { z } from 'zod'
import { randomUUID } from 'node:crypto'

const reportSchema = z.object({
  username: z.string().min(1).max(39),
  report: z.record(z.string(), z.unknown()),
}).strict()

export default async (request: Request) => {
  if (Number(request.headers.get('content-length') ?? 0) > 1_000_000) return Response.json({ error: 'Report is too large.' }, { status: 413 })
  try {
    const db = getDatabase()
    if (request.method === 'POST') {
      const parsed = reportSchema.safeParse(await request.json())
      if (!parsed.success) return Response.json({ error: 'Invalid report.' }, { status: 400 })
      const id = randomUUID().replace(/-/g, '')
      await db.sql`INSERT INTO shared_reports (id, username, report) VALUES (${id}, ${parsed.data.username.toLowerCase()}, ${JSON.stringify(parsed.data.report)}::jsonb)`
      return Response.json({ id, url: `${new URL(request.url).origin}/?story=${id}` }, { status: 201 })
    }
    if (request.method === 'GET') {
      const id = new URL(request.url).searchParams.get('id')
      if (!id || !/^[a-f0-9]{32}$/.test(id)) return Response.json({ error: 'Invalid story link.' }, { status: 400 })
      const rows = await db.sql<{ report: Record<string, unknown> }>`SELECT report FROM shared_reports WHERE id = ${id} LIMIT 1`
      if (!rows.length) return Response.json({ error: 'Story not found.' }, { status: 404 })
      return Response.json(rows[0].report, { headers: { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600' } })
    }
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, POST' } })
  } catch {
    return Response.json({ error: 'Report storage is not configured yet. Enable Netlify Database and redeploy.' }, { status: 503 })
  }
}

export const config = { path: '/api/report' }
