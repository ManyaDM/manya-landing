// dataLayer helper for service landings that are not /mapa-de-fugas.
// Mapa de Fugas keeps lib/mdf-analytics.js untouched; this module lets a landing push its own prefix
// (e.g. dw_) while tagging every event with the service name for GTM filters.

/** Returns track(event, data) → pushes { event: prefix + event, ...data, ...context }. */
export function createTracker(prefix, context = {}) {
  return function track(event, data = {}) {
    if (typeof window === 'undefined') return
    window.dataLayer = window.dataLayer || []
    window.dataLayer.push({ ...data, event: prefix + event, ...context })
  }
}
