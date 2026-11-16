// Preferred columns (in order) with friendly headers. Only those present render.
const PREFERRED_COLUMNS = [
  { key: 'title', label: 'Name' },
  { key: 'category', label: 'Category' },
  { key: 'address', label: 'Address' },
  { key: 'phone', label: 'Phone' },
  { key: 'website', label: 'Website' },
  { key: 'review_rating', label: 'Rating' },
  { key: 'review_count', label: 'Reviews' },
]

export default function ScrapeResultsTable({ results }) {
  if (!results || results.length === 0) {
    return (
      <div className="scrape-results-empty">
        No businesses found. Try a different keyword or a larger radius.
      </div>
    )
  }

  const available = new Set(Object.keys(results[0]))
  let columns = PREFERRED_COLUMNS.filter((c) => available.has(c.key))
  // Fall back to whatever columns exist if none of the preferred ones matched.
  if (columns.length === 0) {
    columns = Object.keys(results[0]).slice(0, 6).map((key) => ({ key, label: key }))
  }

  return (
    <div className="scrape-results">
      <div className="scrape-results-header">
        <span className="scrape-results-count">{results.length} businesses found</span>
      </div>
      <div className="scrape-results-scroll">
        <table className="scrape-table">
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.key}>{col.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {results.map((row, i) => (
              <tr key={i}>
                {columns.map((col) => (
                  <td key={col.key}>{renderCell(col.key, row[col.key])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function renderCell(key, value) {
  if (value === null || value === undefined || value === '') return <span className="cell-empty">—</span>

  if (key === 'website') {
    const href = String(value).startsWith('http') ? value : `https://${value}`
    return <a href={href} target="_blank" rel="noopener noreferrer" className="cell-link">{stripProtocol(value)}</a>
  }
  if (key === 'phone') {
    return <a href={`tel:${value}`} className="cell-link">{value}</a>
  }
  return String(value)
}

function stripProtocol(url) {
  return String(url).replace(/^https?:\/\//, '').replace(/\/$/, '')
}
