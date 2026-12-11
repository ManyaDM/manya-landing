// Names the calendar event created for a booking. Pure (no I/O) so it can be unit tested.
//
// The booking is a separate event that overlaps the staff member's availability block ("30 min" events,
// see blocks.js); the block itself is never edited. The booking title always starts with the product name
// and is disarmed so it can never be read back as an availability block, even when the client is called
// "30 minutos SAC" or the company contains "30 min".
import { AVAILABILITY_TITLE_RE, isAvailabilityTitle } from './blocks.js'
import { DEFAULT_SERVICE, serviceConfig } from './service-config.js'
import { OFFICE_ADDRESS, describeLead } from './validation.js'

export const BOOKING_TITLE_PREFIX = serviceConfig(DEFAULT_SERVICE).calendarTitle
export const BOOKING_TITLE_MAX = 120
const TITLE_SEPARATOR = ' · '
const MODALITY_LABEL = Object.freeze({ presencial: 'Presencial', virtual: 'Virtual' })

const clean = (v) => String(v ?? '')
  .replace(/[\u0000-\u001f\u007f]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()

/**
 * Breaks any availability token ("30 min", "30 minutos", "30 minutes") in `text` so the booking title
 * cannot match AVAILABILITY_TITLE_RE. The whitespace inside a token becomes a hyphen ("30-minutos").
 */
function disarmAvailability(text) {
  let out = String(text ?? '')
  out = out.replace(new RegExp(AVAILABILITY_TITLE_RE.source, 'gi'), (m) => m.replace(/\s+/g, '-'))
  // The matcher strips accents before testing, the regex above does not: break any leftover "30 min".
  if (isAvailabilityTitle(out)) out = out.replace(/(?<![\d:.,])\b30(?=\s*m)/gi, '30-')
  return out
}

const titlePart = (value) => disarmAvailability(clean(value))

/**
 * "Mapa de Fugas · {nombre} ({empresa}) · {Presencial|Virtual}" (or the service's calendar title).
 * The company is omitted when empty, every part is trimmed and the result is capped at 120 characters
 * without dropping the modality. The result never matches the "30 min" availability matcher.
 */
export function bookingEventTitle(lead, modality = 'virtual', service = DEFAULT_SERVICE) {
  const name = titlePart(lead?.nombre) || 'Cliente'
  const company = titlePart(lead?.empresa)
  const who = company ? `${name} (${company})` : name
  const label = MODALITY_LABEL[modality] || MODALITY_LABEL.virtual
  const prefix = serviceConfig(service).calendarTitle + TITLE_SEPARATOR
  const suffix = TITLE_SEPARATOR + label
  const budget = Math.max(0, BOOKING_TITLE_MAX - prefix.length - suffix.length)
  const whoTrimmed = who.length > budget ? who.slice(0, budget).trim() : who
  let title = clean(prefix + whoTrimmed + suffix)
  if (isAvailabilityTitle(title)) title = disarmAvailability(title)
  return title.slice(0, BOOKING_TITLE_MAX)
}

function fugasText(fugas) {
  if (Array.isArray(fugas)) return fugas.map((f) => clean(f)).filter(Boolean).join(', ')
  return clean(fugas)
}

/**
 * Calendar description for a booking: modality, contact, RUC, selected leaks, recorrido, the office
 * address (in person) or the Meet link (virtual), the profile answers and the fit level. It never
 * receives or prints UTMs or click IDs.
 */
export function bookingEventDescription({ lead = {}, modality = 'virtual', meetLink = '', fit = null, service = DEFAULT_SERVICE } = {}) {
  const inPerson = modality === 'presencial'
  const lines = [
    serviceConfig(service).descriptionIntro,
    '',
    'Modalidad: ' + (inPerson ? 'Presencial · ' + OFFICE_ADDRESS : 'Virtual (Google Meet)'),
  ]
  if (lead.telefono) lines.push('WhatsApp: ' + clean(lead.telefono))
  if (lead.correo) lines.push('Correo: ' + clean(lead.correo))
  if (lead.ruc) lines.push('RUC: ' + clean(lead.ruc))
  const fugas = fugasText(lead.fugas)
  if (fugas) lines.push('Fugas seleccionadas: ' + fugas)
  if (lead.recorrido) lines.push('Recorrido: ' + clean(lead.recorrido))
  // Variant B only (A never sends these): what the business does and the stage the form was opened from.
  if (lead.negocio) lines.push('Negocio: ' + clean(lead.negocio))
  if (lead.etapa) lines.push('Etapa: ' + clean(lead.etapa))
  if (!inPerson && meetLink) lines.push('Meet: ' + clean(meetLink))
  // Profile answers, without repeating the contact lines above.
  const profile = describeLead(lead).filter((line) => !/^(WhatsApp|Correo):/.test(line))
  if (profile.length) lines.push('', ...profile)
  if (fit?.level) lines.push('', 'Calificación: ' + fit.level)
  return lines.join('\n').slice(0, 7000)
}
