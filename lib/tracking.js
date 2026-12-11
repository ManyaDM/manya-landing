// Hashed user data for Google Ads enhanced conversions and the Meta Conversions API.
// Isomorphic (browser and Node both expose crypto.subtle), so the hashes pushed to GTM and the ones sent
// to Make are byte-for-byte identical. Plain PII never goes to the dataLayer: only SHA-256 hex digests.
//
// Normalization follows each platform's rules:
// - Google: email trimmed + lowercase, dots removed before @gmail.com / @googlemail.com; phone in E.164 (+51…).
// - Meta: email trimmed + lowercase; phone digits only with country code (51…); country "pe".
// - Both: names lowercase, without digits/punctuation, single spaces.

import { DEFAULT_SERVICE, serviceConfig } from './agenda/service-config.js'

const COUNTRY = 'PE'
const enc = new TextEncoder()

export async function sha256(value) {
  if (!value) return ''
  const buf = await globalThis.crypto.subtle.digest('SHA-256', enc.encode(value))
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
}

export const normEmail = (v) => String(v || '').trim().toLowerCase()

export function normEmailGoogle(v) {
  const e = normEmail(v)
  const m = e.match(/^([^@]+)@(gmail\.com|googlemail\.com)$/)
  return m ? m[1].replace(/\./g, '') + '@' + m[2] : e
}

/** E.164 for Peru: "+51987654321" (accepts 9 local digits or 51 + 9 digits). */
export function normPhoneE164(v) {
  const d = String(v || '').replace(/\D/g, '')
  if (/^9\d{8}$/.test(d)) return '+51' + d
  if (/^519\d{8}$/.test(d)) return '+' + d
  return ''
}

export const normName = (v) => String(v || '').normalize('NFC').toLowerCase()
  .replace(/[^\p{L}\p{M}\s]/gu, '').replace(/\s+/g, ' ').trim()

/** The form has one "Nombre y apellido" field: first word → first name, the rest → last name. */
export function splitName(full) {
  const words = normName(full).split(' ').filter(Boolean)
  return { first: words[0] || '', last: words.slice(1).join(' ') }
}

const compact = (obj) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== '' && v != null))

/**
 * @param lead { correo, telefono, nombre, lead_id }
 * @returns {{ google: object, meta: object }} google matches gtag's user_data shape
 *   (sha256_email_address, sha256_phone_number, address.{sha256_first_name, sha256_last_name, country});
 *   meta uses the pixel / CAPI keys (em, ph, fn, ln, country, external_id), all hashed.
 */
export async function hashedUserData(lead) {
  const { first, last } = splitName(lead?.nombre)
  const e164 = normPhoneE164(lead?.telefono)
  const [gEmail, gPhone, fn, ln, mEmail, mPhone, country, externalId] = await Promise.all([
    sha256(normEmailGoogle(lead?.correo)),
    sha256(e164),
    sha256(first),
    sha256(last),
    sha256(normEmail(lead?.correo)),
    sha256(e164.replace(/^\+/, '')),
    sha256(COUNTRY.toLowerCase()),
    sha256(String(lead?.lead_id || '').toLowerCase()),
  ])
  return {
    google: compact({
      sha256_email_address: gEmail,
      sha256_phone_number: gPhone,
      address: compact({ sha256_first_name: fn, sha256_last_name: ln, country: COUNTRY }),
    }),
    meta: compact({ em: mEmail, ph: mPhone, fn, ln, country, external_id: externalId }),
  }
}

/**
 * Deterministic event IDs shared by the browser (pixel / Google tag) and the server (Make → CAPI),
 * so each platform deduplicates the same conversion sent from both sides.
 */
export function eventIds(leadId, service = DEFAULT_SERVICE) {
  const id = String(leadId || '').toLowerCase()
  if (!id) return { lead: '', booking: '' }
  const prefix = serviceConfig(service).eventPrefix
  return { lead: prefix + '-lead-' + id, booking: prefix + '-booking-' + id }
}
