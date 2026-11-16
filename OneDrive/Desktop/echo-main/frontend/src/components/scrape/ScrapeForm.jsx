import { useState } from 'react'

export default function ScrapeForm({
  keyword,
  onKeywordChange,
  radiusKm,
  onRadiusChange,
  center,
  onUseMyLocation,
  locating,
}) {
  const [showAdvanced, setShowAdvanced] = useState(false)

  return (
    <div className="scrape-form">
      <div className="scrape-field">
        <label className="scrape-label" htmlFor="scrape-keyword">
          What businesses are you looking for?
        </label>
        <input
          id="scrape-keyword"
          className="scrape-input"
          type="text"
          placeholder="e.g. dentists, plumbers, law firms…"
          value={keyword}
          onChange={(e) => onKeywordChange(e.target.value)}
          autoFocus
        />
      </div>

      <div className="scrape-field">
        <div className="scrape-label-row">
          <label className="scrape-label" htmlFor="scrape-radius">Search radius</label>
          <span className="scrape-radius-value">{radiusKm} km</span>
        </div>
        <input
          id="scrape-radius"
          className="scrape-slider"
          type="range"
          min="1"
          max="50"
          step="1"
          value={radiusKm}
          onChange={(e) => onRadiusChange(Number(e.target.value))}
        />
      </div>

      <div className="scrape-location-row">
        <div className="scrape-coords">
          <span className="scrape-coords-label">Center</span>
          <span className="scrape-coords-value">
            {center.lat.toFixed(5)}, {center.lng.toFixed(5)}
          </span>
        </div>
        <button
          type="button"
          className="scrape-location-btn"
          onClick={onUseMyLocation}
          disabled={locating}
        >
          {locating ? 'Locating…' : (<><CrosshairIcon /> Use my location</>)}
        </button>
      </div>

      {showAdvanced && <div className="scrape-advanced-note">Tip: drag the pin or click the map for precise targeting.</div>}
      <button type="button" className="scrape-advanced-toggle" onClick={() => setShowAdvanced((v) => !v)}>
        {showAdvanced ? 'Hide tips' : 'Show tips'}
      </button>
    </div>
  )
}

function CrosshairIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 2 }}>
      <circle cx="12" cy="12" r="7" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  )
}
