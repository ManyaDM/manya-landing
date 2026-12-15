// Per-service behaviour for the shared agenda engine.
//
// Mapa de Fugas keeps every string and event id it had before; the new landing for Desarrollo Web
// gets its own Make types, event-id prefix, calendar title and description. A request without a
// `service` key is treated as Mapa de Fugas, so old clients keep working unchanged.

export const DEFAULT_SERVICE = 'mapa-de-fugas'

export const SERVICES = Object.freeze({
  'mapa-de-fugas': Object.freeze({
    key: 'mapa-de-fugas',
    makeLeadType: 'mapa_de_fugas_lead',
    makeBookingType: 'mapa_de_fugas_booking',
    eventPrefix: 'mdf',
    calendarTitle: 'Mapa de Fugas',
    descriptionIntro: 'Evaluación gratuita del Mapa de Fugas, agendada desde go.manya.pe/mapa-de-fugas.',
    // Mapa de Fugas qualifies by monthly ad spend; a web project does not.
    qualifiesByPauta: true,
  }),
  'desarrollo-web': Object.freeze({
    key: 'desarrollo-web',
    makeLeadType: 'desarrollo_web_lead',
    makeBookingType: 'desarrollo_web_booking',
    eventPrefix: 'dweb',
    calendarTitle: 'Desarrollo Web',
    descriptionIntro: 'Reunión de desarrollo web con Manya, agendada desde go.manya.pe/desarrollo-web.',
    qualifiesByPauta: false,
  }),
  'trazabilidad-comercial': Object.freeze({
    key: 'trazabilidad-comercial',
    makeLeadType: 'trazabilidad_comercial_lead',
    makeBookingType: 'trazabilidad_comercial_booking',
    eventPrefix: 'tc',
    calendarTitle: 'Trazabilidad Comercial',
    descriptionIntro: 'Reunión de trazabilidad comercial con Manya, agendada desde go.manya.pe/trazabilidad-comercial.',
    qualifiesByPauta: false,
  }),
})

/** Known service key, or Mapa de Fugas for a missing/unknown value. */
export function normalizeService(value) {
  return Object.prototype.hasOwnProperty.call(SERVICES, value) ? value : DEFAULT_SERVICE
}

export function serviceConfig(value) {
  return SERVICES[normalizeService(value)]
}
