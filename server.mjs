import express from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import { Pool } from 'pg'
import { z } from 'zod'
import { handler as githubHandler } from './netlify/functions/github.ts'
import storyHandler from './netlify/functions/story.ts'

const app = express()
app.set('trust proxy', 1)
const port = Number(process.env.PORT || 10000)
const root = path.dirname(fileURLToPath(import.meta.url))
const dist = path.join(root, 'dist')
const reportSchema = z.object({
  username: z.string().trim().min(1).max(39),
  report: z.record(z.string(), z.unknown()),
}).strict()

const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ...(process.env.DATABASE_URL.includes('sslmode=require') ? { ssl: { rejectUnauthorized: false } } : {}),
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 8_000,
    })
  : null

let databaseReady
async function ensureDatabase() {
  if (!pool) throw new Error('DATABASE_URL is not configured.')
  databaseReady ??= pool.query(`
    CREATE TABLE IF NOT EXISTS shared_reports (
      id CHAR(32) PRIMARY KEY,
      username VARCHAR(39) NOT NULL,
      report JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS shared_reports_created_at_idx
      ON shared_reports (created_at DESC);
  `)
  await databaseReady
}

app.disable('x-powered-by')
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('X-Frame-Options', 'DENY')
  next()
})
app.use(express.json({ limit: '1mb', strict: true }))

app.get('/api/health', (_req, res) => res.status(200).json({ status: 'ok' }))

app.get('/api/github', async (req, res) => {
  try {
    const result = await githubHandler({
      httpMethod: 'GET',
      queryStringParameters: { username: String(req.query.username ?? '') },
    }, {})
    for (const [key, value] of Object.entries(result.headers ?? {})) res.setHeader(key, value)
    res.status(result.statusCode).send(result.body)
  } catch (error) {
    console.error('GitHub route failed:', error)
    res.status(502).json({ error: 'Could not complete GitHub analysis. Please retry.' })
  }
})

app.post('/api/story', async (req, res) => {
  try {
    const request = new Request(`${req.protocol}://${req.get('host')}/api/story`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(req.body),
    })
    const response = await storyHandler(request)
    res.status(response.status)
    response.headers.forEach((value, key) => res.setHeader(key, value))
    res.send(await response.text())
  } catch (error) {
    console.error('Story route failed:', error)
    res.status(500).json({ error: 'Unable to create this story right now.' })
  }
})

app.route('/api/report')
  .post(async (req, res) => {
    const parsed = reportSchema.safeParse(req.body)
    if (!parsed.success) return res.status(400).json({ error: 'Invalid report.' })
    try {
      await ensureDatabase()
      const id = randomUUID().replaceAll('-', '')
      await pool.query(
        'INSERT INTO shared_reports (id, username, report) VALUES ($1, $2, $3::jsonb)',
        [id, parsed.data.username.toLowerCase(), JSON.stringify(parsed.data.report)],
      )
      return res.status(201).json({ id, url: `${req.protocol}://${req.get('host')}/?story=${id}` })
    } catch (error) {
      console.error('Report save failed:', error)
      return res.status(503).json({ error: 'Share links require a configured Render PostgreSQL database.' })
    }
  })
  .get(async (req, res) => {
    const id = String(req.query.id ?? '')
    if (!/^[a-f0-9]{32}$/.test(id)) return res.status(400).json({ error: 'Invalid story link.' })
    try {
      await ensureDatabase()
      const result = await pool.query('SELECT report FROM shared_reports WHERE id = $1 LIMIT 1', [id])
      if (!result.rowCount) return res.status(404).json({ error: 'Story not found.' })
      res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=3600')
      return res.json(result.rows[0].report)
    } catch (error) {
      console.error('Report lookup failed:', error)
      return res.status(503).json({ error: 'Share links require a configured Render PostgreSQL database.' })
    }
  })

app.use(express.static(dist, { index: false, maxAge: '1h', etag: true }))
app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')))

const server = app.listen(port, '0.0.0.0', () => {
  console.log(`ShipStory listening on 0.0.0.0:${port}`)
  if (!pool) console.warn('DATABASE_URL is not set; saved share links are disabled.')
})

async function shutdown(signal) {
  console.log(`${signal} received; shutting down.`)
  server.close(async () => {
    await pool?.end()
    process.exit(0)
  })
}
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
