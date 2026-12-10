import { test, beforeEach, after } from 'node:test'
import assert from 'node:assert/strict'
import { classifyReferrer, cleanReferrer, resolveTouch } from '../lib/utm.js'

const HOST = 'manya.pe'
const src = (touch) => [touch.utms.utm_source, touch.utms.utm_medium]

// ─── classifyReferrer ───

test('search engines are organic; other Google hosts are referrals', () => {
  assert.deepEqual(classifyReferrer('https://www.google.com/', HOST), { source: 'google', medium: 'organic' })
  assert.deepEqual(classifyReferrer('https://www.google.com.pe/', HOST), { source: 'google', medium: 'organic' })
  assert.deepEqual(classifyReferrer('https://www.bing.com/search?q=manya', HOST), { source: 'bing', medium: 'organic' })
  assert.deepEqual(classifyReferrer('https://pe.search.yahoo.com/', HOST), { source: 'yahoo', medium: 'organic' })
  assert.deepEqual(classifyReferrer('https://duckduckgo.com/', HOST), { source: 'duckduckgo', medium: 'organic' })
  assert.deepEqual(classifyReferrer('https://mail.google.com/', HOST), { source: 'mail.google.com', medium: 'referral' })
})

test('social networks are social', () => {
  assert.deepEqual(classifyReferrer('https://l.facebook.com/', HOST), { source: 'facebook', medium: 'social' })
  assert.deepEqual(classifyReferrer('https://lm.facebook.com/', HOST), { source: 'facebook', medium: 'social' })
  assert.deepEqual(classifyReferrer('https://l.instagram.com/', HOST), { source: 'instagram', medium: 'social' })
  assert.deepEqual(classifyReferrer('https://www.linkedin.com/', HOST), { source: 'linkedin', medium: 'social' })
  assert.deepEqual(classifyReferrer('https://lnkd.in/abc', HOST), { source: 'linkedin', medium: 'social' })
  assert.deepEqual(classifyReferrer('https://t.co/xyz', HOST), { source: 'x', medium: 'social' })
  assert.deepEqual(classifyReferrer('https://www.youtube.com/', HOST), { source: 'youtube', medium: 'social' })
})

test('Android app referrers', () => {
  assert.deepEqual(classifyReferrer('android-app://com.google.android.googlequicksearchbox/', HOST), { source: 'google', medium: 'organic' })
  assert.deepEqual(classifyReferrer('android-app://com.google.android.gm/', HOST), { source: 'gmail', medium: 'email' })
  assert.deepEqual(classifyReferrer('android-app://com.linkedin.android/', HOST), { source: 'linkedin', medium: 'social' })
  assert.deepEqual(classifyReferrer('android-app://com.example.app/', HOST), { source: 'com.example.app', medium: 'referral' })
})

test('other sites are referrals; own site, empty and junk referrers are direct', () => {
  assert.deepEqual(classifyReferrer('https://www.clutch.co/agencies', HOST), { source: 'clutch.co', medium: 'referral' })
  assert.deepEqual(classifyReferrer('https://chatgpt.com/', HOST), { source: 'chatgpt.com', medium: 'referral' })
  for (const ref of ['', 'https://manya.pe/blog', 'https://www.manya.pe/', 'not a url', 'file:///x']) {
    assert.deepEqual(classifyReferrer(ref, HOST), { source: '(direct)', medium: '(none)' }, ref)
  }
})

// ─── resolveTouch ───

test('URL UTMs win over click IDs and referrer; source and medium are lowercased', () => {
  const t = resolveTouch({ search: '?utm_source=Facebook&utm_medium=Paid_Social&utm_campaign=MDF Q4&fbclid=abc', referrer: 'https://l.facebook.com/', host: HOST })
  assert.equal(t.direct, false)
  assert.deepEqual(t.utms, { utm_source: 'facebook', utm_medium: 'paid_social', utm_campaign: 'MDF Q4', utm_term: '', utm_content: '' })
})

test('partial tagging fills source/medium from the click ID or referrer, never claims direct', () => {
  assert.deepEqual(src(resolveTouch({ search: '?utm_campaign=x&gclid=1', host: HOST })), ['google', 'cpc'])
  assert.deepEqual(src(resolveTouch({ search: '?utm_campaign=x', referrer: 'https://www.linkedin.com/', host: HOST })), ['linkedin', 'social'])
  assert.deepEqual(src(resolveTouch({ search: '?utm_medium=email', host: HOST })), ['', 'email'])
  assert.equal(resolveTouch({ search: '?utm_campaign=x', host: HOST }).direct, false)
})

