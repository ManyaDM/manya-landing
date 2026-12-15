'use client'
import { useEffect, useRef, useState } from 'react'
import { DM_Mono } from 'next/font/google'
import Image from 'next/image'
import { captureClickIds, captureUtms } from '@/lib/utm'
import { eventIds, hashedUserData } from '@/lib/tracking'
import { createTracker } from '@/lib/landing-analytics'
import LeadForm from './LeadForm'
import LogoRelief from './LogoRelief'
import BuildVisual from './BuildVisual'
import ProcessStory from './ProcessStory'
import FinalDots from './FinalDots'
import { playHeroEntrance } from './heroEntrance'
import { tf, withDefaults } from '@/components/tina-copy'
import defaults from '@/content/desarrollo-web.json'
import './desarrollo-web.css'
import './desarrollo-web-sections.css'
import './desarrollo-web-effects.css'

const dmMono = DM_Mono({ subsets: ['latin'], weight: ['400', '500'], display: 'swap', variable: '--dw-dmmono' })

// One prefix per service. GTM must create the dw_* triggers; Mapa de Fugas keeps its mdf_* events.
const trackEvent = createTracker('dw_', { service: 'desarrollo-web' })

const SERVER_FIELD_ERRORS = {
  nombre: ['nombre', 'Revisa tu nombre: usa solo letras'],
  empresa: ['empresa', 'Revisa el nombre de tu empresa'],
  telefono: ['telefono', 'Revisa tu número de teléfono y el código de país'],
  correo: ['correo', 'Escribe un correo válido'],
  cargo: ['cargo', 'Elige tu cargo en la empresa'],
  necesidad: ['necesidad', 'Elige qué necesitas desarrollar'],
}

async function postLead(body) {
  try {
    const res = await fetch('/api/agenda/lead', {
      method: 'POST', keepalive: true, cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      ...(typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? { signal: AbortSignal.timeout(15000) } : {}),
    })
    const data = await res.json().catch(() => ({}))
    return { ok: res.ok && data?.ok === true, data: data || {} }
  } catch {
    return { ok: false, data: {} }
  }
}

function newId() {
  const c = globalThis.crypto
  if (c?.randomUUID) return c.randomUUID()
  const b = c.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 15) | 64
  b[8] = (b[8] & 63) | 128
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20)
}

const MAPS_URL = 'https://www.google.com/maps/search/?api=1&query=Manya%20Av.%20Almte.%20Miguel%20Grau%20629%2C%20Barranco%2015063&query_place_id=ChIJkX1mMB7IBZERVCPHlimm4zo'

// One testimonial card. `dup` is the aria-hidden copy that closes the loop: no Tina bindings and no alt.
function TestiCard({ t, tCopy, dup = false }) {
  return (
    <article className="dw-testi-card">
      <span className="dw-testi-stars" aria-hidden="true">★★★★★</span>
      <p className="dw-testi-text" data-tina-field={dup ? undefined : tf(tCopy, 'text')} dangerouslySetInnerHTML={{ __html: t.text }} />
      <div className="dw-testi-author">
        <span className="dw-testi-logo"><img src={t.logo} alt={dup ? '' : t.metric} loading="lazy" decoding="async" data-tina-field={dup ? undefined : tf(tCopy, 'logo')} /></span>
        <span className="dw-testi-who">
          <b data-tina-field={dup ? undefined : tf(tCopy, 'name')}>{t.name}</b>
          <em data-tina-field={dup ? undefined : tf(tCopy, 'role')}>{t.role}</em>
        </span>
      </div>
    </article>
  )
}

function formatDayParts(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ''))
  if (!m) return { dow: '', date: ymd || '', day: '', month: '', weekdayLong: '' }
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0)
  const dow = new Intl.DateTimeFormat('es-PE', { weekday: 'short' }).format(d).replace(/\.$/, '')
  const date = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' }).format(d).replace(/\.$/, '')
  const month = new Intl.DateTimeFormat('es-PE', { month: 'short' }).format(d).replace(/\.$/, '').toUpperCase()
  const longDow = new Intl.DateTimeFormat('es-PE', { weekday: 'long' }).format(d)
  return {
    dow,
    date,
    day: String(d.getDate()),
    month,
    weekdayLong: longDow ? longDow.charAt(0).toUpperCase() + longDow.slice(1) : '',
  }
}

function formatDay(ymd) {
  const parts = formatDayParts(ymd)
  return [parts.dow, parts.date].filter(Boolean).join(' ')
}

function DayRail({ children }) {
  const ref = useRef(null)
  const [edge, setEdge] = useState({ start: true, end: true })
  const sync = () => {
    const el = ref.current
    if (!el) return
    setEdge({ start: el.scrollLeft <= 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 })
  }
  useEffect(() => {
    sync()
    window.addEventListener('resize', sync)
    return () => window.removeEventListener('resize', sync)
  }, [children])
  const move = (dir) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth' })
  return (
    <div className="day-rail" data-start={edge.start ? '1' : '0'} data-end={edge.end ? '1' : '0'}>
      <button type="button" className="rail-btn prev" aria-label="Días anteriores" onClick={() => move(-1)} hidden={edge.start}>‹</button>
      <div className="pills" ref={ref} onScroll={sync}>{children}</div>
      <button type="button" className="rail-btn next" aria-label="Más días" onClick={() => move(1)} hidden={edge.end}>›</button>
    </div>
  )
}

