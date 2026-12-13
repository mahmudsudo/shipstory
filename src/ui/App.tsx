import { useEffect, useState } from 'react'
import type { GitHubYearData } from '../lib/github'
import { calculateDeveloperAnalytics, type DeveloperAnalytics } from '../lib/analytics'
import { downloadReport, downloadShareCard, type StoryCopy } from '../lib/share'
import { ArrowDown, ArrowRight, ArrowUpRight, Github, GitCommitHorizontal, Sparkles, Zap, Download, Share2, ExternalLink, Code2 } from 'lucide-react'

const highlights = [
  { number: '01', title: 'The work behind the work', description: 'See the projects, pull requests and ideas that shaped your year.' },
  { number: '02', title: 'Your builder DNA', description: 'Discover the languages, habits and patterns that make your work yours.' },
  { number: '03', title: 'A story worth sharing', description: 'Turn real milestones into a beautiful recap made for your people.' },
]

interface Recap { username: string; data: GitHubYearData; analytics: DeveloperAnalytics; story: StoryCopy }
const localStory = (data: GitHubYearData, analytics: DeveloperAnalytics): StoryCopy => ({
  headline: `${data.profile.name || data.profile.login} kept building.`,
  narrative: `Your public GitHub footprint points to ${analytics.archetype.title.toLowerCase()} energy. Across ${analytics.activeDays} observed active days, you recorded ${data.metrics.commitsObserved} commits in the available public event window. Your work spans ${analytics.languageCount} primary languages and ${data.metrics.repositoriesAnalyzed} analyzed public repositories. These are recent public signals, not a complete calendar-year contribution record.`,
  closing: 'Keep making things worth remembering.', source: 'verified-fallback',
})

