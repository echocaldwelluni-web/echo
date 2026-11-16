// Live status panel shown while a scrape job runs.
export default function ScrapeStatus({ keyword, elapsed, error, onRetry }) {
  if (error) {
    return (
      <div className="scrape-status scrape-status--error">
        <div className="scrape-status-icon">
          <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <path d="M12 9v4M12 17h.01" />
          </svg>
        </div>
        <h3 className="scrape-status-title">Scrape failed</h3>
        <p className="scrape-status-text">{error}</p>
        {onRetry && (
          <button className="scrape-btn scrape-btn--secondary" onClick={onRetry}>
            Try again
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="scrape-status">
      <div className="scrape-status-spinner" />
      <h3 className="scrape-status-title">Scraping “{keyword}”…</h3>
      <p className="scrape-status-text">
        Searching Google Maps for matching businesses. This can take a minute or two.
      </p>
      <div className="scrape-status-timer">{formatElapsed(elapsed)} elapsed</div>
    </div>
  )
}

function formatElapsed(seconds) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}
