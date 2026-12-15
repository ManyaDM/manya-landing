// Server-side validation mirroring the Mapa de Fugas form (app/mapa-de-fugas/MapaDeFugas.jsx).
// Pure module; never trust the browser's checks.
import { DEFAULT_SERVICE, serviceConfig } from './service-config.js'

// The only coded answer the form sends. The codes are what the form's INVERSION_TO_PAUTA produces;
// the labels repeat the ranges the visitor actually sees in the "inversión" select.
export const OPTIONS = {
  pauta: {
    nada: 'Todavía no invierto', bajo: 'Menos de USD 500', 500: 'USD 500 – 1,500',
    1000: 'USD 1,500 – 5,000', 2000: 'USD 5,000 – 15,000', 5000: 'Más de USD 15,000',
  },
}

// Desarrollo Web form: the two closed lists the visitor picks from. The exact labels are the value sent
// (and shown in Make, Supabase and the calendar), so the client and the server share them.
export const CARGO_OPTIONS = ['CEO', 'Gerente de Marketing', 'Profesional', 'Emprendedor', 'Otro']
export const NECESIDAD_OPTIONS = [
  'Sitio web corporativo',
  'Landing page para captar clientes',
  'Tienda online / E-Commerce',
  'Página de producto o servicio',
  'Rediseño o mejora de mi web actual',
  'Necesito asesoría para definirlo',
]

// Trazabilidad Comercial form: its own closed list for "¿Qué necesitas ordenar?". The labels are the
// value sent (and shown in Make, Supabase and the calendar), shared by the client and the server.
export const TRAZABILIDAD_NECESIDAD_OPTIONS = [
  'Diagnóstico de medición',
  'Medición y atribución',
  'Conexión con CRM y WhatsApp',
  'Tablero comercial',
  'Necesito asesoría para definirlo',
]

export const FIELD_LABELS = {
  nombre: 'Nombre', empresa: 'Empresa', correo: 'Correo', telefono: 'WhatsApp', pauta: 'Inversión en pauta',
  cargo: 'Cargo', necesidad: 'Necesita',
}

const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content']
const EMAIL_RE = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const str = (v) => (typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s{2,}/g, ' ').trim()

// Selected leaks ("fugas") arrive as stage keys from the form; map the known ones to their labels.
const FUGA_LABELS = { atraer: 'Atraer', captar: 'Captar', atender: 'Atender', acompanar: 'Acompañar', cerrar: 'Cerrar' }

/** Selected leaks: array or comma-separated string; known stage keys become their Spanish labels. */
function cleanFugas(input) {
  const list = Array.isArray(input) ? input : typeof input === 'string' ? input.split(',') : []
  const out = []
  for (const raw of list) {
    const v = str(raw).slice(0, 60)
    if (!v) continue
    const key = v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    out.push(FUGA_LABELS[key] || v)
    if (out.length >= 10) break
  }
  return [...new Set(out)]
}

const PHONE_COUNTRIES = { 51: 9, 52: 10, 56: 9, 57: 10, 54: 10, 593: 9, 34: 9, 1: 10 }
const PHONE_CODES = Object.keys(PHONE_COUNTRIES).sort((a, b) => b.length - a.length)

/** Accepts E.164 (+51987654321), a bare Peru number, or digits that already carry the country code. */
export function normalizePhone(v) {
  const raw = String(v || '').trim()
  if (!raw) return null
  const all = raw.replace(/\D/g, '')
  if (!all) return null
  let cc = null
  let digits = ''
  if (raw.startsWith('+')) {
    cc = PHONE_CODES.find((c) => all.startsWith(c)) || null
    if (!cc) return null
    digits = all.slice(cc.length)
  } else if (all.length > 9 && all.startsWith('51')) {
    cc = '51'; digits = all.slice(2)
  } else if (all.length === 9 && all.startsWith('9')) {
    cc = '51'; digits = all
  } else {
    cc = PHONE_CODES.find((c) => all.startsWith(c) && all.length - c.length === PHONE_COUNTRIES[c]) || null
    if (!cc) return null
    digits = all.slice(cc.length)
  }
  if (digits.length !== PHONE_COUNTRIES[cc]) return null
  if (cc === '51' && !/^9\d{8}$/.test(digits)) return null
  return '+' + cc + digits
}

