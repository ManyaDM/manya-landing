import { json, readJson } from '@/lib/agenda/http'
import { clientIp, createRateLimiter } from '@/lib/agenda/ratelimit'
import { cleanChoice, cleanClickIds, cleanPageUrl, cleanUtms, leadLabels, qualify, validateLead } from '@/lib/agenda/validation'
import { toZonedIso } from '@/lib/agenda/slots'
import { sendToMake } from '@/lib/agenda/webhook'
import { eventIds, hashedUserData } from '@/lib/tracking'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const limiter = createRateLimiter({ windowMs: 10 * 60_000, max: 10 })

/**
 * POST /api/agenda/lead — every completed form (fit or not) is forwarded to Make as
 * type 'mapa_de_fugas_lead'. Bookings arrive later as 'mapa_de_fugas_booking' with the same lead_id.
 * body: { lead: {...form fields, lead_id}, utms, page_url, honeypot } → { ok }
 * Variant B (lead.variant 'B') re-sends the same lead with choice: 'llamada' when the visitor asks for a
 * call instead of booking; that event carries `choice: 'llamada'`. Without it the payload is unchanged.
 */
export async function POST(request) {
  const rl = limiter.check(clientIp(request))
  if (!rl.ok) return json({ error: 'rate_limited' }, 429, { 'Retry-After': String(rl.retryAfter) })
  const body = await readJson(request)
  if (!body) return json({ error: 'invalid_body' }, 400)
  if (body.honeypot) return json({ ok: true })

  const v = validateLead(body.lead)
  if (!v.ok) return json({ error: 'invalid_lead', fields: v.errors }, 400)
  const fit = qualify(v.lead)
  const choice = cleanChoice(body.choice, v.lead)
  await sendToMake({
    type: 'mapa_de_fugas_lead',
    // Same event_id and hashes as the browser's mdf_form_qualified push, for CAPI / Google deduplication.
    event_id: eventIds(v.lead.lead_id).lead,
    ...(choice ? { choice } : {}),
    lead: v.lead,
    lead_labels: leadLabels(v.lead),
    fit,
    utms: cleanUtms(body.utms),
    click_ids: cleanClickIds(body.click_ids),
    user_data: await hashedUserData(v.lead),
    client: { ip_address: clientIp(request), user_agent: (request.headers.get('user-agent') || '').slice(0, 500) },
    page_url: cleanPageUrl(body.page_url) || cleanPageUrl(request.headers.get('referer')),
    created_at: toZonedIso(Date.now()), // hora de Lima (-05:00)
  })
  return json({ ok: true })
}
