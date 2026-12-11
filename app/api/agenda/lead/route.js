import { json, readJson } from '@/lib/agenda/http'
import { clientIp, createRateLimiter } from '@/lib/agenda/ratelimit'
import { cleanChoice, cleanClickIds, cleanPageUrl, cleanUtms, leadLabels, qualify, validateLead } from '@/lib/agenda/validation'
import { DEFAULT_SERVICE, normalizeService, serviceConfig } from '@/lib/agenda/service-config'
import { toZonedIso } from '@/lib/agenda/slots'
import { sendToMake } from '@/lib/agenda/webhook'
import { eventIds, hashedUserData } from '@/lib/tracking'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const limiter = createRateLimiter({ windowMs: 10 * 60_000, max: 10 })

/**
 * POST /api/agenda/lead — every completed form (fit or not) is forwarded to Make.
 * body: { lead: {...form fields, lead_id}, service?, utms, page_url, honeypot } → { ok }
 * `service` defaults to mapa-de-fugas; Desarrollo Web sends 'desarrollo-web'. The Make type and event id
 * prefix come from lib/agenda/service-config.js, so Mapa de Fugas keeps its exact previous payload.
 * Variant B (lead.variant 'B') re-sends the same lead with choice: 'llamada' when the visitor asks for a
 * call instead of booking; that event carries `choice: 'llamada'`. Without it the payload is unchanged.
 */
export async function POST(request) {
  const rl = limiter.check(clientIp(request))
  if (!rl.ok) return json({ error: 'rate_limited' }, 429, { 'Retry-After': String(rl.retryAfter) })
  const body = await readJson(request)
  if (!body) return json({ error: 'invalid_body' }, 400)
  if (body.honeypot) return json({ ok: true })

  const service = normalizeService(body.service)
  const config = serviceConfig(service)
  const v = validateLead(body.lead, service)
  if (!v.ok) return json({ error: 'invalid_lead', fields: v.errors }, 400)
  const fit = qualify(v.lead, service)
  const choice = cleanChoice(body.choice, v.lead)
  await sendToMake({
    type: config.makeLeadType,
    // Same event_id and hashes as the browser's form_qualified push, for CAPI / Google deduplication.
    event_id: eventIds(v.lead.lead_id, service).lead,
    ...(service !== DEFAULT_SERVICE ? { service } : {}),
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
