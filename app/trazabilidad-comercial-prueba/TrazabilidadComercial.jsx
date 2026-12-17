'use client'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { DM_Mono } from 'next/font/google'
import Image from 'next/image'
import { captureClickIds, captureUtms } from '@/lib/utm'
import { eventIds, hashedUserData } from '@/lib/tracking'
import { createTracker } from '@/lib/landing-analytics'
import LeadForm from './LeadForm'
import LogoRelief from './LogoRelief'
import ProcessStory from './ProcessStory'
import FinalDots from './FinalDots'
import ReportStory from './ReportStory'
import { DashboardMock, FaqSection, HeroTrust, SymptomsSection } from './Sections'
import { playHeroEntrance } from './heroEntrance'
import { tf, withDefaults } from '@/components/tina-copy'
import defaults from '@/content/trazabilidad-comercial.json'
import './trazabilidad.css'
import './trazabilidad-sections.css'
import './trazabilidad-blocks.css'
import './trazabilidad-sheet.css'
import './trazabilidad-effects.css'
import './trazabilidad-showcase.css'

const dmMono = DM_Mono({ subsets: ['latin'], weight: ['400', '500'], display: 'swap', variable: '--tc-dmmono' })

const SERVICE_KEY = 'trazabilidad-comercial'
// One prefix per service. GTM must create the tc_* triggers; Mapa de Fugas keeps mdf_* and Desarrollo Web dw_*.
const trackEvent = createTracker('tc_', { service: SERVICE_KEY })

const SERVER_FIELD_ERRORS = {
  nombre: ['nombre', 'Revisa tu nombre: usa solo letras'],
  empresa: ['empresa', 'Revisa el nombre de tu empresa'],
  telefono: ['telefono', 'Revisa tu número de teléfono y el código de país'],
  correo: ['correo', 'Escribe un correo válido'],
  cargo: ['cargo', 'Elige tu cargo en la empresa'],
  necesidad: ['necesidad', 'Elige qué necesitas ordenar'],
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

// One testimonial card. `dup` is the aria-hidden copy that closes the loop: no Tina bindings and no alt.
function TestiCard({ t, tCopy, dup = false }) {
  return (
    <article className="tc-testi-card">
      <span className="tc-testi-stars" aria-hidden="true">★★★★★</span>
      <p className="tc-testi-text" data-tina-field={dup ? undefined : tf(tCopy, 'text')} dangerouslySetInnerHTML={{ __html: t.text }} />
      <div className="tc-testi-author">
        <span className="tc-testi-logo"><img src={t.logo} alt={dup ? '' : t.metric} loading="lazy" decoding="async" data-tina-field={dup ? undefined : tf(tCopy, 'logo')} /></span>
        <span className="tc-testi-who">
          <b data-tina-field={dup ? undefined : tf(tCopy, 'name')}>{t.name}</b>
          <em data-tina-field={dup ? undefined : tf(tCopy, 'role')}>{t.role}</em>
        </span>
      </div>
    </article>
  )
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

const MAPS_URL = 'https://www.google.com/maps/search/?api=1&query=Manya%20Av.%20Almte.%20Miguel%20Grau%20629%2C%20Barranco%2015063&query_place_id=ChIJkX1mMB7IBZERVCPHlimm4zo'

function formatDayParts(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ''))
  if (!m) return { dow: '', date: ymd || '', day: '', month: '', weekdayLong: '' }
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0)
  const dow = new Intl.DateTimeFormat('es-PE', { weekday: 'short' }).format(d).replace(/\.$/, '')
  const date = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' }).format(d).replace(/\.$/, '')
  const month = new Intl.DateTimeFormat('es-PE', { month: 'short' }).format(d).replace(/\.$/, '').toUpperCase()
  const longDow = new Intl.DateTimeFormat('es-PE', { weekday: 'long' }).format(d)
  return {
    dow, date, day: String(d.getDate()), month,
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

const DELIVERABLE_ICONS = {
  map: (
    <>
      <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z" />
      <path d="M9 4v14M15 6v14" />
    </>
  ),
  pulse: <path d="M3 12h4l2-7 4 14 2-7h6" />,
  link: (
    <>
      <path d="M10 13a5 5 0 0 0 7.07 0l2-2a5 5 0 0 0-7.07-7.07l-1.15 1.15" />
      <path d="M14 11a5 5 0 0 0-7.07 0l-2 2A5 5 0 0 0 12 20.07l1.15-1.15" />
    </>
  ),
  scale: (
    <>
      <path d="M12 3v18M5 7h14" />
      <path d="M7 7l-4 7h8L7 7ZM17 7l-4 7h8l-4-7Z" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20V10M10 20V4M16 20v-7" />
      <path d="M2 20h20" />
    </>
  ),
  book: (
    <>
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
    </>
  ),
}

function DeliverableIcon({ name }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {DELIVERABLE_ICONS[name] || DELIVERABLE_ICONS.map}
    </svg>
  )
}