const BUILD_ICONS = {
  layout: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18M9 21V9" />
    </>
  ),
  building: (
    <>
      <rect x="4" y="2" width="16" height="20" rx="2" />
      <path d="M9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01" />
    </>
  ),
  cart: (
    <>
      <circle cx="8" cy="21" r="1" />
      <circle cx="19" cy="21" r="1" />
      <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
    </>
  ),
  tag: (
    <>
      <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" />
      <circle cx="7.5" cy="7.5" r=".5" fill="currentColor" />
    </>
  ),
  sparkles: (
    <>
      <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
      <path d="M20 3v4M22 5h-4M4 17v2M5 18H3" />
    </>
  ),
  app: (
    <>
      <rect x="3" y="3" width="7" height="9" rx="1" />
      <rect x="14" y="3" width="7" height="5" rx="1" />
      <rect x="14" y="12" width="7" height="9" rx="1" />
      <rect x="3" y="16" width="7" height="5" rx="1" />
    </>
  ),
}

function BuildIcon({ name }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {BUILD_ICONS[name] || BUILD_ICONS.layout}
    </svg>
  )
}

export default function DesarrolloWeb({ copy }) {
  const heroCopy = copy?.hero
  const hero = withDefaults(heroCopy, defaults.hero)
  // «es fácil.» closes the first sentence, so it stays white; the rest of the line is the blue accent
  // On phones the title breaks before the last two words of line 1: «Hacer una web / con IA es fácil.»
  const [, heroHead = '', heroTail = ''] = String(hero.titleLine1 || '').match(/^(.*\S)\s+(\S+\s+\S+)$/) || []
  const [, heroLead = '', heroRest = hero.titleLine2Before] = String(hero.titleLine2Before || '').match(/^(.*?\.)\s+(.+)$/) || []
  const clientLogos = hero.logos || defaults.hero.logos
  const buildCopy = copy?.build
  const build = withDefaults(buildCopy, defaults.build)
  const buildItems = (build.items || defaults.build.items).map((item, i) => withDefaults(item, defaults.build.items[i] || {}))
  const processCopy = copy?.process
  const process = withDefaults(processCopy, defaults.process)
  const processItems = (process.items || defaults.process.items).map((item, i) => withDefaults(item, defaults.process.items[i] || {}))
  const casesCopy = copy?.cases
  const casesSection = withDefaults(casesCopy, defaults.cases)
  const caseItems = (casesSection.items || defaults.cases.items).map((item, i) => withDefaults(item, defaults.cases.items[i] || {}))
  const testimonialsCopy = copy?.testimonials
  const testimonialsSection = withDefaults(testimonialsCopy, defaults.testimonials)
  const testimonialItems = (testimonialsSection.items || defaults.testimonials.items).map((item, i) => withDefaults(item, defaults.testimonials.items[i] || {}))
  const testiEntries = testimonialItems.map((t, i) => ({ t, i }))
  const testiSplit = Math.ceil(testiEntries.length / 2)
  const testiCols = [testiEntries.slice(0, testiSplit), testiEntries.slice(testiSplit)]
  const finalCopy = copy?.finalCta
  const finalCta = withDefaults(finalCopy, defaults.finalCta)
  const sheetCopy = copy?.sheet
  const sheet = withDefaults(sheetCopy, defaults.sheet)
  const formCardCopy = copy?.formCard
  const formCard = withDefaults(formCardCopy, defaults.formCard)
  const brandCopy = copy?.brand
  const brand = withDefaults(brandCopy, defaults.brand)
  const buyersCopy = copy?.buyers
  const buyersSection = withDefaults(buyersCopy, defaults.buyers)
  const buyerItems = (buyersSection.items || defaults.buyers.items).map((item, i) => withDefaults(item, defaults.buyers.items[i] || {}))

  const [sheetOpen, setSheetOpen] = useState(false)
  const [step, setStep] = useState(1)
  const [modality, setModality] = useState('presencial')
  const [form, setForm] = useState({ nombre: '', empresa: '', cc: '+51', ccCountry: 'PE', telefono: '', correo: '', cargo: '', necesidad: '', consent: false, bitacora: false, sitio: '' })
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [lead, setLead] = useState(null)
  const [utms, setUtms] = useState({})
  const [clickIds, setClickIds] = useState({})
  const [userData, setUserData] = useState(null)
  const [days, setDays] = useState([])
  const [slotsState, setSlotsState] = useState('idle')
  const [selectedDate, setSelectedDate] = useState('')
  const [selectedSlot, setSelectedSlot] = useState(null)
  const [slotError, setSlotError] = useState(false)
  const [booking, setBooking] = useState(false)
  const [bookError, setBookError] = useState('')
  const [confirmation, setConfirmation] = useState(null)
  const [caseDot, setCaseDot] = useState(0)
  const [leadId] = useState(() => newId())
  const slotsLoadedRef = useRef(false)
  const sheetTitleRef = useRef(null)
  const caseRailRef = useRef(null)
  const ovDownRef = useRef(false)
  const cardRef = useRef(null)
  const cardFocusedRef = useRef(false)


  useEffect(() => {
    captureUtms()
  }, [])

  // The hero h1 enters line by line, once (heroEntrance.js; the rest of the hero enters by CSS)
  useEffect(() => playHeroEntrance(document.querySelector('.dw-page .dw-hero h1')), [])

  // Cards rise once when they enter the viewport (~18% visible). Without JS they simply stay visible.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined
    const els = document.querySelectorAll('.dw-page .dw-build-card, .dw-page .dw-build-item, .dw-page .dw-buyer-card, .dw-page .cs')
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { entry.target.classList.add('in'); io.unobserve(entry.target) }
      })
    }, { threshold: 0.18 })
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  // Testimonial columns: duration comes from the real group height, so both rise at 22–30 px/s.
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return undefined
    const tracks = [...document.querySelectorAll('.dw-page .dw-testi-track')]
    if (!tracks.length) return undefined
    const setDuration = (track) => {
      const group = track.querySelector('.dw-testi-group')
      if (!group) return
      const height = group.getBoundingClientRect().height
      if (height <= 0) return
      const speed = Number(track.dataset.speed) || 26
      track.style.setProperty('--dur', `${Math.max(18, height / speed).toFixed(2)}s`)
    }
    const ro = new ResizeObserver(() => tracks.forEach(setDuration))
    tracks.forEach((track) => {
      setDuration(track)
      const group = track.querySelector('.dw-testi-group')
      if (group) ro.observe(group)
    })
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    document.body.style.overflow = sheetOpen ? 'hidden' : ''
    if (sheetOpen) setTimeout(() => sheetTitleRef.current?.focus(), 60)
    return () => { document.body.style.overflow = '' }
  }, [sheetOpen, step])

  useEffect(() => {
    if (!sheetOpen) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setSheetOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [sheetOpen])

  function loadSlots() {
    setSlotsState('loading')
    fetch('/api/agenda/slots', { cache: 'no-store', headers: { Accept: 'application/json' } })
      .then((res) => res.json().catch(() => ({})).then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!ok || !Array.isArray(data.days)) { setSlotsState('error'); return }
        const list = data.days.filter((d) => d && /^\d{4}-\d{2}-\d{2}$/.test(d.date) && Array.isArray(d.slots) && d.slots.length)
          .sort((a, b) => a.date.localeCompare(b.date))
        const total = list.reduce((n, d) => n + d.slots.length, 0)
        trackEvent('slots_loaded', { days: list.length, slots: total })
        slotsLoadedRef.current = true
        setDays(list)
        setSlotsState(total ? 'ready' : 'empty')
        setSelectedDate(list.length ? list[0].date : '')
        setSelectedSlot(null)
      })
      .catch(() => setSlotsState('error'))
  }

  function openBook(location) {
    trackEvent('cta_click', { location })
    trackEvent('form_step', { step: 1 })
    setSheetOpen(true)
    setStep(1)
    setErrors({})
    setFormError('')
    setBookError('')
    setSlotError(false)
    if (!slotsLoadedRef.current) loadSlots()
  }

  function closeBook() { setSheetOpen(false) }

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => { if (!prev[key]) return prev; const n = { ...prev }; delete n[key]; return n })
  }

  function validateStep1() {
    const e = {}
    if (!form.nombre.trim()) e.nombre = 'Escribe tu nombre'
    if (!form.empresa.trim()) e.empresa = 'Escribe el nombre de tu empresa'
    if (form.telefono.replace(/\D/g, '').length < 6) e.telefono = 'Escribe tu número de teléfono'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.correo.trim())) e.correo = 'Escribe un correo válido'
    if (!form.cargo) e.cargo = 'Elige tu cargo en la empresa'
    if (!form.necesidad) e.necesidad = 'Elige qué necesitas desarrollar'
    if (!form.consent) e.consent = 'Necesitamos tu autorización para contactarte'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  // Hero CTA: the form already sits in the hero card, so take the visitor straight to it
  function goToForm() {
    trackEvent('cta_click', { location: 'hero' })
    const input = document.getElementById('dwh-nombre')
    if (!input) { openBook('hero'); return }
    const smooth = window.matchMedia('(prefers-reduced-motion: no-preference)').matches
    cardRef.current?.scrollIntoView({ block: 'center', behavior: smooth ? 'smooth' : 'auto' })
    input.focus({ preventScroll: true })
  }

  function onCardFocus() {
    if (cardFocusedRef.current) return
    cardFocusedRef.current = true
    trackEvent('form_step', { step: 1 })
  }

  async function submitLead(e, idPrefix = 'dw') {
    e.preventDefault()
    if (submitting) return
    if (!validateStep1()) return
    setSubmitting(true)
    const payload = {
      nombre: form.nombre.trim(),
      empresa: form.empresa.trim(),
      correo: form.correo.trim().toLowerCase(),
      telefono: `${form.cc} ${form.telefono}`.trim(),
      cargo: form.cargo,
      necesidad: form.necesidad,
      bitacora: form.bitacora === true,
      lead_id: leadId,
    }
    const u = captureUtms()
    const c = captureClickIds()
    setFormError('')
    const res = await postLead({
      lead: payload,
      service: 'desarrollo-web',
      utms: u,
      click_ids: c,
      page_url: location.href,
      honeypot: form.sitio,
    })
    setSubmitting(false)
    if (!res.ok) {
      const fields = res.data.error === 'invalid_lead' && Array.isArray(res.data.fields) ? res.data.fields : []
      const known = fields.filter((f) => Object.prototype.hasOwnProperty.call(SERVER_FIELD_ERRORS, f))
      if (known.length) {
        setErrors(Object.fromEntries(known.map((f) => [SERVER_FIELD_ERRORS[f][0], SERVER_FIELD_ERRORS[f][1]])))
        document.getElementById(`${idPrefix}-${SERVER_FIELD_ERRORS[known[0]][0]}`)?.focus()
        return
      }
      setFormError(res.data.error === 'rate_limited'
        ? 'Hiciste varios intentos seguidos. Espera unos minutos o escríbenos por WhatsApp.'
        : 'No pudimos enviar tus datos. Revisa tu conexión e inténtalo de nuevo.')
      return
    }
    setLead(payload); setUtms(u); setClickIds(c)
    const leadEventId = eventIds(leadId, 'desarrollo-web').lead
    hashedUserData(payload)
      .then((ud) => { setUserData(ud); trackEvent('form_qualified', { level: 'precalificado', event_id: leadEventId, user_data: ud }) })
      .catch(() => trackEvent('form_qualified', { level: 'precalificado', event_id: leadEventId }))
    trackEvent('form_step', { step: 2 })
    setStep(2)
    setSheetOpen(true)
    if (!slotsLoadedRef.current) loadSlots()
  }

  async function confirmBook() {
    if (!selectedSlot) { setSlotError(true); return }
    if (booking) return
    setBooking(true); setBookError('')
    let res = null, data = {}
    try {
      res = await fetch('/api/agenda/book', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          start: selectedSlot.start,
          lead,
          service: 'desarrollo-web',
          utms,
          click_ids: clickIds,
          page_url: location.href,
          honeypot: form.sitio,
          modality,
        }),
      })
      data = await res.json().catch(() => ({}))
    } catch { res = null }
    setBooking(false)
    if (res && res.ok && data.ok) {
      trackEvent('booking_success', {
        date: selectedDate, time: selectedSlot.time || '', level: 'precalificado',
        event_id: eventIds(leadId, 'desarrollo-web').booking,
        ...(userData ? { user_data: userData } : {}),
      })
      trackEvent('form_step', { step: 3 })
      setConfirmation({ ...data, date: selectedDate, time: selectedSlot.time || '', modality })
      setStep(3)
      return
    }
    const code = data.error || (res ? 'http_' + res.status : 'network')
    trackEvent('booking_error', { reason: code })
    setBookError(code === 'slot_taken' || code === 'slot_unavailable'
      ? 'Ese horario acaba de ocuparse. Elige otro, por favor.'
      : code === 'rate_limited'
        ? 'Hiciste varios intentos seguidos. Espera unos minutos o escríbenos por WhatsApp.'
        : 'No pudimos agendar tu horario. Inténtalo de nuevo o escríbenos por WhatsApp.')
    if (code === 'slot_taken' || code === 'slot_unavailable') loadSlots()
  }

  // Index of the card closest to the centre of a carousel
  function centredCard(rail) {
    const center = rail.scrollLeft + rail.clientWidth / 2
    let best = 0, dist = Infinity
    ;[...rail.children].forEach((el, i) => {
      const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - center)
      if (d < dist) { dist = d; best = i }
    })
    return best
  }

  const selectedDay = days.find((d) => d.date === selectedDate)
  const firstName = (lead?.nombre || form.nombre || '').trim().split(/\s+/)[0] || ''
  const firstNameCap = firstName ? firstName.charAt(0).toUpperCase() + firstName.slice(1) : ''
  const doneTitle = firstNameCap ? `¡Listo, ${firstNameCap}! Te esperamos.` : '¡Listo! Te esperamos.'
  const doneDay = formatDayParts(confirmation?.date)

  return (
    <div className={`dw-page ${dmMono.variable}`}>
      <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
        <filter id="to-navy" colorInterpolationFilters="sRGB">
          <feFlood floodColor="#182345" />
          <feComposite in2="SourceAlpha" operator="in" />
        </filter>
      </svg>

      <div id="inicio">
        <section className="dw-hero">
          <div className="v4-wrap">
            <div className="hero-copy">
              <h1>
                <span className="ln" data-tina-field={tf(heroCopy, 'titleLine1')}>{heroHead ? <><span className="head">{heroHead}</span> {heroTail}</> : hero.titleLine1}</span>{' '}
                <span className="line2">{heroLead && <><span className="lead" data-tina-field={tf(heroCopy, 'titleLine2Before')}>{heroLead}</span> </>}<span className="hot" data-tina-field={tf(heroCopy, 'titleLine2Before')}>{heroRest}</span> <mark className="hl" data-tina-field={tf(heroCopy, 'titleLine2Highlight')}>{hero.titleLine2Highlight}</mark></span>
              </h1>
              <p className="sub" data-tina-field={tf(heroCopy, 'subtitle')}>{hero.subtitle}</p>
              <div className="hero-ctas">
                <button className="v4-btn v4-btn-pri" data-cta="hero" data-tina-field={tf(heroCopy, 'cta')} onClick={goToForm}>{hero.cta}</button>
              </div>
              <div className="dw-clients">
                <p data-tina-field={tf(heroCopy, 'meta')}>{hero.meta}</p>
                <div className="dw-clients-rail">
                  <div className="dw-clients-track">
                    <ul className="dw-clients-group">
                      {clientLogos.map((logo, i) => (
                        <li key={i}><img src={logo.src} alt={logo.alt} data-size={logo.size || 'normal'} data-tina-field={tf(heroCopy?.logos?.[i], 'src')} /></li>
                      ))}
                    </ul>
                    <ul className="dw-clients-group" aria-hidden="true">
                      {clientLogos.map((logo, i) => (
                        <li key={i}><img src={logo.src} alt="" data-size={logo.size || 'normal'} /></li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            <div className="dw-form-card" id="contacto" ref={cardRef} aria-labelledby="dwh-title">
              <h2 className="dw-form-title" id="dwh-title"><span className="dw-type" data-tina-field={tf(formCardCopy, 'title')}>{formCard.title}</span></h2>
              <p className="dw-form-lead" data-tina-field={tf(formCardCopy, 'lead')}>{formCard.lead}</p>
              <LeadForm
                idPrefix="dwh"
                form={form}
                errors={errors}
                setField={setField}
                onSubmit={(e) => submitLead(e, 'dwh')}
                submitting={submitting}
                formError={sheetOpen ? '' : formError}
                sheet={sheet}
                sheetCopy={sheetCopy}
                onFirstFocus={onCardFocus}
              />
            </div>
          </div>
        </section>
      </div>

      <LogoRelief copy={brand} tina={brandCopy} buttonLabel={finalCta.button} buttonTina={finalCopy} onBook={() => openBook('brand')} />

      <section className="dw-light dw-build" id="construimos">
        <div className="v4-wrap">
          <div className="dw-head">
            <span className="kick" data-tina-field={tf(buildCopy, 'kicker')}>{build.kicker}</span>
            <h2 className="dw-h2" data-tina-field={tf(buildCopy, 'titleLead')}>{build.titleLead} <span className="mark" data-tina-field={tf(buildCopy, 'titleAccent')}>{build.titleAccent}</span></h2>
            <p className="dw-lead" data-tina-field={tf(buildCopy, 'lead')}>{build.lead}</p>
          </div>
          <div className="dw-build-grid">
            {buildItems.map((item, i) => {
              const itemCopy = buildCopy?.items?.[i]
              return (
                <article className={i < 2 ? 'dw-build-card' : 'dw-build-item'} key={i} style={{ '--i': i }} data-tina-field={tf(itemCopy, 'icon')}>
                  {i < 2 ? <BuildVisual name={item.icon} /> : <span className="dw-build-ic"><BuildIcon name={item.icon} /></span>}
                  <div>
                    <h3 data-tina-field={tf(itemCopy, 'title')}>{item.title}</h3>
                    <p data-tina-field={tf(itemCopy, 'text')}>{item.text}</p>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      <ProcessStory copy={process} tina={processCopy} items={processItems} itemsCopy={processCopy?.items} cursors={brand.cursors} pauseLabel={brand.pause} playLabel={brand.play} />

      <section className="dw-light dw-buyers" id="para-quien">
        <div className="v4-wrap">
          <div className="dw-head">
            <span className="kick" data-tina-field={tf(buyersCopy, 'kicker')}>{buyersSection.kicker}</span>
            <h2 className="dw-h2" data-tina-field={tf(buyersCopy, 'titleLead')}>{buyersSection.titleLead} <span className="mark" data-tina-field={tf(buyersCopy, 'titleAccent')}>{buyersSection.titleAccent}</span></h2>
            <p className="dw-lead" data-tina-field={tf(buyersCopy, 'lead')}>{buyersSection.lead}</p>
          </div>
          <div className="dw-buyers-grid">
            {buyerItems.map((item, i) => {
              const itemCopy = buyersCopy?.items?.[i]
              return (
                <article className="dw-buyer-card" key={i} style={{ '--i': i }}>
                  <span className="dw-buyer-tag" data-tina-field={tf(itemCopy, 'tag')}>{item.tag}</span>
                  <h3 data-tina-field={tf(itemCopy, 'title')}>{item.title}</h3>
                  <p data-tina-field={tf(itemCopy, 'text')}>{item.text}</p>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      <section className="dw-dark dw-cases" id="casos">
        <div className="v4-wrap">
          <div className="dw-head">
            <span className="kick" data-tina-field={tf(casesCopy, 'kicker')}>{casesSection.kicker}</span>
            <h2 className="dw-h2" data-tina-field={tf(casesCopy, 'titleLead')}>{casesSection.titleLead} <span className="mark" data-tina-field={tf(casesCopy, 'titleAccent')}>{casesSection.titleAccent}</span></h2>
            <p className="dw-lead" data-tina-field={tf(casesCopy, 'lead')}>{casesSection.lead}</p>
          </div>
          <div className="rail" ref={caseRailRef} onScroll={(e) => setCaseDot(centredCard(e.currentTarget))}>
            {caseItems.map((c, i) => {
              const caseCopy = casesCopy?.items?.[i]
              return (
                <article className="cs" key={i} style={{ '--i': i }}>
                  <header className="cs-top">
                    <div className="cs-logo">
                      {c.logo ? (
                        <Image
                          src={c.logo.src}
                          alt={c.logo.alt}
                          width={c.logo.width}
                          height={c.logo.height}
                          className={`cs-logo-img${c.logo.navy ? ' cs-logo-navy' : ''}${c.logo.large ? ' cs-logo-lg' : ''}`}
                          data-tina-field={tf(caseCopy?.logo, 'src')}
                        />
                      ) : (
                        <span className="cs-wordmark">{c.wordmark}</span>
                      )}
                    </div>
                    <p className="cs-tag">{casesSection.tagPrefix} <span className="cs-stage" data-tina-field={tf(caseCopy, 'tag')}>{c.tag}</span></p>
                  </header>
                  <div className="cs-num" data-tina-field={tf(caseCopy, 'num')}>{c.num}</div>
                  <p className="cs-lbl" data-tina-field={tf(caseCopy, 'label')}>{c.label}</p>
                  <p className="cs-txt" data-tina-field={tf(caseCopy, 'text')}>{c.text}</p>
                  <span className="cs-per" data-tina-field={tf(caseCopy, 'period')}>{c.period}</span>
                </article>
              )
            })}
          </div>
          <div className="dots">
            {caseItems.map((_, i) => (
              <button key={i} className="dot" aria-current={caseDot === i} aria-label={`Caso ${i + 1}`} onClick={() => caseRailRef.current?.children[i]?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })} />
            ))}
          </div>
          <p className="foot-note" data-tina-field={tf(casesCopy, 'footNote')}>{casesSection.footNote} <a href="https://manya.pe/presentacion" target="_blank" rel="noopener" data-tina-field={tf(casesCopy, 'footLink')}>{casesSection.footLink}</a></p>
          <div className="dw-case-cta">
            <button className="v4-btn v4-btn-pri" data-tina-field={tf(finalCopy, 'button')} onClick={() => openBook('cases')}>{finalCta.button}</button>
          </div>
        </div>
      </section>

      <section className="dw-light dw-testimonials" id="testimonios">
        <div className="v4-wrap">
          <div className="dw-testi-layout">
            <div className="dw-head dw-testi-head">
              <span className="kick" data-tina-field={tf(testimonialsCopy, 'kicker')}>{testimonialsSection.kicker}</span>
              <h2 className="dw-h2" data-tina-field={tf(testimonialsCopy, 'titleLead')}>{testimonialsSection.titleLead} <span className="mark" data-tina-field={tf(testimonialsCopy, 'titleAccent')}>{testimonialsSection.titleAccent}</span></h2>
              <p className="dw-lead" data-tina-field={tf(testimonialsCopy, 'lead')}>{testimonialsSection.lead}</p>
            </div>
            <div className="dw-testi-cols">
              {testiCols.map((col, ci) => (
                <div className="dw-testi-col" key={ci}>
                  <div className="dw-testi-track" data-speed={ci === 0 ? 28 : 24} style={{ '--shift': ci === 0 ? 0 : -0.24 }}>
                    <div className="dw-testi-group">
                      {col.map(({ t, i }) => <TestiCard key={`${ci}-${i}`} t={t} tCopy={testimonialsCopy?.items?.[i]} />)}
                    </div>
                    <div className="dw-testi-group" aria-hidden="true">
                      {col.map(({ t, i }) => <TestiCard key={`d-${ci}-${i}`} t={t} tCopy={testimonialsCopy?.items?.[i]} dup />)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="dw-testi-col dw-testi-mobile">
              <div className="dw-testi-track" data-speed="26">
                <div className="dw-testi-group">
                  {testiEntries.map(({ t, i }) => <TestiCard key={`m-${i}`} t={t} tCopy={testimonialsCopy?.items?.[i]} />)}
                </div>
                <div className="dw-testi-group" aria-hidden="true">
                  {testiEntries.map(({ t, i }) => <TestiCard key={`md-${i}`} t={t} tCopy={testimonialsCopy?.items?.[i]} dup />)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="dw-final">
        <FinalDots />
        <div className="v4-wrap dw-final-inner">
          <div className="dw-final-copy">
            <h2 className="dw-h2" data-tina-field={tf(finalCopy, 'titleLead')}>{finalCta.titleLead} <span className="mark" data-tina-field={tf(finalCopy, 'titleAccent')}>{finalCta.titleAccent}</span></h2>
            <p className="dw-lead" data-tina-field={tf(finalCopy, 'body')}>{finalCta.body}</p>
            <button className="v4-btn v4-btn-pri" data-tina-field={tf(finalCopy, 'button')} onClick={() => openBook('final')}>{finalCta.button}</button>
          </div>
        </div>
      </section>

      {sheetOpen && (
        <div className="ov on" role="dialog" aria-modal="true" aria-labelledby="dw-bk-t" onPointerDown={(e) => { ovDownRef.current = e.target === e.currentTarget }} onClick={(e) => { if (ovDownRef.current && e.target === e.currentTarget) closeBook(); ovDownRef.current = false }}>
          <div className="sheet">
            <div className="grab" />
            <button className="x" onClick={closeBook} aria-label="Cerrar">×</button>

            {step === 1 && (
              <div data-step="1">
                <div className="prog"><i className="on" /><i /><em>1/2</em></div>
                <h3 id="dw-bk-t" ref={sheetTitleRef} tabIndex={-1} data-tina-field={tf(sheetCopy, 'step1Title')}>{sheet.step1Title}</h3>
                <div className="f-hint" data-tina-field={tf(sheetCopy, 'hintFreeBody')}><b data-tina-field={tf(sheetCopy, 'hintFreeBold')}>{sheet.hintFreeBold}</b> {sheet.hintFreeBody}</div>
                <LeadForm
                  idPrefix="dw"
                  form={form}
                  errors={errors}
                  setField={setField}
                  onSubmit={(e) => submitLead(e, 'dw')}
                  submitting={submitting}
                  formError={formError}
                  sheet={sheet}
                  sheetCopy={sheetCopy}
                />
              </div>
            )}

            {step === 2 && (
              <div data-step="2">
                <div className="prog"><i className="on" /><i className="on" /><em>2/2</em></div>
                <h3 id="dw-bk-t" tabIndex={-1} ref={sheetTitleRef} data-tina-field={tf(sheetCopy, 'step2Title')}>{sheet.step2Title}</h3>
                <div className="modes">
                  <button className="mode" data-m="presencial" aria-pressed={modality === 'presencial'} onClick={() => setModality('presencial')}>
                    <em data-tina-field={tf(sheetCopy, 'modeRecommended')}>{sheet.modeRecommended}</em><span className="rd" /><b data-tina-field={tf(sheetCopy, 'modePresencial')}>{sheet.modePresencial}</b><span className="d" data-tina-field={tf(sheetCopy, 'modePresencialPlace')}>{sheet.modePresencialPlace}</span>
                  </button>
                  <button className="mode" data-m="virtual" aria-pressed={modality === 'virtual'} onClick={() => setModality('virtual')}>
                    <span className="rd" /><b data-tina-field={tf(sheetCopy, 'modeVirtual')}>{sheet.modeVirtual}</b><span className="d" data-tina-field={tf(sheetCopy, 'modeVirtualPlace')}>{sheet.modeVirtualPlace}</span>
                  </button>
                </div>
                <div className="mode-extra">
                  <div className={`nudge${modality === 'virtual' ? '' : ' is-hidden'}`} aria-hidden={modality !== 'virtual'}>
                    <b data-tina-field={tf(sheetCopy, 'nudgeTitle')}>{sheet.nudgeTitle}</b>
                    <p data-tina-field={tf(sheetCopy, 'nudgeBody')}>{sheet.nudgeBody}</p>
                  </div>
                  <div className={`place${modality === 'presencial' ? '' : ' is-hidden'}`} aria-hidden={modality !== 'presencial'}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" style={{ flex: 'none' }}><path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11z" stroke="#2396FE" strokeWidth="2" strokeLinejoin="round" /><circle cx="12" cy="10" r="2.6" stroke="#2396FE" strokeWidth="2" /></svg>
                    <div><b>Av. Almirante Miguel Grau 629, Of. 406</b><br />Barranco, Lima<br /><a href={MAPS_URL} target="_blank" rel="noopener" data-tina-field={tf(sheetCopy, 'mapsLink')}>{sheet.mapsLink}</a></div>
                  </div>
                </div>
                <div id="dw-sched">
                  {slotsState === 'loading' && <p className="sh-sub" data-tina-field={tf(sheetCopy, 'slotsLoading')}>{sheet.slotsLoading}</p>}
                  {slotsState === 'error' && <p className="sh-sub" data-tina-field={tf(sheetCopy, 'slotsErrorText')}>{sheet.slotsErrorText} <button className="linkbtn blue" data-tina-field={tf(sheetCopy, 'slotsRetry')} onClick={loadSlots}>{sheet.slotsRetry}</button></p>}
                  {slotsState === 'empty' && <p className="sh-sub" data-tina-field={tf(sheetCopy, 'slotsEmpty')}>{sheet.slotsEmpty}</p>}
                  {slotsState === 'ready' && (
                    <>
                      <span className="slbl" data-tina-field={tf(sheetCopy, 'pickDay')}>{sheet.pickDay}</span>
                      <DayRail>
                        {days.map((d) => (
                          <button key={d.date} className="pill" data-day={d.date} aria-pressed={selectedDate === d.date} onClick={() => {
                            if (selectedDate !== d.date) { setSelectedDate(d.date); setSelectedSlot(null) }
                          }}>
                            {formatDay(d.date)}
                          </button>
                        ))}
                      </DayRail>
                      <span className="slbl" data-tina-field={tf(sheetCopy, 'pickTime')}>{sheet.pickTime}</span>
                      <div className="pills">
                        {(selectedDay?.slots || []).map((s) => (
                          <button key={s.start} className="pill" data-time={s.time} aria-pressed={selectedSlot?.start === s.start} onClick={() => { setSelectedSlot(s); setSlotError(false); trackEvent('slot_selected', { date: selectedDate, time: s.time || '' }) }}>
                            {s.time}
                          </button>
                        ))}
                      </div>
                      {slotError && <p className="err on" data-tina-field={tf(sheetCopy, 'slotRequired')}>{sheet.slotRequired}</p>}
                    </>
                  )}
                </div>
                {bookError && <p className="err on">{bookError}</p>}
                <button className="v4-btn v4-btn-rose v4-btn-full" onClick={confirmBook} disabled={booking}>
                  {booking ? sheet.bookingButton : modality === 'presencial' ? sheet.confirmPresencial : sheet.confirmVirtual}
                </button>
                <button className="linkbtn" data-tina-field={tf(sheetCopy, 'back')} onClick={() => setStep(1)}>{sheet.back}</button>
              </div>
            )}

            {step === 3 && (
              <div data-step="3" className="done-step">
                <div className="done-ic" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none"><path d="M5 12.5l4.2 4.2L19 7" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </div>
                <h3 id="dw-bk-t" tabIndex={-1} ref={sheetTitleRef}>{doneTitle}</h3>
                <div className="done-when">
                  <div className="cal" aria-hidden="true">
                    <span className="cal-mon">{doneDay.month}</span>
                    <span className="cal-day">{doneDay.day}</span>
                  </div>
                  <div className="done-when-txt">
                    <b>{doneDay.weekdayLong} · {confirmation?.time}</b>
                    <span data-tina-field={tf(sheetCopy, 'doneTimeZone')}>{sheet.doneTimeZone}</span>
                    <span data-tina-field={tf(sheetCopy, confirmation?.modality === 'presencial' ? 'doneModalityPresencial' : 'doneModalityVirtual')}>{confirmation?.modality === 'presencial' ? sheet.doneModalityPresencial : sheet.doneModalityVirtual}</span>
                  </div>
                </div>
                {confirmation?.modality === 'presencial' && (
                  <>
                    <div className="done-place">
                      <div className="map-thumb" aria-hidden="true">
                        <svg viewBox="0 0 96 96" focusable="false">
                          <rect width="96" height="96" fill="#EAF4FF" />
                          <path d="M-8 24L104 12" stroke="#fff" strokeWidth="9" />
                          <path d="M-8 64L104 50" stroke="#fff" strokeWidth="8" />
                          <path d="M30-8L22 104" stroke="#fff" strokeWidth="7" />
                          <path d="M72-8L64 104" stroke="#fff" strokeWidth="6" />
                          <path d="M0 82L96 92" stroke="#CFE3F7" strokeWidth="4" />
                          <path d="M10 0L0 96" stroke="#CFE3F7" strokeWidth="4" />
                          <path d="M64 0L96 28" stroke="#D7E8FA" strokeWidth="5" />
                          <circle cx="48" cy="48" r="14" fill="#2396FE" opacity=".14" />
                          <path d="M48 32c-7 0-12.5 5.6-12.5 12.5C35.5 54 48 68 48 68s12.5-14 12.5-23.5C60.5 37.6 55 32 48 32z" fill="#2396FE" />
                          <circle cx="48" cy="44.5" r="4.2" fill="#fff" />
                        </svg>
                      </div>
                      <div className="done-place-txt">
                        <b>Av. Almirante Miguel Grau 629</b>
                        <span>Oficina 406 · Barranco, Lima</span>
                        <a href={MAPS_URL} target="_blank" rel="noopener" data-tina-field={tf(sheetCopy, 'doneMapsLink')}>{sheet.doneMapsLink}</a>
                      </div>
                    </div>
                    <p className="done-attr">Mapa © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a></p>
                  </>
                )}
                {confirmation?.modality === 'virtual' && confirmation?.meet_link && (
                  <p className="done-meet"><a href={confirmation.meet_link} target="_blank" rel="noopener" data-tina-field={tf(sheetCopy, 'doneMeetLink')}>{sheet.doneMeetLink}</a></p>
                )}
                <p className="done-close" data-tina-field={tf(sheetCopy, 'doneClose')}>{sheet.doneClose}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
