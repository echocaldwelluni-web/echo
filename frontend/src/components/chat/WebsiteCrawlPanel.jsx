import { useEffect, useRef, useState } from 'react'
import { ChevronDownIcon, GlobeIcon } from './icons'

export default function WebsiteCrawlPanel({ data }) {
  const [collapsed, setCollapsed] = useState(false)
  const initialized = useRef(false)

  // Expanded while crawling (to watch progress); auto-collapsed once finished.
  useEffect(() => {
    if (!data) return
    if (!initialized.current) {
      initialized.current = true
      setCollapsed(data.status !== 'running')
    } else if (data.status === 'done') {
      setCollapsed(true)
    }
  }, [data])

  if (!data || !data.total) return null

  const { status, total, completed, sites = [] } = data
  const isRunning = status === 'running'

  return (
    <div className="crawl-panel">
      <button
        className="crawl-panel-header"
        onClick={() => setCollapsed((v) => !v)}
        aria-expanded={!collapsed}
      >
        <span className={`crawl-panel-icon ${isRunning ? 'is-running' : 'is-done'}`}>
          <GlobeIcon size={16} />
        </span>
        <span className="crawl-panel-title">
          {isRunning
            ? `Analyzing websites… ${completed}/${total}`
            : `${completed} website${completed === 1 ? '' : 's'} analyzed`}
        </span>
        {isRunning && (
          <span className="crawl-panel-progress">
            <span className="crawl-panel-bar" style={{ width: `${(completed / total) * 100}%` }} />
          </span>
        )}
        <span className={`crawl-panel-chevron ${collapsed ? '' : 'is-open'}`}>
          <ChevronDownIcon size={16} />
        </span>
      </button>

      <div className={`crawl-panel-body ${collapsed ? 'is-collapsed' : ''}`}>
        <div className="crawl-panel-list">
          {sites.map((site, i) => (
            <a
              key={i}
              className="crawl-site"
              href={site.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className={`crawl-site-status ${site.success ? 'ok' : 'fail'}`}>
                {site.success ? '✓' : '✕'}
              </span>
              <div className="crawl-site-info">
                <span className="crawl-site-name">{site.title || site.business}</span>
                <span className="crawl-site-url">{stripProtocol(site.url)}</span>
              </div>
            </a>
          ))}
          {isRunning && completed < total && (
            <div className="crawl-site crawl-site--pending">
              <span className="crawl-site-spinner" />
              <span className="crawl-site-name">Crawling next…</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function stripProtocol(url) {
  return String(url || '').replace(/^https?:\/\//, '').replace(/\/$/, '')
}