export default function App() {
  const [username, setUsername] = useState('')
  const [status, setStatus] = useState('')
  const [recap, setRecap] = useState<Recap | null>(null)
  const [loading, setLoading] = useState(false)
  const [sharing, setSharing] = useState(false)

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('story')
    if (!id) return
    let active = true
    setLoading(true)
    fetch(`/api/report?id=${encodeURIComponent(id)}`)
      .then(async (response) => {
        const payload = await response.json() as Recap | { error?: string }
        if (!response.ok) throw new Error('error' in payload ? payload.error : 'This shared story could not be loaded.')
        if (active && 'data' in payload && 'analytics' in payload && 'story' in payload) {
          setRecap(payload as Recap)
          setUsername(payload.username)
          setStatus(`A shared ShipStory for @${payload.username}.`)
        }
      })
      .catch((error: unknown) => { if (active) setStatus(error instanceof Error ? error.message : 'Unable to load this story.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  async function handleStart(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const clean = username.trim().replace(/^@/, '')
    if (!clean) { setRecap(null); setStatus('Enter a GitHub username to get started.'); return }
    if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(clean)) { setStatus('Enter a valid GitHub username (letters, numbers and hyphens).'); return }
    setLoading(true); setRecap(null); setStatus(`Looking through public GitHub data for @${clean}…`)
    try {
      const response = await fetch(`/.netlify/functions/github?username=${encodeURIComponent(clean)}`)
      const payload = await response.json() as GitHubYearData | { error?: string }
      if (!response.ok) throw new Error('error' in payload ? payload.error : 'GitHub analysis failed. Please try again.')
      const data = payload as GitHubYearData
      const analytics = calculateDeveloperAnalytics(data)
      let story = localStory(data, analytics)
      try {
        const storyResponse = await fetch('/api/story', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profile: { login: data.profile.login, name: data.profile.name }, metrics: data.metrics, analytics, languages: data.languages, topRepositories: analytics.topRepositories }) })
        if (storyResponse.ok) {
          const generated = await storyResponse.json() as Partial<StoryCopy>
          if (typeof generated.headline === 'string' && typeof generated.narrative === 'string' && typeof generated.closing === 'string') story = { headline: generated.headline, narrative: generated.narrative, closing: generated.closing, source: generated.source === 'ai' ? 'ai' : 'verified-fallback' }
        }
      } catch { /* Keep the deterministic, evidence-based story when AI is unavailable. */ }
      setRecap({ username: clean, data, analytics, story })
      setStatus(`Your ShipStory is ready, @${clean}.`)
      window.history.replaceState({}, '', `${window.location.pathname}#your-story`)
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Something went wrong. Please try again.')
    } finally { setLoading(false) }
  }

  async function handleShare() {
    if (!recap) return
    setSharing(true)
    try {
      const response = await fetch('/api/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: recap.username, report: recap }) })
      const payload = await response.json() as { url?: string; error?: string }
      if (!response.ok || !payload.url) throw new Error(payload.error || 'Could not create a share link.')
      await navigator.clipboard.writeText(payload.url)
      setStatus('Share link copied to your clipboard.')
    } catch (error) { setStatus(error instanceof Error ? error.message : 'Unable to create a share link.') }
    finally { setSharing(false) }
  }

  return (
    <main>
      <nav className="nav shell" aria-label="Main navigation">
        <a className="wordmark" href="#top" aria-label="ShipStory home"><span className="brand-mark"><GitCommitHorizontal size={20} /></span>shipstory<span className="wordmark-dot">.</span></a>
        <div className="nav-right"><span className="nav-note"><span className="live-dot" /> YOUR 2026, REPLAYED</span><a className="nav-link" href="#how-it-works">How it works <ArrowUpRight size={14} /></a></div>
      </nav>
      <section className="hero shell" id="top">
        <div className="hero-copy">
          <div className="eyebrow"><Sparkles size={14} /> THE DEVELOPER YEARBOOK</div>
          <h1>Your year.<br /><span className="gradient-text">Your builds.</span><br />Your story.</h1>
          <p className="hero-description">Every commit was a step. Every project, a chapter. Turn your GitHub journey into a story worth sharing.</p>
          <form className="username-form" onSubmit={handleStart}>
            <label className="sr-only" htmlFor="github-username">GitHub username</label><span className="input-icon"><Github size={19} /></span>
            <input id="github-username" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Your GitHub username" autoComplete="off" spellCheck={false} />
            <button type="submit" disabled={loading}>{loading ? 'Reading your GitHub…' : 'Unwrap my year'} <ArrowRight size={17} /></button>
          </form>
          <p className="form-note">No sign-up. Start with your public GitHub profile.</p>
          <p className="status-message" role="status" aria-live="polite">{status}</p>
          <div className="hero-proof"><div className="avatar-stack"><span>⌘</span><span>✳</span><span>λ</span><span>+</span></div><span>Made for the people who make things.</span></div>
        </div>
        <div className="hero-art" aria-label="Preview of a ShipStory developer year recap">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="spark spark-a">✳</div><div className="spark spark-b">✦</div><div className="spark spark-c">·</div>
          <article className="recap-card"><div className="recap-top"><span className="recap-label">YOUR BUILDER YEARBOOK</span><span className="recap-year">2026 / 01</span></div><div className="recap-title">A year of<br /><span>making moves.</span></div><div className="recap-visual"><div className="visual-grid" /><div className="visual-sun" /><div className="visual-mountain mountain-back" /><div className="visual-mountain mountain-front" /><div className="visual-star">✳</div></div><div className="recap-bottom"><span>BUILT WITH INTENTION</span><span>SCROLL TO RELIVE ↓</span></div></article>
          <div className="floating-stat stat-commits"><span className="stat-icon"><GitCommitHorizontal size={15} /></span><strong>LIVE</strong><small>GITHUB DATA</small></div><div className="floating-stat stat-streak"><span className="streak-flame">✦</span><strong>PUBLIC</strong><small>PROFILE SIGNALS</small></div><div className="art-caption"><Zap size={12} /> A LITTLE LOOK BACK AT A LOT OF WORK</div>
        </div>
        <a className="scroll-cue" href="#how-it-works"><span>SCROLL TO EXPLORE</span><ArrowDown size={14} /></a>
      </section>
      {recap && <section className="story-section shell" id="your-story" aria-label="Your developer recap">
        <div className="section-kicker">YOUR 2026 / THE RECAP</div>
        <div className="story-heading"><div><span className="story-archetype">{recap.analytics.archetype.title}</span><h2>{recap.story.headline}</h2><p>{recap.story.narrative}</p><p className="story-closing">{recap.story.closing}</p></div><img className="story-avatar" src={recap.data.profile.avatarUrl} alt={`${recap.username} GitHub avatar`} /></div>
        <div className="story-metrics"><article><strong>{recap.analytics.activeDays}</strong><span>ACTIVE DAYS OBSERVED</span></article><article><strong>{recap.analytics.longestObservedStreak}</strong><span>DAY OBSERVED STREAK</span></article><article><strong>{recap.data.metrics.commitsObserved}</strong><span>COMMITS OBSERVED</span></article><article><strong>{recap.analytics.languageCount}</strong><span>PRIMARY LANGUAGES</span></article><article><strong>{recap.data.metrics.starsReceived}</strong><span>REPOSITORY STARS</span></article></div>
        <div className="story-panel rhythm-panel"><h3><Zap size={17} /> Your recent rhythm</h3><div className="activity-grid" role="img" aria-label="Daily public GitHub events over the observed 90-day window">{recap.data.activity.map((day) => <span key={day.date} title={`${day.date}: ${day.events} public events`} className={`activity-cell level-${day.events === 0 ? 0 : day.events === 1 ? 1 : day.events <= 3 ? 2 : 3}`} />)}</div><div className="month-bars">{recap.analytics.monthlyActivity.map((month) => { const max = Math.max(1, ...recap.analytics.monthlyActivity.map((item) => item.events)); return <div className="month-row" key={month.month}><span>{new Date(`${month.month}-02T00:00:00Z`).toLocaleDateString('en', { month: 'short', timeZone: 'UTC' })}</span><div className="month-track"><i style={{ width: `${Math.max(month.events ? 4 : 0, month.events / max * 100)}%` }} /></div><strong>{month.events}</strong></div> })}</div><p className="rhythm-caption">{recap.analytics.busiestDay ? `Busiest observed day: ${recap.analytics.busiestDay.date} (${recap.analytics.busiestDay.events} public events).` : 'No public events were observed in this window.'}</p></div>
        <div className="story-columns"><div className="story-panel"><h3><Code2 size={17} /> Your language mix</h3>{recap.data.languages.length ? recap.data.languages.slice(0, 6).map((language) => <div className="language-row" key={language.name}><span>{language.name}</span><strong>{language.repositories} {language.repositories === 1 ? 'repo' : 'repos'}</strong></div>) : <p>No primary language data was available for the analyzed repositories.</p>}</div>
          <div className="story-panel"><h3><Sparkles size={17} /> Projects in the spotlight</h3>{recap.analytics.topRepositories.length ? recap.analytics.topRepositories.map((repo) => <a className="repo-row" href={repo.htmlUrl} target="_blank" rel="noreferrer" key={repo.fullName}><span><strong>{repo.name}</strong><small>{repo.description || 'Public GitHub repository'}</small></span><span>★ {repo.stars} <ExternalLink size={12} /></span></a>) : <p>No public repositories were available to spotlight.</p>}</div></div>
        <p className="coverage-note">{recap.analytics.coverageLabel} {recap.analytics.archetype.evidence.join(' · ')} AI storytelling: {recap.story.source === 'ai' ? 'generated from verified metrics' : 'evidence-based fallback'}.</p>
        <div className="story-actions"><button type="button" onClick={() => downloadShareCard(recap.username, recap.analytics, recap.story)}><Download size={15} /> Download share card</button><button type="button" onClick={() => downloadReport(recap.username, recap.data, recap.analytics, recap.story)}><Download size={15} /> Download data</button><button type="button" onClick={handleShare} disabled={sharing}><Share2 size={15} /> {sharing ? 'Creating link…' : 'Copy share link'}</button></div>
      </section>}
      <section className="ticker" aria-label="ShipStory values"><div className="ticker-track">BUILD IT <span>✳</span> SHIP IT <span>✳</span> LEARN FROM IT <span>✳</span> TELL THE STORY <span>✳</span> BUILD IT <span>✳</span> SHIP IT <span>✳</span> LEARN FROM IT <span>✳</span> TELL THE STORY <span>✳</span></div></section>
      <section className="intro-section shell" id="how-it-works"><div className="section-kicker">01 / THE BIG PICTURE</div><div className="intro-grid"><h2>Not just what<br />you shipped.<br /><span>Who you became.</span></h2><div className="intro-aside"><p>Code tells part of the story. ShipStory connects the dots between your projects, your momentum and the moments that made this year yours.</p><a href="#features" className="text-link">Get to know the experience <ArrowDown size={15} /></a></div></div></section>
      <section className="features shell" id="features"><div className="features-heading"><div><div className="section-kicker">02 / YOUR STORY, IN CHAPTERS</div><h2>Every builder has<br />a <span className="gradient-text">story.</span></h2></div><p>Three ways to see your year<br />with fresh eyes.</p></div><div className="feature-grid">{highlights.map((item) => <article className="feature-card" key={item.number}><span className="feature-number">{item.number}</span><div className="feature-symbol">{item.number === '01' ? '↗' : item.number === '02' ? '✳' : '✦'}</div><h3>{item.title}</h3><p>{item.description}</p></article>)}</div></section>
      <footer className="footer shell"><a className="wordmark" href="#top"><span className="brand-mark"><GitCommitHorizontal size={20} /></span>shipstory<span className="wordmark-dot">.</span></a><span>MADE FOR THE LOVE OF MAKING.</span><span>© 2026 SHIPSTORY</span></footer>
    </main>
  )
}
