import { useEffect, useState } from 'react'
import { useChat } from '../../context/ChatContext'
import { useScrapeJob } from './useScrapeJob'
import ScrapeMap from './ScrapeMap'
import ScrapeForm from './ScrapeForm'
import ScrapeStatus from './ScrapeStatus'
import ScrapeResultsTable from './ScrapeResultsTable'

const DEFAULT_CENTER = { lat: 40.7128, lng: -74.006 } // New York City
const DEFAULT_ZOOM = 12

export default function ScrapeModal() {
  const { closeScrapeModal, createChatFromScrape } = useChat()
  const scrape = useScrapeJob()

  const [keyword, setKeyword] = useState('')
  const [center, setCenter] = useState(DEFAULT_CENTER)
  const [recenter, setRecenter] = useState(null)
  const [radiusKm, setRadiusKm] = useState(10)
  const [zoom, setZoom] = useState(DEFAULT_ZOOM)
  const [locating, setLocating] = useState(false)

  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState(null)

  // Try to center on the user's location once on open (best-effort).
  useEffect(() => {
    handleUseMyLocation()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function handleUseMyLocation() {
    if (!navigator.geolocation) return
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const c = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        setCenter(c)
        setRecenter({ ...c }) // fresh object → triggers map flyTo
        setLocating(false)
      },
      () => setLocating(false),
      { timeout: 8000 },
    )
  }

  const isScraping = scrape.status === 'submitting' || scrape.status === 'running'
  const isDone = scrape.status === 'done'
  const canScrape = keyword.trim().length > 0 && !isScraping

  const handleScrape = () => {
    if (!canScrape) return
    setCreateError(null)
    scrape.start({
      keyword: keyword.trim(),
      lat: center.lat,
      lng: center.lng,
      radius_km: radiusKm,
      zoom,
    })
  }

  const handleContinue = async () => {
    setCreateError(null)
    setCreating(true)
    try {
      const scrapedMaps = isDone
        ? {
            keyword: keyword.trim(),
            lat: center.lat,
            lng: center.lng,
            radius_km: radiusKm,
            zoom,
            result_count: scrape.resultCount,
            results: scrape.results,
            scraped_at: new Date().toISOString(),
          }
        : null
      await createChatFromScrape({
        sessionName: keyword.trim() || undefined,
        scrapedMaps,
      })
      // On success the context closes the modal.
    } catch (err) {
      setCreateError(err.message || 'Failed to create chat.')
      setCreating(false)
    }
  }

  return (
    <div className="scrape-overlay" role="dialog" aria-modal="true">
      <div className="scrape-modal">
        <header className="scrape-modal-header">
          <div>
            <h2 className="scrape-modal-title">Start a new scrape</h2>
            <p className="scrape-modal-subtitle">
              Find businesses on Google Maps by keyword and location.
            </p>
          </div>
          <button className="scrape-close" onClick={closeScrapeModal} aria-label="Close">✕</button>
        </header>

        <div className="scrape-modal-body">
          {scrape.status === 'idle' && (
            <div className="scrape-setup">
              <ScrapeForm
                keyword={keyword}
                onKeywordChange={setKeyword}
                radiusKm={radiusKm}
                onRadiusChange={setRadiusKm}
                center={center}
                onUseMyLocation={handleUseMyLocation}
                locating={locating}
              />
              <ScrapeMap
                center={center}
                radiusKm={radiusKm}
                zoom={zoom}
                recenter={recenter}
                onPick={setCenter}
                onZoom={setZoom}
              />
            </div>
          )}

          {scrape.status === 'failed' && (
            <ScrapeStatus keyword={keyword} error={scrape.error} onRetry={handleScrape} />
          )}

          {(isScraping || isDone) && (
            scrape.results.length > 0 ? (
              <div className="scrape-done">
                {isDone ? (
                  <button className="scrape-back" onClick={scrape.reset}>← Edit search</button>
                ) : (
                  <div className="scrape-streaming">
                    <span className="scrape-streaming-dot" />
                    Scraping “{keyword}”… {scrape.resultCount} found
                  </div>
                )}
                <ScrapeResultsTable results={scrape.results} />
              </div>
            ) : (
              // No rows yet — show the spinner until the first business arrives.
              <ScrapeStatus keyword={keyword} elapsed={scrape.elapsed} />
            )
          )}
        </div>

        <footer className="scrape-modal-footer">
          {createError && <span className="scrape-footer-error">{createError}</span>}
          <div className="scrape-footer-actions">
            <button className="scrape-btn scrape-btn--ghost" onClick={closeScrapeModal} disabled={creating}>
              Cancel
            </button>
            <button
              className="scrape-btn scrape-btn--secondary"
              onClick={handleScrape}
              disabled={!canScrape || creating}
            >
              {isDone ? 'Re-scrape' : isScraping ? 'Scraping…' : 'Scrape'}
            </button>
            <button
              className="scrape-btn scrape-btn--primary"
              onClick={handleContinue}
              disabled={isScraping || creating}
            >
              {creating ? 'Creating…' : 'Continue'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}
