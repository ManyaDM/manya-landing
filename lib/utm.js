const STORAGE_KEY = 'manya_utms'
const TTL_MS = 30 * 24 * 60 * 60 * 1000 // 30 days

export const EMPTY_UTMS = {
  utm_source: '',
  utm_medium: '',
  utm_campaign: '',
  utm_term: '',
  utm_content: '',
}

function readFromUrl(search) {
  const params = new URLSearchParams(search)
  const gclid = params.get('gclid')
  const fbclid = params.get('fbclid')
  const ttclid = params.get('ttclid')

  let source = params.get('utm_source') || ''
  let medium = params.get('utm_medium') || ''

  if (!source) {
    if (gclid) { source = 'google'; medium = medium || 'cpc' }
    else if (fbclid) { source = 'meta'; medium = medium || 'paid_social' }
    else if (ttclid) { source = 'tiktok'; medium = medium || 'paid_social' }
  }

  return {
    utm_source: source,
    utm_medium: medium,
    utm_campaign: params.get('utm_campaign') || '',
    utm_term: params.get('utm_term') || '',
    utm_content: params.get('utm_content') || '',
  }
}

function hasAny(utms) {
  return Object.values(utms).some(Boolean)
}

function readStored() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const { utms, savedAt } = JSON.parse(raw)
    if (!utms || Date.now() - savedAt > TTL_MS) {
      window.localStorage.removeItem(STORAGE_KEY)
      return null
    }
    return { ...EMPTY_UTMS, ...utms }
  } catch {
    return null
  }
}

function store(utms) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ utms, savedAt: Date.now() }))
  } catch {
    // Storage unavailable (private mode, blocked cookies): URL values still apply.
  }
}

/**
 * Last-touch attribution: UTMs in the current URL win and are persisted;
 * otherwise the last stored UTMs (within TTL) are returned.
 */
export function captureUtms() {
  if (typeof window === 'undefined') return EMPTY_UTMS
  const fromUrl = readFromUrl(window.location.search)
  if (hasAny(fromUrl)) {
    store(fromUrl)
    return fromUrl
  }
  return readStored() || EMPTY_UTMS
}

// ─── Ad click IDs (offline conversions: Google Ads, Meta CAPI, TikTok Events API) ───

const CLICKS_KEY = 'manya_click_ids'
const CLICKS_TTL_MS = 90 * 24 * 60 * 60 * 1000 // 90 days: Google Ads' longest click-through window
const URL_CLICK_KEYS = ['gclid', 'gbraid', 'wbraid', 'fbclid', 'ttclid']

export const EMPTY_CLICK_IDS = { gclid: '', gbraid: '', wbraid: '', fbclid: '', fbc: '', fbp: '', ttclid: '', ttp: '' }

function readCookie(name) {
  try {
    const m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'))
    return m ? decodeURIComponent(m[1]) : ''
  } catch {
    return ''
  }
}

function readStoredClicks() {
  try {
    const raw = window.localStorage.getItem(CLICKS_KEY)
    if (!raw) return null
    const { ids, savedAt } = JSON.parse(raw)
    if (!ids || Date.now() - savedAt > CLICKS_TTL_MS) {
      window.localStorage.removeItem(CLICKS_KEY)
      return null
    }
    return ids
  } catch {
    return null
  }
}

/**
 * Click IDs for the lead. IDs in the current URL win and are persisted (last touch, 90 days) together with
 * the click time; otherwise the stored ones are used. Pixel cookies (_fbc, _fbp, _ttp) are read when GTM
 * loaded those pixels. Without a _fbc cookie, fbc is built from fbclid in Meta's format fb.1.<click ms>.<fbclid>.
 */
export function captureClickIds() {
  if (typeof window === 'undefined') return EMPTY_CLICK_IDS
  const params = new URLSearchParams(window.location.search)
  const fromUrl = {}
  for (const k of URL_CLICK_KEYS) {
    const v = params.get(k)
    if (v) fromUrl[k] = v
  }
  let stored
  if (Object.keys(fromUrl).length) {
    stored = { ...fromUrl, clickedAt: Date.now() }
    try {
      window.localStorage.setItem(CLICKS_KEY, JSON.stringify({ ids: stored, savedAt: Date.now() }))
    } catch {
      // Storage unavailable: the URL values still apply to this visit.
    }
  } else {
    stored = readStoredClicks() || {}
  }
  const out = { ...EMPTY_CLICK_IDS }
  for (const k of URL_CLICK_KEYS) out[k] = stored[k] || ''
  out.fbc = readCookie('_fbc') || (out.fbclid ? `fb.1.${stored.clickedAt || Date.now()}.${out.fbclid}` : '')
  out.fbp = readCookie('_fbp')
  out.ttp = readCookie('_ttp')
  return out
}
