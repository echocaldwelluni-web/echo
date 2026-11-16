/**
 * Ranks callable businesses by rating (desc) and returns the top-N indices.
 * Used by Assisted/Autopilot mode to pre-select a curated shortlist instead
 * of "every callable business" (the Manual-mode default).
 */
export function rankBusinesses(businesses, limit = 5) {
  return businesses
    .map((b, i) => ({ i, rating: parseFloat(b.rating) || 0, callable: b.callable }))
    .filter((b) => b.callable)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, limit)
    .map((b) => b.i)
}
