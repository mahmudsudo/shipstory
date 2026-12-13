import type { GitHubYearData } from './github'
import type { DeveloperAnalytics } from './analytics'

export interface StoryCopy { headline: string; narrative: string; closing: string; source: 'ai' | 'verified-fallback' }

export function downloadReport(username: string, data: GitHubYearData, analytics: DeveloperAnalytics, story: StoryCopy) {
  const blob = new Blob([JSON.stringify({ generatedAt: new Date().toISOString(), username, data, analytics, story }, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `shipstory-${username.toLowerCase()}-2026.json`
  anchor.click()
  URL.revokeObjectURL(url)
}

export function downloadShareCard(username: string, analytics: DeveloperAnalytics, story: StoryCopy) {
  const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }
  const escape = (value: string) => value.replace(/[&<>"']/g, (char) => entities[char] ?? char)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#28223c"/><stop offset="1" stop-color="#09090f"/></linearGradient><linearGradient id="t"><stop stop-color="#c2a9ff"/><stop offset=".55" stop-color="#f1a9d4"/><stop offset="1" stop-color="#f4c58d"/></linearGradient></defs><rect width="1200" height="630" fill="url(#g)"/><circle cx="1030" cy="80" r="270" fill="#a78bfa" opacity=".10"/><text x="82" y="95" fill="#c2a9ff" font-family="Arial" font-size="24" font-weight="700" letter-spacing="5">SHIPSTORY / 2026</text><text x="82" y="205" fill="url(#t)" font-family="Arial" font-size="62" font-weight="700">${escape(story.headline)}</text><text x="82" y="290" fill="#f4f1f8" font-family="Arial" font-size="30">@${escape(username)} · ${escape(analytics.archetype.title)}</text><text x="82" y="385" fill="#d2cddd" font-family="Arial" font-size="26">${analytics.activeDays} active days · ${analytics.longestObservedStreak} day observed streak</text><text x="82" y="440" fill="#d2cddd" font-family="Arial" font-size="26">${analytics.languageCount} languages · ${analytics.totalObservedEvents} public events observed</text><text x="82" y="560" fill="#9693a4" font-family="Arial" font-size="18">Recent public GitHub activity only · Not a complete calendar-year contribution total</text></svg>`
  const blob = new Blob([svg], { type: 'image/svg+xml' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `shipstory-${username.toLowerCase()}-2026.svg`
  anchor.click()
  URL.revokeObjectURL(url)
}
