const STORAGE_KEY = 'manya_utms'
const TTL_MS = 30 * 24 * 60 * 60 * 1000 // 30 days

export const EMPTY_UTMS = {
  utm_source: '',
  utm_medium: '',
  utm_campaign: '',
  utm_term: '',
  utm_content: '',
}

export const DIRECT = { source: '(direct)', medium: '(none)' }

// Hostname patterns (www. already stripped). Search engines: only the search hosts, so mail.google.com,
// docs.google.com, etc. stay referrals.
const SEARCH_ENGINES = [
  [/^google\.(com|[a-z]{2}|com?\.[a-z]{2})$/, 'google'],
  [/^bing\.com$/, 'bing'],
  [/(^|\.)search\.yahoo\.com$/, 'yahoo'],
  [/^duckduckgo\.com$/, 'duckduckgo'],
  [/^ecosia\.org$/, 'ecosia'],
  [/^search\.brave\.com$/, 'brave'],
  [/^yandex\.(ru|com)$/, 'yandex'],
  [/^baidu\.com$/, 'baidu'],
]

const SOCIAL_NETWORKS = [
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|m\.me)$/, 'facebook'],
  [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, 'linkedin'],
  [/(^|\.)(t\.co|twitter\.com|x\.com)$/, 'x'],
  [/(^|\.)tiktok\.com$/, 'tiktok'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'],
  [/(^|\.)(threads\.net|threads\.com)$/, 'threads'],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, 'whatsapp'],
  [/(^|\.)pinterest\.[a-z.]+$/, 'pinterest'],
  [/(^|\.)reddit\.com$/, 'reddit'],
]

// Android apps send android-app://<package>/ as referrer.
const ANDROID_APPS = {
  'com.google.android.googlequicksearchbox': { source: 'google', medium: 'organic' },
  'com.google.android.gm': { source: 'gmail', medium: 'email' },
  'com.facebook.katana': { source: 'facebook', medium: 'social' },
  'com.instagram.android': { source: 'instagram', medium: 'social' },
  'com.linkedin.android': { source: 'linkedin', medium: 'social' },
  'com.zhiliaoapp.musically': { source: 'tiktok', medium: 'social' },
  'com.google.android.youtube': { source: 'youtube', medium: 'social' },
}

const bareHost = (host) => String(host || '').toLowerCase().replace(/^www\./, '')
const matchHost = (list, host) => list.find(([re]) => re.test(host))?.[1] || ''

/**
 * Where a visit without campaign tags comes from, by its referrer: organic search, social, email (Gmail app),
 * another site (referral) or nothing at all (direct). A referrer from this same site counts as direct.
 */
export function classifyReferrer(referrer, ownHost = '') {
  let url
  try { url = new URL(referrer) } catch { return DIRECT }
  if (url.protocol === 'android-app:') {
    return ANDROID_APPS[url.hostname] || (url.hostname ? { source: url.hostname, medium: 'referral' } : DIRECT)
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return DIRECT
  const host = bareHost(url.hostname)
  if (!host || host === bareHost(ownHost)) return DIRECT
  const engine = matchHost(SEARCH_ENGINES, host)
  if (engine) return { source: engine, medium: 'organic' }
  const network = matchHost(SOCIAL_NETWORKS, host)
  if (network) return { source: network, medium: 'social' }
  return { source: host, medium: 'referral' }
}

const UTM_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content']
const lower = (v) => v.trim().toLowerCase()

/**
 * Source of one landing, from its URL and referrer. Returns { utms, direct }.
 * 1. utm_* in the URL are kept (source and medium in lowercase). A missing source/medium is filled by the
 *    rules below, but a tagged URL is never "direct".
 * 2. Google Ads click IDs (gclid, or gbraid/wbraid from iOS) → google / cpc. ttclid → tiktok / paid_social.
 * 3. fbclid → facebook (or instagram, by referrer) / social: Meta adds fbclid to organic link clicks too, so
 *    it does not prove an ad. Meta ads must carry UTMs in their URL parameters to count as paid.
 * 4. Otherwise the referrer decides (classifyReferrer); no external referrer = direct.
 */
export function resolveTouch({ search = '', referrer = '', host = '' } = {}) {
  const params = new URLSearchParams(search)
  const get = (k) => (params.get(k) || '').trim()
  const tagged = UTM_PARAMS.some((k) => get(k))

  let inferred
  if (get('gclid') || get('gbraid') || get('wbraid')) inferred = { source: 'google', medium: 'cpc' }
  else if (get('ttclid')) inferred = { source: 'tiktok', medium: 'paid_social' }
  else if (get('fbclid')) {
    const network = classifyReferrer(referrer, host).source === 'instagram' ? 'instagram' : 'facebook'
    inferred = { source: network, medium: 'social' }
  } else {
    inferred = classifyReferrer(referrer, host)
  }

  const direct = !tagged && inferred === DIRECT
  // A tagged URL with no source and no referrer keeps its gaps empty rather than claiming (direct).
  const fill = tagged && inferred === DIRECT ? { source: '', medium: '' } : inferred
  return {
    direct,
    utms: {
      utm_source: lower(get('utm_source')) || fill.source,
      utm_medium: lower(get('utm_medium')) || fill.medium,
      utm_campaign: get('utm_campaign'),
      utm_term: get('utm_term'),
      utm_content: get('utm_content'),
    },
  }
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

// The referrer is read once per page load: after client-side navigation document.referrer still names the
// site the visitor came from, so reading it again would replace the landing's UTMs (e.g. a Meta ad clicked
// from facebook.com would turn into facebook / social on the next page). The landing's result is kept and
// reused while the URL query is unchanged (the form re-reads it on submit).
let landing = null

/**
 * Last non-direct touch, as in GA4: a landing with UTMs, an ad click ID or an external referrer (search,
 * social, another site) is persisted for 30 days and replaces the previous one. A direct visit, or a later
 * page of the same visit, returns the stored touch, or (direct) / (none) when there is none.
 */
export function captureUtms() {
  if (typeof window === 'undefined') return EMPTY_UTMS
  const search = window.location.search
  let touch
  if (!landing) {
    touch = resolveTouch({ search, referrer: document.referrer, host: window.location.hostname })
    landing = { search, touch }
  } else if (landing.search === search) {
    touch = landing.touch
  } else {
    touch = resolveTouch({ search, host: window.location.hostname })
  }
  const { utms, direct } = touch
  if (!direct) {
    store(utms)
    return utms
  }
  return readStored() || { ...EMPTY_UTMS, utm_source: DIRECT.source, utm_medium: DIRECT.medium }
}

/**
 * Referrer to send with a lead: origin and path only (its query can carry search terms or someone else's
 * tracking), or the Android app that opened the page. '' when there is none.
 */
export function cleanReferrer(referrer) {
  let url
  try { url = new URL(referrer) } catch { return '' }
  if (url.protocol === 'android-app:') return url.hostname ? `android-app://${url.hostname}` : ''
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return ''
  return (url.origin + url.pathname).slice(0, 500)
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
