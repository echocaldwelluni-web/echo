import { useEffect } from 'react'

const normUrl = (u) => String(u || '').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '')
const mapsUrl = (p) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([p.title, p.address].filter(Boolean).join(' '))}`

/** Every business for this chat in one table, with whatever the website read turned up. */
export default function BusinessTable({ places, keyword, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="biz-overlay" role="dialog" aria-modal="true" aria-labelledby="biz-title" onClick={onClose}>
      <div className="biz-modal" onClick={(e) => e.stopPropagation()}>
        <header className="biz-header">
          <div>
            <h2 id="biz-title" className="biz-title">{places.length} {places.length === 1 ? 'place' : 'places'}{keyword ? ` for ${keyword}` : ''}</h2>
            <p className="biz-sub">Everything Echo found, in one view. Click a name to open its website.</p>
          </div>
          <button type="button" className="biz-close" onClick={onClose} aria-label="Close">✕</button>
        </header>
        <div className="biz-scroll">
          <table className="biz-table">
            <thead>
              <tr>
                <th>Business</th>
                <th>Rating</th>
                <th>Open</th>
                <th>Phone</th>
                <th>Address</th>
              </tr>
            </thead>
            <tbody>
              {places.map((p, i) => {
                return (
                  <tr key={i}>
                    <td className="biz-name-cell">
                      <a href={p.website || mapsUrl(p)} target="_blank" rel="noopener noreferrer" className="biz-name">{p.title || 'Unnamed'}</a>
                      {p.category && <div className="biz-cat">{p.category}</div>}
                      {p.website && <div className="biz-site">{normUrl(p.website)}</div>}
                    </td>
                    <td className="biz-nowrap">
                      {p.review_rating != null ? <>★ {Number(p.review_rating).toFixed(1)}{p.review_count != null && <span className="biz-muted"> ({p.review_count})</span>}</> : <span className="biz-muted">–</span>}
                    </td>
                    <td className="biz-nowrap">
                      {p.open_now === true ? <span className="biz-open">Open now</span> : p.open_now === false ? <span className="biz-muted">Closed</span> : <span className="biz-muted">–</span>}
                      {Array.isArray(p.hours) && p.hours.length > 0 && (
                        <details className="biz-hours"><summary>Hours</summary><ul>{p.hours.map((h) => <li key={h}>{h}</li>)}</ul></details>
                      )}
                    </td>
                    <td className="biz-nowrap">{p.phone ? <a href={`tel:${p.phone}`} className="biz-link">{p.phone}</a> : <span className="biz-muted">No number</span>}</td>
                    <td className="biz-addr">{p.address ? <a href={mapsUrl(p)} target="_blank" rel="noopener noreferrer" className="biz-link">{p.address}</a> : <span className="biz-muted">–</span>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