// Layout effects run before paint on the client; on the server they would only warn.
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

function useMobileAccordion() {
  const [mobile, setMobile] = useState(false)
  useIsoLayoutEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)')
    const pick = () => setMobile(mq.matches)
    pick()
    mq.addEventListener('change', pick)
    return () => mq.removeEventListener('change', pick)
  }, [])
  return mobile
}

// Deliverables: a normal card on desktop; an accessible accordion on phones (title opens the text).
function DeliverableCard({ item, itemCopy, finalCta, dashMetrics }) {
  const id = useId()
  const mobile = useMobileAccordion()
  const [open, setOpen] = useState(false)
  const featured = item.icon === 'chart'
  const expanded = !mobile || open
  const toggle = () => { if (mobile) setOpen((cur) => !cur) }
  return (
    <article className={`tc-deliverable${featured ? ' is-featured' : ''}`} data-open={open ? '' : undefined}>
      <span className="tc-deliverable-ic" data-tina-field={tf(itemCopy, 'icon')}><DeliverableIcon name={item.icon} /></span>
      <div className="tc-deliverable-body">
        <h3>
          <button
            type="button"
            className="tc-deliverable-toggle"
            id={`${id}-t`}
            aria-expanded={expanded}
            aria-controls={`${id}-p`}
            onClick={toggle}
          >
            <span data-tina-field={tf(itemCopy, 'title')}>{item.title}</span>
            <svg className="tc-deliverable-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6" /></svg>
          </button>
        </h3>
        <div className="tc-deliverable-desc" id={`${id}-p`} role="region" aria-labelledby={`${id}-t`} inert={expanded ? undefined : ''}>
          <div><p data-tina-field={tf(itemCopy, 'text')}>{item.text}</p></div>
        </div>
      </div>
      {featured && (
        <DashboardMock compact title={item.title} note={finalCta.dashboardNote} metrics={dashMetrics} />
      )}
    </article>
  )
}