export function isEmail(v) {
  return typeof v === 'string' && v.length <= 120 && EMAIL_RE.test(v)
}

/**
 * SUNAT RUC level 1: prefix 10/15/17/20 + module 11 check digit. No external API: only the format
 * and check digit are validated here (razón social / estado are not).
 */
export function rucOk(v) {
  const r = String(v).replace(/\D/g, '')
  if (!/^(10|15|17|20)\d{9}$/.test(r)) return false
  const w = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
  const s = w.reduce((a, x, i) => a + x * Number(r[i]), 0)
  let d = 11 - (s % 11)
  if (d === 10) d = 0
  else if (d === 11) d = 1
  return d === Number(r[10])
}

// A/B test of /mapa-de-fugas. Variant B (app/mapa-de-fugas/b) has a shorter form: no company name,
// RUC or investment question. A missing or unknown variant is validated as A (the full form).
export const VARIANTS = ['A', 'B']
// Stage keys variant B can send as `etapa` (the stage the visitor opened the form from).
const ETAPA_RE = /^[a-z][a-z_-]{1,39}$/

/**
 * Validates the lead payload. Returns { ok: true, lead } or { ok: false, errors: [field...] }.
 * Unknown keys are dropped.
 */
export function validateLead(input, service = DEFAULT_SERVICE) {
  const src = input && typeof input === 'object' && !Array.isArray(input) ? input : {}
  const errors = []
  const lead = {}
  const variant = VARIANTS.includes(src.variant) ? src.variant : ''
  const shortForm = variant === 'B'

  const nombre = str(src.nombre).slice(0, 60)
  if (!/^[\p{L}\p{M}\s'’-]+$/u.test(nombre) || (nombre.match(/\p{L}/gu) || []).length < 2) errors.push('nombre')
  lead.nombre = nombre

  // Required in A. Variant B does not ask for it: optional there, but still checked when sent.
  const empresa = str(src.empresa).replace(/[<>]/g, '').slice(0, 80)
  if ((!shortForm || empresa) && (empresa.length < 2 || !/[\p{L}\p{N}]/u.test(empresa))) errors.push('empresa')
  lead.empresa = empresa

  const correo = str(src.correo).toLowerCase()
  if (!isEmail(correo)) errors.push('correo')
  lead.correo = correo

  const tel = normalizePhone(src.telefono)
  if (!tel) errors.push('telefono')
  lead.telefono = tel || ''

  // Investment range, coded by the form (see OPTIONS.pauta). Only checked when present.
  const pauta = str(src.pauta)
  if (pauta && !Object.prototype.hasOwnProperty.call(OPTIONS.pauta, pauta)) errors.push('pauta')
  lead.pauta = pauta

  // Optional extras: forwarded when present so the calendar description can include them.
  const ruc = str(src.ruc).replace(/\D/g, '').slice(0, 20)
  if (ruc) {
    if (!rucOk(ruc)) errors.push('ruc')
    lead.ruc = ruc
  }
  const recorrido = str(src.recorrido).slice(0, 500)
  if (recorrido) lead.recorrido = recorrido
  const fugas = cleanFugas(src.fugas)
  if (fugas.length) lead.fugas = fugas
  // Variant B extras: what the business does (free text) and the stage the form was opened from.
  const negocio = str(src.negocio).replace(/[<>]/g, '').slice(0, 180)
  if (negocio) lead.negocio = negocio
  const etapa = str(src.etapa).toLowerCase()
  if (ETAPA_RE.test(etapa)) lead.etapa = etapa

  const leadId = str(src.lead_id)
  lead.lead_id = UUID_RE.test(leadId) ? leadId.toLowerCase() : ''
  if (variant) lead.variant = variant

  // Desarrollo Web only: two required closed-list answers and the optional newsletter.
  // Mapa de Fugas never sends these keys, so its validated payload stays identical.
  if (service === 'desarrollo-web') {
    const cargo = str(src.cargo).slice(0, 60)
    if (!CARGO_OPTIONS.includes(cargo)) errors.push('cargo')
    lead.cargo = cargo
    const necesidad = str(src.necesidad).slice(0, 80)
    if (!NECESIDAD_OPTIONS.includes(necesidad)) errors.push('necesidad')
    lead.necesidad = necesidad
    lead.bitacora = src.bitacora === true || src.bitacora === 'true'
  }

  // Trazabilidad Comercial only: same profile answers with its own closed list. Mapa de Fugas and
  // Desarrollo Web payloads stay unchanged because they never hit this branch.
  if (service === 'trazabilidad-comercial') {
    const cargo = str(src.cargo).slice(0, 60)
    if (!CARGO_OPTIONS.includes(cargo)) errors.push('cargo')
    lead.cargo = cargo
    const necesidad = str(src.necesidad).slice(0, 80)
    if (!TRAZABILIDAD_NECESIDAD_OPTIONS.includes(necesidad)) errors.push('necesidad')
    lead.necesidad = necesidad
    lead.bitacora = src.bitacora === true || src.bitacora === 'true'
  }

  return errors.length ? { ok: false, errors: [...new Set(errors)] } : { ok: true, lead }
}

/**
 * Variant B's "Prefiero que me llamen": the lead is re-sent with choice 'llamada'. Any other value, or a
 * lead that is not variant B, yields '' (no choice field), so A's payloads never change.
 */
export function cleanChoice(choice, lead) {
  return choice === 'llamada' && lead?.variant === 'B' ? 'llamada' : ''
}

/** Same rule as the form's live fit checklist. Services that do not qualify by ad spend always pass. */
export function qualify(lead, service = DEFAULT_SERVICE) {
  if (!serviceConfig(service).qualifiesByPauta) return { level: 'precalificado' }
  return { level: ['nada', 'bajo'].includes(lead.pauta) ? 'no_apto' : 'precalificado' }
}

export function cleanUtms(input) {
  const src = input && typeof input === 'object' ? input : {}
  const out = {}
  for (const k of UTM_KEYS) out[k] = str(src[k]).slice(0, 200)
  return out
}

const CLICK_ID_KEYS = ['gclid', 'gbraid', 'wbraid', 'fbclid', 'fbc', 'fbp', 'ttclid', 'ttp']
const CLICK_ID_CHARS = /^[A-Za-z0-9._~-]{1,500}$/

/** Ad click IDs and pixel cookies (always every key; a malformed value becomes ''). */
export function cleanClickIds(input) {
  const src = input && typeof input === 'object' ? input : {}
  const out = {}
  for (const k of CLICK_ID_KEYS) {
    const v = str(src[k])
    out[k] = CLICK_ID_CHARS.test(v) ? v : ''
  }
  return out
}

/** Option labels of the coded answers (e.g. pauta "1000" → "USD 1,500 – 5,000"), keyed like the lead. */
export function leadLabels(lead) {
  const out = {}
  for (const k of Object.keys(OPTIONS)) out[k] = OPTIONS[k][lead[k]] || ''
  return out
}

export function cleanPageUrl(v) {
  const s = str(v).slice(0, 500)
  try {
    const u = new URL(s)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : ''
  } catch {
    return ''
  }
}

// ---- meeting modality
export const MODALITIES = ['presencial', 'virtual']
// Missing modality = virtual, so clients built before in-person meetings keep their current behavior.
export const DEFAULT_MODALITY = 'virtual'
export const OFFICE_ADDRESS = 'Manya · Av. Almirante Miguel Grau 629, Of. 406, Barranco, Lima'

/** Book request modality → { ok: true, modality } or { ok: false } for an unknown value. */
export function validateModality(v) {
  if (v === undefined || v === null || v === '') return { ok: true, modality: DEFAULT_MODALITY }
  const m = str(v).toLowerCase()
  return MODALITIES.includes(m) ? { ok: true, modality: m } : { ok: false }
}

/** Human-readable answers (value → option label) for the calendar event and Make. */
export function describeLead(lead) {
  const lines = []
  for (const [k, label] of Object.entries(FIELD_LABELS)) {
    const v = lead[k]
    if (!v) continue
    lines.push(label + ': ' + (OPTIONS[k] ? OPTIONS[k][v] || v : v))
  }
  if (typeof lead.bitacora === 'boolean') lines.push('Bitácora Manya: ' + (lead.bitacora ? 'Sí' : 'No'))
  return lines
}
