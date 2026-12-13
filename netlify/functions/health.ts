import type { Handler } from '@netlify/functions'

export const handler: Handler = async () => ({
  statusCode: 200,
  headers: {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  },
  body: JSON.stringify({
    ok: true,
    service: 'shipstory-api',
    version: '0.1.0',
    timestamp: new Date().toISOString(),
  }),
})
