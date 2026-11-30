import 'server-only'
import { env } from './config'
import { decrypt } from './crypto'
import { availabilityFromEvents } from './blocks'

// Plain fetch against Google's REST endpoints (no googleapis dependency).
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const REVOKE_URL = 'https://oauth2.googleapis.com/revoke'
const CAL = 'https://www.googleapis.com/calendar/v3'
const USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo'
export const SCOPES = [
  'openid',
  'email',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.events.freebusy',
]
/** Admin sign-in also connects the calendar in the same consent (granular: calendar scopes may be declined). */
export const LOGIN_SCOPES = ['openid', 'email', 'profile', ...SCOPES.filter((s) => s.startsWith('https://'))]
const TIMEOUT = 10000

export class GoogleError extends Error {
  constructor(code, status) { super(code); this.code = code; this.status = status }
}

async function call(url, init = {}) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT), cache: 'no-store' })
  let data = null
  try { data = await res.json() } catch { /* empty body */ }
  if (!res.ok) {
    // Only Google's error code is surfaced; tokens and bodies are never logged.
    const code = (data && (data.error?.status || data.error?.message || data.error)) || 'http_' + res.status
    throw new GoogleError(String(code).slice(0, 120), res.status)
  }
  return data
}

/** Calendar connection consent (offline access to the staff member's calendar). */
export function buildAuthUrl({ state, loginHint }) {
  const u = new URL(AUTH_URL)
  u.searchParams.set('client_id', env.googleClientId)
  u.searchParams.set('redirect_uri', env.googleRedirectUri)
  u.searchParams.set('response_type', 'code')
  u.searchParams.set('scope', SCOPES.join(' '))
  u.searchParams.set('access_type', 'offline')
  u.searchParams.set('prompt', 'consent')
  u.searchParams.set('include_granted_scopes', 'true')
  u.searchParams.set('state', state)
  if (loginHint) u.searchParams.set('login_hint', loginHint)
  return u.toString()
}

/**
 * Admin sign-in (same client and redirect URI). hd is only a hint for the account chooser: the domain is
 * enforced server-side on the userinfo claims (see checkLoginIdentity in auth.js).
 * prompt 'select_account' avoids re-consent on every login (Google then sends no new refresh token and the
 * stored one is kept); the callback retries once with 'consent' when no refresh token exists anywhere.
 */
export function buildLoginUrl({ state, domain, prompt = 'select_account', loginHint }) {
  const u = new URL(AUTH_URL)
  u.searchParams.set('client_id', env.googleClientId)
  u.searchParams.set('redirect_uri', env.googleRedirectUri)
  u.searchParams.set('response_type', 'code')
  u.searchParams.set('scope', LOGIN_SCOPES.join(' '))
  u.searchParams.set('access_type', 'offline')
  u.searchParams.set('include_granted_scopes', 'true')
  u.searchParams.set('prompt', prompt)
  u.searchParams.set('hd', domain)
  u.searchParams.set('state', state)
  if (loginHint) u.searchParams.set('login_hint', loginHint)
  return u.toString()
}

/** OpenID Connect userinfo for an access token → { email, email_verified, hd, sub, name }. */
export async function fetchUserInfo(accessToken) {
  const d = await call(USERINFO_URL, { headers: { Authorization: 'Bearer ' + accessToken } })
  return { email: d?.email, email_verified: d?.email_verified, hd: d?.hd, sub: d?.sub, name: d?.name }
}

/** Exchanges an authorization code. Returns { refreshToken, accessToken, expiresIn, email, emailVerified, scope }. */
export async function exchangeCode(code) {
  const data = await call(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.googleClientId,
      client_secret: env.googleClientSecret,
      redirect_uri: env.googleRedirectUri,
      grant_type: 'authorization_code',
    }),
  })
  // The id_token comes straight from Google's token endpoint over TLS, so decoding its claims is sufficient here.
  let claims = {}
  try { claims = JSON.parse(Buffer.from(String(data.id_token).split('.')[1], 'base64url').toString('utf8')) } catch { /* no id_token */ }
  return {
    refreshToken: data.refresh_token || '',
    accessToken: data.access_token,
    expiresIn: data.expires_in,
    scope: data.scope || '',
    email: String(claims.email || '').toLowerCase(),
    emailVerified: claims.email_verified === true || claims.email_verified === 'true',
  }
}