test('Google Ads click IDs (gclid, gbraid, wbraid) are google / cpc; ttclid is tiktok / paid_social', () => {
  for (const k of ['gclid', 'gbraid', 'wbraid']) {
    assert.deepEqual(src(resolveTouch({ search: `?${k}=abc`, referrer: 'https://www.google.com/', host: HOST })), ['google', 'cpc'], k)
  }
  assert.deepEqual(src(resolveTouch({ search: '?ttclid=abc', host: HOST })), ['tiktok', 'paid_social'])
})

test('fbclid without UTMs is organic social: facebook, or instagram by referrer', () => {
  assert.deepEqual(src(resolveTouch({ search: '?fbclid=abc', referrer: 'https://l.facebook.com/', host: HOST })), ['facebook', 'social'])
  assert.deepEqual(src(resolveTouch({ search: '?fbclid=abc', referrer: 'https://l.instagram.com/', host: HOST })), ['instagram', 'social'])
  assert.deepEqual(src(resolveTouch({ search: '?fbclid=abc', host: HOST })), ['facebook', 'social'])
})

test('no tags: the referrer decides; nothing at all is direct', () => {
  assert.deepEqual(src(resolveTouch({ referrer: 'https://www.google.com/', host: HOST })), ['google', 'organic'])
  const t = resolveTouch({ host: HOST })
  assert.equal(t.direct, true)
  assert.deepEqual(src(t), ['(direct)', '(none)'])
})

// ─── cleanReferrer ───

test('cleanReferrer keeps origin and path only', () => {
  assert.equal(cleanReferrer('https://www.google.com/search?q=agencia'), 'https://www.google.com/search')
  assert.equal(cleanReferrer('android-app://com.linkedin.android/'), 'android-app://com.linkedin.android')
  assert.equal(cleanReferrer(''), '')
  assert.equal(cleanReferrer('javascript:alert(1)'), '')
})

// ─── captureUtms (browser flow) ───

let n = 0
function browser({ href, referrer = '', storage }) {
  const url = new URL(href)
  globalThis.window = {
    location: { search: url.search, hostname: url.hostname },
    localStorage: {
      getItem: (k) => (k in storage ? storage[k] : null),
      setItem: (k, v) => { storage[k] = String(v) },
      removeItem: (k) => { delete storage[k] },
    },
  }
  globalThis.document = { referrer }
}
// A fresh module per page load (its "landing already read" state lives in the module).
const pageLoad = async (opts) => {
  browser(opts)
  return (await import(`../lib/utm.js?load=${++n}`)).captureUtms
}
const navigate = (href) => { window.location.search = new URL(href).search }

beforeEach(() => { delete globalThis.window; delete globalThis.document })
after(() => { delete globalThis.window; delete globalThis.document })

test('in-site navigation keeps the ad UTMs even though document.referrer still names facebook.com', async () => {
  const storage = {}
  const capture = await pageLoad({ href: 'https://manya.pe/mapa-de-fugas?utm_source=meta&utm_medium=paid_social&utm_campaign=mdf', referrer: 'https://l.facebook.com/', storage })
  assert.equal(capture().utm_source, 'meta')
  navigate('https://manya.pe/marketing-de-performance')
  assert.deepEqual([capture().utm_source, capture().utm_medium, capture().utm_campaign], ['meta', 'paid_social', 'mdf'])
})

test('re-reading on the landing page (form submit) keeps the referrer-based result', async () => {
  const capture = await pageLoad({ href: 'https://manya.pe/mapa-de-fugas?fbclid=abc', referrer: 'https://l.instagram.com/', storage: {} })
  assert.equal(capture().utm_source, 'instagram')
  assert.equal(capture().utm_source, 'instagram')
})

test('a later organic visit replaces the stored ad touch; a later direct visit keeps it', async () => {
  const storage = {}
  let capture = await pageLoad({ href: 'https://manya.pe/mapa-de-fugas?utm_source=meta&utm_medium=paid_social', storage })
  capture()

  capture = await pageLoad({ href: 'https://manya.pe/mapa-de-fugas', referrer: '', storage })
  assert.equal(capture().utm_source, 'meta', 'direct return keeps the ad')

  capture = await pageLoad({ href: 'https://manya.pe/mapa-de-fugas', referrer: 'https://www.google.com/', storage })
  assert.deepEqual([capture().utm_source, capture().utm_medium], ['google', 'organic'])

  capture = await pageLoad({ href: 'https://manya.pe/mapa-de-fugas', referrer: 'https://manya.pe/blog', storage })
  assert.equal(capture().utm_source, 'google', 'an internal referrer is direct and keeps the last touch')
})

test('first direct visit with nothing stored reports (direct) / (none) and stores nothing', async () => {
  const storage = {}
  const capture = await pageLoad({ href: 'https://manya.pe/marketing-de-performance', storage })
  assert.deepEqual([capture().utm_source, capture().utm_medium], ['(direct)', '(none)'])
  assert.deepEqual(storage, {})
})
