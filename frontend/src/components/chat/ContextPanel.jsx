import { useState } from 'react'
import { useChat } from '../../context/ChatContext'
import BusinessTable from './BusinessTable'
import { GlobeIcon } from './icons'

const mapsUrl = (p) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([p.title, p.address].filter(Boolean).join(' '))}`
const domain = (u) => String(u || '').replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '')

/**
 * Right-hand details panel: what Echo found for this chat and how far the
 * website reading has got. Kept out of the conversation column so the chat
 * stays clean.
 */
export default function ContextPanel({ crawlData, onClose }) {
  const { activeMeta } = useChat()
  const [tableOpen, setTableOpen] = useState(false)
  const [sitesOpen, setSitesOpen] = useState(false)
  const places = activeMeta?.results || []
  const count = activeMeta?.result_count ?? places.length
  const running = crawlData?.status === 'running'
  const sites = crawlData?.sites || []

  return (
    <aside className="ctxp" aria-label="Details">
      <div className="ctxp-head">
        <div>
          <h2 className="ctxp-title">{count} {count === 1 ? 'place' : 'places'}</h2>
          <p className="ctxp-sub">
            {activeMeta?.keyword ? <>for {activeMeta.keyword}</> : null}
            {activeMeta?.location && activeMeta.location !== 'near you' ? <> in {activeMeta.location}</> : <> near you</>}
          </p>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Hide details" title="Hide details">
          <ChevronRight />
        </button>
      </div>

      {crawlData?.total ? (
        <button
          type="button"
          className={`ctxp-sites ${running ? 'is-running' : ''}`}
          onClick={() => setSitesOpen((v) => !v)}
          aria-expanded={sitesOpen}
        >
          <GlobeIcon size={15} />
          <span className="ctxp-sites-label">
            {running ? `Reading websites ${crawlData.completed}/${crawlData.total}` : `${crawlData.completed} of ${crawlData.total} websites read`}
          </span>
          <span className="ctxp-sites-bar"><span style={{ width: `${(crawlData.completed / crawlData.total) * 100}%` }} /></span>
        </button>
      ) : null}

      {sitesOpen && sites.length > 0 && (
        <ul className="ctxp-sitelist">
          {sites.map((s, i) => (
            <li key={i}>
              <span className={`ctxp-site-dot ${s.success ? 'ok' : 'fail'}`} />
              <a href={s.url} target="_blank" rel="noopener noreferrer">{s.business || domain(s.url)}</a>
            </li>
          ))}
        </ul>
      )}

      {places.length > 0 && (
        <button type="button" className="ctxp-table" onClick={() => setTableOpen(true)}>
          <TableIcon />
          Open as a table
        </button>
      )}

      <ul className="ctxp-list">
        {places.map((p, i) => (
          <li key={i}>
            <a className="ctxp-place" href={p.website || mapsUrl(p)} target="_blank" rel="noopener noreferrer" title={p.website ? `Open ${p.website}` : 'Open in Google Maps'}>
              <span className="ctxp-place-top">
                <span className="ctxp-place-name">{p.title || 'Unnamed'}</span>
                {p.review_rating != null && <span className="ctxp-place-rating">★ {Number(p.review_rating).toFixed(1)}</span>}
              </span>
              <span className="ctxp-place-meta">
                {p.open_now === true && <span className="ctxp-open">Open now</span>}
                {p.category && <span>{p.category}</span>}
                {p.website ? <span>{domain(p.website)}</span> : <span>Maps listing</span>}
              </span>
            </a>
          </li>
        ))}
      </ul>

      {tableOpen && (
        <BusinessTable places={places} keyword={activeMeta?.keyword} onClose={() => setTableOpen(false)} />
      )}
    </aside>
  )
}

function ChevronRight() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 6l6 6-6 6" />
    </svg>
  )
}
function TableIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 10h18M3 15h18M9 4v16" />
    </svg>
  )
}