export default function TrazabilidadComercial({ copy }) {
  const heroCopy = copy?.hero
  const hero = withDefaults(heroCopy, defaults.hero)
  const formCardCopy = copy?.formCard
  const formCard = withDefaults(formCardCopy, defaults.formCard)
  const journeyCopy = copy?.journey
  const journey = withDefaults(journeyCopy, defaults.journey)
  const journeyStates = (journey.states || defaults.journey.states).map((item, i) => withDefaults(item, defaults.journey.states[i] || {}))
  const symptomsCopy = copy?.symptoms
  const symptoms = withDefaults(symptomsCopy, defaults.symptoms)
  const symptomItems = (symptoms.items || defaults.symptoms.items).map((item, i) => withDefaults(item, defaults.symptoms.items[i] || {}))
  const buyersCopy = copy?.buyers
  const buyersSection = withDefaults(buyersCopy, defaults.buyers)
  const buyerItems = (buyersSection.items || defaults.buyers.items).map((item, i) => withDefaults(item, defaults.buyers.items[i] || {}))
  const deliverablesCopy = copy?.deliverables
  const deliverables = withDefaults(deliverablesCopy, defaults.deliverables)
  const deliverableItems = (deliverables.items || defaults.deliverables.items).map((item, i) => withDefaults(item, defaults.deliverables.items[i] || {}))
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
  const faqCopy = copy?.faq
  const faq = withDefaults(faqCopy, defaults.faq)
  const faqItems = (faq.items || defaults.faq.items).map((item, i) => withDefaults(item, defaults.faq.items[i] || {}))
  const finalCopy = copy?.finalCta
  const finalCta = withDefaults(finalCopy, defaults.finalCta)
  const dashMetrics = finalCta.dashboardMetrics?.length ? finalCta.dashboardMetrics : defaults.finalCta.dashboardMetrics
  const brandCopy = copy?.brand
  const brand = withDefaults(brandCopy, defaults.brand)
  const sheetCopy = copy?.sheet
  const sheet = withDefaults(sheetCopy, defaults.sheet)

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
  const caseRailRef = useRef(null)
  const slotsLoadedRef = useRef(false)
  const sheetTitleRef = useRef(null)
  const ovDownRef = useRef(false)
  const cardRef = useRef(null)
  const cardFocusedRef = useRef(false)

  useEffect(() => {
    captureUtms()
  }, [])

  // The hero h1 enters line by line, once (heroEntrance.js; the rest of the hero enters by CSS)
  useEffect(() => playHeroEntrance(document.querySelector('.tc-page .tc-hero h1')), [])

  // Cards rise once when they enter the viewport (~18% visible). Without JS they simply stay visible.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined
    const els = document.querySelectorAll('.tc-page .tc-buyer-card, .tc-page .tc-case')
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
    const tracks = [...document.querySelectorAll('.tc-page .tc-testi-track')]
    if (!tracks.length) return undefined
    const setDuration = (track) => {
      const group = track.querySelector('.tc-testi-group')
      if (!group) return
      const height = group.getBoundingClientRect().height
      if (height <= 0) return
      const speed = Number(track.dataset.speed) || 26
      track.style.setProperty('--dur', `${Math.max(18, height / speed).toFixed(2)}s`)
    }
    const ro = new ResizeObserver(() => tracks.forEach(setDuration))
    tracks.forEach((track) => {
      setDuration(track)
      const group = track.querySelector('.tc-testi-group')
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
    if (!form.necesidad) e.necesidad = 'Elige qué necesitas ordenar'
    if (!form.consent) e.consent = 'Necesitamos tu autorización para contactarte'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  // Hero CTA: the form already sits in the hero card, so take the visitor straight to it
  function goToForm() {
    trackEvent('cta_click', { location: 'hero' })
    const input = document.getElementById('tch-nombre')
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

  async function submitLead(e, idPrefix = 'tc') {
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
      service: SERVICE_KEY,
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
    const leadEventId = eventIds(leadId, SERVICE_KEY).lead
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
          service: SERVICE_KEY,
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
        event_id: eventIds(leadId, SERVICE_KEY).booking,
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

  const selectedDay = days.find((d) => d.date === selectedDate)
  const firstName = (lead?.nombre || form.nombre || '').trim().split(/\s+/)[0] || ''
  const firstNameCap = firstName ? firstName.charAt(0).toUpperCase() + firstName.slice(1) : ''
  const doneTitle = firstNameCap ? `¡Listo, ${firstNameCap}! Te esperamos.` : '¡Listo! Te esperamos.'
  const doneDay = formatDayParts(confirmation?.date)

  return (
    <div className={`tc-page ${dmMono.variable}`}>
      <div id="inicio">
        <section className="tc-hero">
          <div className="v4-wrap">
            <div className="hero-copy">
              <h1>
                <span className="ln" data-tina-field={tf(heroCopy, 'titleLine1')}>{hero.titleLine1}</span>{' '}
                <span className="line2">
                  <span className="hot" data-tina-field={tf(heroCopy, 'titleLine2Before')}>{hero.titleLine2Before}</span>{' '}
                  <mark className="hl" data-tina-field={tf(heroCopy, 'titleLine2Highlight')}>{hero.titleLine2Highlight}</mark>
                </span>
              </h1>
              <p className="sub" data-tina-field={tf(heroCopy, 'subtitle')}>{hero.subtitle}</p>
              <div className="hero-ctas">
                <button className="v4-btn v4-btn-pri" data-cta="hero" data-tina-field={tf(heroCopy, 'cta')} onClick={goToForm}>{hero.cta}</button>
              </div>
              <HeroTrust hero={hero} heroCopy={heroCopy} />
            </div>

            <div className="tc-form-card" id="contacto" ref={cardRef} aria-labelledby="tch-title">
              <h2 className="tc-form-title" id="tch-title"><span className="tc-type" data-tina-field={tf(formCardCopy, 'title')}>{formCard.title}</span></h2>
              <p className="tc-form-lead" data-tina-field={tf(formCardCopy, 'lead')}>{formCard.lead}</p>
              <LeadForm
                idPrefix="tch"
                form={form}
                errors={errors}
                setField={setField}
                onSubmit={(e) => submitLead(e, 'tch')}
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

      <ReportStory copy={journey} tina={journeyCopy} states={journeyStates} />

      <SymptomsSection data={symptoms} tina={symptomsCopy} items={symptomItems} />

      <section className="tc-buyers" id="para-quien">
        <div className="v4-wrap">
          <div className="tc-head">
            <span className="kick" data-tina-field={tf(buyersCopy, 'kicker')}>{buyersSection.kicker}</span>
            <h2 className="tc-h2" data-tina-field={tf(buyersCopy, 'titleLead')}>{buyersSection.titleLead} <span className="mark" data-tina-field={tf(buyersCopy, 'titleAccent')}>{buyersSection.titleAccent}</span></h2>
            <p className="tc-lead" data-tina-field={tf(buyersCopy, 'lead')}>{buyersSection.lead}</p>
          </div>
          <div className="tc-buyers-grid">
            {buyerItems.map((item, i) => {
              const itemCopy = buyersCopy?.items?.[i]
              return (
                <article className="tc-buyer-card" key={i} style={{ '--i': i }}>
                  <span className="tc-buyer-tag" data-tina-field={tf(itemCopy, 'tag')}>{item.tag}</span>
                  <h3 data-tina-field={tf(itemCopy, 'title')}>{item.title}</h3>
                  <p data-tina-field={tf(itemCopy, 'text')}>{item.text}</p>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      <section className="tc-light tc-deliverables" id="que-incluye">
        <div className="v4-wrap">
          <div className="tc-head">
            <span className="kick" data-tina-field={tf(deliverablesCopy, 'kicker')}>{deliverables.kicker}</span>
            <h2 className="tc-h2" data-tina-field={tf(deliverablesCopy, 'titleLead')}>{deliverables.titleLead} <span className="mark" data-tina-field={tf(deliverablesCopy, 'titleAccent')}>{deliverables.titleAccent}</span></h2>
            <p className="tc-lead" data-tina-field={tf(deliverablesCopy, 'lead')}>{deliverables.lead}</p>
          </div>
          <div className="tc-deliverables-grid">
            {deliverableItems.map((item, i) => (
              <DeliverableCard key={i} item={item} itemCopy={deliverablesCopy?.items?.[i]} finalCta={finalCta} dashMetrics={dashMetrics} />
            ))}
          </div>
        </div>
      </section>

      <ProcessStory copy={process} tina={processCopy} items={processItems} itemsCopy={processCopy?.items} />

      <section className="tc-cases" id="casos">
        <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
          <filter id="tc-to-navy" colorInterpolationFilters="sRGB">
            <feFlood floodColor="#182345" />
            <feComposite in2="SourceAlpha" operator="in" />
          </filter>
        </svg>
        <div className="v4-wrap">
          <div className="tc-head">
            <span className="kick" data-tina-field={tf(casesCopy, 'kicker')}>{casesSection.kicker}</span>
            <h2 className="tc-h2" data-tina-field={tf(casesCopy, 'titleLead')}>{casesSection.titleLead} <span className="mark" data-tina-field={tf(casesCopy, 'titleAccent')}>{casesSection.titleAccent}</span></h2>
            <p className="tc-lead" data-tina-field={tf(casesCopy, 'lead')}>{casesSection.lead}</p>
          </div>
          <div className="tc-case-rail" ref={caseRailRef} onScroll={(e) => setCaseDot(centredCard(e.currentTarget))}>
            {caseItems.map((c, i) => {
              const caseCopy = casesCopy?.items?.[i]
              return (
                <article className="tc-case" key={i} style={{ '--i': i }}>
                  <header className="tc-case-top">
                    <div className="tc-case-logo">
                      {c.logo ? (
                        <Image
                          src={c.logo.src}
                          alt={c.logo.alt}
                          width={c.logo.width}
                          height={c.logo.height}
                          className={`tc-case-logo-img${c.logo.navy ? ' tc-case-logo-navy' : ''}${c.logo.large ? ' tc-case-logo-lg' : ''}`}
                          data-tina-field={tf(caseCopy?.logo, 'src')}
                        />
                      ) : (
                        <span className="tc-case-wordmark">{c.wordmark}</span>
                      )}
                    </div>
                    <p className="tc-case-tag">{casesSection.tagPrefix} <span className="tc-case-stage" data-tina-field={tf(caseCopy, 'tag')}>{c.tag}</span></p>
                  </header>
                  <div className="tc-case-num" data-tina-field={tf(caseCopy, 'num')}>{c.num}</div>
                  <p className="tc-case-lbl" data-tina-field={tf(caseCopy, 'label')}>{c.label}</p>
                  <p className="tc-case-txt" data-tina-field={tf(caseCopy, 'text')}>{c.text}</p>
                  <span className="tc-case-per" data-tina-field={tf(caseCopy, 'period')}>{c.period}</span>
                </article>
              )
            })}
          </div>
          <div className="tc-case-dots">
            {caseItems.map((_, i) => (
              <button key={i} className="tc-case-dot" aria-current={caseDot === i} aria-label={`Caso ${i + 1}`} onClick={() => caseRailRef.current?.children[i]?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })} />
            ))}
          </div>
          <p className="tc-case-note" data-tina-field={tf(casesCopy, 'footNote')}>{casesSection.footNote} <a href="https://manya.pe/presentacion" target="_blank" rel="noopener" data-tina-field={tf(casesCopy, 'footLink')}>{casesSection.footLink}</a></p>
          <div className="tc-case-cta">
            <button className="v4-btn v4-btn-pri" data-tina-field={tf(finalCopy, 'button')} onClick={() => openBook('cases')}>{finalCta.button}</button>
          </div>
        </div>
      </section>

      <section className="tc-testimonials" id="testimonios">
        <div className="v4-wrap">
          <div className="tc-testi-layout">
            <div className="tc-head tc-testi-head">
              <span className="kick" data-tina-field={tf(testimonialsCopy, 'kicker')}>{testimonialsSection.kicker}</span>
              <h2 className="tc-h2" data-tina-field={tf(testimonialsCopy, 'titleLead')}>{testimonialsSection.titleLead} <span className="mark" data-tina-field={tf(testimonialsCopy, 'titleAccent')}>{testimonialsSection.titleAccent}</span></h2>
              <p className="tc-lead" data-tina-field={tf(testimonialsCopy, 'lead')}>{testimonialsSection.lead}</p>
            </div>
            <div className="tc-testi-cols">
              {testiCols.map((col, ci) => (
                <div className="tc-testi-col" key={ci}>
                  <div className="tc-testi-track" data-speed={ci === 0 ? 28 : 24} style={{ '--shift': ci === 0 ? 0 : -0.24 }}>
                    <div className="tc-testi-group">
                      {col.map(({ t, i }) => <TestiCard key={`${ci}-${i}`} t={t} tCopy={testimonialsCopy?.items?.[i]} />)}
                    </div>
                    <div className="tc-testi-group" aria-hidden="true">
                      {col.map(({ t, i }) => <TestiCard key={`d-${ci}-${i}`} t={t} tCopy={testimonialsCopy?.items?.[i]} dup />)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="tc-testi-col tc-testi-mobile">
              <div className="tc-testi-track" data-speed="26">
                <div className="tc-testi-group">
                  {testiEntries.map(({ t, i }) => <TestiCard key={`m-${i}`} t={t} tCopy={testimonialsCopy?.items?.[i]} />)}
                </div>
                <div className="tc-testi-group" aria-hidden="true">
                  {testiEntries.map(({ t, i }) => <TestiCard key={`md-${i}`} t={t} tCopy={testimonialsCopy?.items?.[i]} dup />)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <FaqSection data={faq} tina={faqCopy} items={faqItems} />

      <section className="tc-final">
        <FinalDots word={false} />
        <div className="v4-wrap tc-final-inner">
          <div className="tc-final-copy">
            <h2 className="tc-h2" data-tina-field={tf(finalCopy, 'titleLead')}>{finalCta.titleLead} <span className="mark" data-tina-field={tf(finalCopy, 'titleAccent')}>{finalCta.titleAccent}</span></h2>
            <p className="tc-lead" data-tina-field={tf(finalCopy, 'body')}>{finalCta.body}</p>
            <button className="v4-btn v4-btn-pri" data-tina-field={tf(finalCopy, 'button')} onClick={() => openBook('final')}>{finalCta.button}</button>
          </div>
          <DashboardMock title={finalCta.dashboardTitle} note={finalCta.dashboardNote} metrics={dashMetrics} chartLabel={finalCta.dashboardChartLabel} tina={finalCopy} />
        </div>
      </section>

      {sheetOpen && (
        <div className="ov on" role="dialog" aria-modal="true" aria-labelledby="tc-bk-t" onPointerDown={(e) => { ovDownRef.current = e.target === e.currentTarget }} onClick={(e) => { if (ovDownRef.current && e.target === e.currentTarget) closeBook(); ovDownRef.current = false }}>
          <div className="sheet">
            <div className="grab" />
            <button className="x" onClick={closeBook} aria-label="Cerrar">×</button>

            {step === 1 && (
              <div data-step="1">
                <div className="prog"><i className="on" /><i /><em>1/2</em></div>
                <h3 id="tc-bk-t" ref={sheetTitleRef} tabIndex={-1} data-tina-field={tf(sheetCopy, 'step1Title')}>{sheet.step1Title}</h3>
                <div className="f-hint" data-tina-field={tf(sheetCopy, 'hintFreeBody')}><b data-tina-field={tf(sheetCopy, 'hintFreeBold')}>{sheet.hintFreeBold}</b> {sheet.hintFreeBody}</div>
                <LeadForm
                  idPrefix="tc"
                  form={form}
                  errors={errors}
                  setField={setField}
                  onSubmit={(e) => submitLead(e, 'tc')}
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
                <h3 id="tc-bk-t" tabIndex={-1} ref={sheetTitleRef} data-tina-field={tf(sheetCopy, 'step2Title')}>{sheet.step2Title}</h3>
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
                <div id="tc-sched">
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
                <button className="v4-btn v4-btn-submit v4-btn-full" onClick={confirmBook} disabled={booking}>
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
                <h3 id="tc-bk-t" tabIndex={-1} ref={sheetTitleRef}>{doneTitle}</h3>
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
