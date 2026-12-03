// dataLayer events of /mapa-de-fugas (prefix mdf_), shared by both variants of its A/B test
// (docs/ab-test-mapa-de-fugas.md). Every push carries `ab_variant` ('A' | 'B'), so any GTM trigger or tag
// can split by variant without reading the ab_mapa cookie.
//
// Event names and fields are the same in A and B, so the existing GTM triggers fire for both. The only
// event added for the test is mdf_ab_conversion: { conversion: 'lead' | 'booking', ab_variant, level,
// event_id }, pushed together with mdf_form_qualified (lead) and mdf_booking_success (booking).

export const AB_VARIANTS = ['A', 'B']

/** Returns track(event, data) for one variant. `ab_variant` always wins over a key in `data`. */
export function createTracker(variant) {
  const abVariant = AB_VARIANTS.includes(variant) ? variant : 'A'
  return function track(event, data = {}) {
    if (typeof window === 'undefined') return
    window.dataLayer = window.dataLayer || []
    window.dataLayer.push({ event: 'mdf_' + event, ...data, ab_variant: abVariant })
  }
}
