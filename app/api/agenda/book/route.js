import { bookingConfigured } from '@/lib/agenda/config'
import { json, readJson } from '@/lib/agenda/http'
import { clientIp, createRateLimiter } from '@/lib/agenda/ratelimit'
import { AgendaError, bookSlot } from '@/lib/agenda/service'
import { DEFAULT_SERVICE, normalizeService, serviceConfig } from '@/lib/agenda/service-config'
import { DISPLAY_TZ, spokenDate, spokenTime, toZonedIso } from '@/lib/agenda/slots'
import { OFFICE_ADDRESS, cleanClickIds, cleanPageUrl, cleanUtms, leadLabels, qualify, validateLead, validateModality } from '@/lib/agenda/validation'
import { sendToMake } from '@/lib/agenda/webhook'
import { eventIds, hashedUserData } from '@/lib/tracking'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const limiter = createRateLimiter({ windowMs: 10 * 60_000, max: 5 })

/**
 * POST /api/agenda/book
 * body: { start: ISO, lead: {...form fields}, modality: 'presencial'|'virtual' (default 'virtual'), utms: {...}, page_url, honeypot }
 * → { ok, start, end, minutes, meet_link, modality } (minutes = the assigned person's meeting length; meet_link '' in person)
 */
export async function POST(request) {
  if (!bookingConfigured()) return json({ error: 'not_configured' }, 503)
  const rl = limiter.check(clientIp(request))
  if (!rl.ok) return json({ error: 'rate_limited' }, 429, { 'Retry-After': String(rl.retryAfter) })

  const body = await readJson(request)
  if (!body) return json({ error: 'invalid_body' }, 400)
  // Bots that fill the hidden field get a plausible success and nothing is booked.
  if (body.honeypot) return json({ ok: true, start: body.start || null, end: null, minutes: null, meet_link: '', modality: validateModality(body.modality).modality || 'virtual' })

  const startMs = typeof body.start === 'string' ? Date.parse(body.start) : NaN
  if (!Number.isFinite(startMs) || startMs % 60000 !== 0) return json({ error: 'invalid_start' }, 400)
  const service = normalizeService(body.service)
  const config = serviceConfig(service)
  const v = validateLead(body.lead, service)
  if (!v.ok) return json({ error: 'invalid_lead', fields: v.errors }, 400)
  const fit = qualify(v.lead, service)
  if (fit.level === 'no_apto') return json({ error: 'not_eligible' }, 403)
  const mod = validateModality(body.modality)
  if (!mod.ok) return json({ error: 'invalid_modality' }, 400)
  const utms = cleanUtms(body.utms)
  const clickIds = cleanClickIds(body.click_ids)
  const pageUrl = cleanPageUrl(body.page_url) || cleanPageUrl(request.headers.get('referer'))

  let result
  try {
    result = await bookSlot({ startMs, lead: v.lead, fit, utms, clickIds, pageUrl, modality: mod.modality, service })
  } catch (e) {
    if (e instanceof AgendaError) return json({ error: e.code }, e.status)
    console.error('[agenda] booking failed', e.message)
    return json({ error: 'server_error' }, 500)
  }

  const start = new Date(result.startMs).toISOString()
  const end = new Date(result.endMs).toISOString()
  // Make is notified after the booking is safe in the calendar; its failure never fails the booking.
  // Same shape as mapa_de_fugas_lead plus `booking`. Times sent to Make are ISO 8601 in Lima (-05:00);
  // the *_texto fields are ready for WhatsApp/email templates. The browser response keeps UTC.
  await sendToMake({
    type: config.makeBookingType,
    // Same event_id and hashes as the browser's booking_success push, for CAPI / Google deduplication.
    event_id: eventIds(v.lead.lead_id, service).booking,
    ...(service !== DEFAULT_SERVICE ? { service } : {}),
    lead: v.lead,
    lead_labels: leadLabels(v.lead),
    fit,
    booking: {
      id: result.bookingId,
      start: toZonedIso(result.startMs),
      end: toZonedIso(result.endMs),
      fecha_texto: spokenDate(result.startMs),
      hora_texto: spokenTime(result.startMs),
      hora_fin_texto: spokenTime(result.endMs),
      minutes: result.minutes,
      timezone: DISPLAY_TZ, // start/end above are always expressed in Lima, whatever the staff member's zone
      staff_name: result.staff.name,
      staff_email: result.staff.email,
      meet_link: result.meetLink,
      modality: result.modality, // 'presencial' | 'virtual'
      location: result.modality === 'presencial' ? OFFICE_ADDRESS : '',
      event_id: result.eventId,
    },
    utms,
    click_ids: clickIds,
    user_data: await hashedUserData(v.lead),
    client: { ip_address: clientIp(request), user_agent: (request.headers.get('user-agent') || '').slice(0, 500) },
    page_url: pageUrl,
    created_at: toZonedIso(Date.now()), // hora de Lima (-05:00)
  })

  return json({ ok: true, start, end, minutes: result.minutes, meet_link: result.meetLink, modality: result.modality })
}