export async function revokeToken(token) {
  await call(REVOKE_URL + '?token=' + encodeURIComponent(token), {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  })
}

// ---- access tokens (in-memory cache per staff member)
const tokenCache = new Map() // staffId → { token, exp, src }

export function forgetAccessToken(staffId) { tokenCache.delete(staffId) }

export async function accessTokenFor(staff) {
  const hit = tokenCache.get(staff.id)
  // `src` ties the cache entry to the stored refresh token, so a reconnect invalidates it.
  if (hit && hit.src === staff.refresh_token_enc && hit.exp - 60000 > Date.now()) return hit.token
  if (!staff.refresh_token_enc) throw new GoogleError('not_connected', 0)
  const refreshToken = decrypt(staff.refresh_token_enc, env.encryptionKey)
  const data = await call(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.googleClientId,
      client_secret: env.googleClientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  })
  tokenCache.set(staff.id, { token: data.access_token, exp: Date.now() + (data.expires_in || 3600) * 1000, src: staff.refresh_token_enc })
  return data.access_token
}

const EVENT_FIELDS = 'nextPageToken,items(id,status,summary,start,end,transparency,organizer(email,self),attendees(email,self,resource,responseStatus))'
const MAX_PAGES = 10

/** Timed and all-day events of the token owner's primary calendar overlapping [timeMin, timeMax), all pages. */
async function listPrimaryEvents(token, timeMin, timeMax) {
  const items = []
  let pageToken = ''
  for (let page = 0; page < MAX_PAGES; page++) {
    const u = new URL(CAL + '/calendars/primary/events')
    u.searchParams.set('timeMin', timeMin)
    u.searchParams.set('timeMax', timeMax)
    u.searchParams.set('singleEvents', 'true')
    u.searchParams.set('orderBy', 'startTime')
    u.searchParams.set('maxResults', '2500')
    u.searchParams.set('fields', EVENT_FIELDS)
    if (pageToken) u.searchParams.set('pageToken', pageToken)
    const data = await call(u.toString(), { headers: { Authorization: 'Bearer ' + token } })
    items.push(...(data?.items || []))
    pageToken = data?.nextPageToken || ''
    if (!pageToken) return items
  }
  // Never offer slots from a partial read: a missing page could hide a conflict.
  throw new GoogleError('too_many_events', 0)
}

/**
 * Availability blocks and busy ranges for many staff members, each read from their own primary calendar
 * with their own token (events.list, not freeBusy: see blocks.js for why).
 * @returns Map staffId → { blocks, busy } (staff whose calendar could not be read are absent)
 */
export async function availabilityForStaff(staffList, timeMin, timeMax) {
  const result = new Map()
  await Promise.all(staffList.map(async (s) => {
    try {
      const token = await accessTokenFor(s)
      const events = await listPrimaryEvents(token, timeMin, timeMax)
      result.set(s.id, availabilityFromEvents(events, s.email, s.timezone || 'America/Lima'))
    } catch (e) {
      console.error('[agenda] calendar events failed for staff', s.id, e.code || e.message)
    }
  }))
  return result
}

/**
 * Creates an event and emails the invitation to attendees. The event gets a Google Meet link only when it
 * carries conferenceData (virtual meetings); meetLink is '' otherwise.
 */
export async function createEvent(token, event) {
  const ev = await call(CAL + '/calendars/primary/events?conferenceDataVersion=1&sendUpdates=all', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(event),
  })
  const meet = ev.hangoutLink || ev.conferenceData?.entryPoints?.find((p) => p.entryPointType === 'video')?.uri || ''
  return { id: ev.id, htmlLink: ev.htmlLink || '', meetLink: meet }
}

/**
 * Replaces the description of an existing event without re-sending invitations (sendUpdates=none).
 * Used to add the Meet link that only exists after the booking event has been created.
 */
export async function updateEventDescription(token, eventId, description) {
  return call(CAL + '/calendars/primary/events/' + encodeURIComponent(eventId) + '?sendUpdates=none', {
    method: 'PATCH',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ description: String(description || '').slice(0, 8000) }),
  })
}
