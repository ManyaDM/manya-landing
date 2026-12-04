'use client'
import { useEffect, useRef, useState } from 'react'
import { DM_Mono } from 'next/font/google'
import Image from 'next/image'
import { captureClickIds, captureUtms } from '@/lib/utm'
import { eventIds, hashedUserData } from '@/lib/tracking'
import { createTracker } from '@/lib/mdf-analytics'
import { COUNTRIES } from './countries'
import FunnelMapa from './FunnelMapa'
import { J, JOURNEY_LABELS } from './funnel-stages'
import { tf, withDefaults } from '@/components/tina-copy'
import mapaDefaults from '@/content/mapa-de-fugas.json'
import './mapa-de-fugas.css'
import './funnel-v3.css'

const dmMono = DM_Mono({ subsets: ['latin'], weight: ['400', '500'], display: 'swap', variable: '--mdf-dmmono' })

/* Analítica: mismos eventos que el main (prefijo mdf_), con ab_variant: 'A' (lib/mdf-analytics.js).
   No se agregan eventos nuevos sin aprobación; el único aprobado es mdf_ab_conversion (A/B test). */
const trackEvent = createTracker('A')

// /api/agenda/lead answers { error: 'invalid_lead', fields: [...] } with the server's field names
// (lib/agenda/validation.js). Each one → [input id of the form, message shown under it].
const SERVER_FIELD_ERRORS = {
  nombre: ['nombre', 'Revisa tu nombre: usa solo letras'],
  empresa: ['empresa', 'Revisa el nombre de tu empresa'],
  ruc: ['ruc', 'Revisa tu RUC: debe tener 11 dígitos y ser válido'],
  telefono: ['telefono', 'Revisa tu número de teléfono y el código de país'],
  correo: ['correo', 'Escribe un correo válido'],
  pauta: ['inversion', 'Elige un rango de inversión'],
}

/** POST the lead → { ok, data }. ok only on 2xx with { ok: true }; a network error or 15 s without an answer is not ok. */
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

/** SUNAT RUC level 1 (prefix 10/15/17/20 + module 11 check digit); mirrors lib/agenda/validation.js. */
function rucOk(v) {
  const r = String(v).replace(/\D/g, '')
  if (!/^(10|15|17|20)\d{9}$/.test(r)) return false
  const w = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
  const s = w.reduce((a, x, i) => a + x * Number(r[i]), 0)
  let d = 11 - (s % 11)
  if (d === 10) d = 0
  else if (d === 11) d = 1
  return d === Number(r[10])
}


const INVERSION_TO_PAUTA = {
  'no-invierte': 'nada',
  'menos-500': 'bajo',
  '500-1500': '500',
  '1500-5000': '1000',
  '5000-15000': '2000',
  'mas-15000': '5000',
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
    dow,
    date,
    day: String(d.getDate()),
    month,
    weekdayLong: longDay(longDow),
  }
}

function longDay(value) {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : ''
}

function formatDay(ymd) {
  const parts = formatDayParts(ymd)
  return [parts.dow, parts.date].filter(Boolean).join(' ')
}

// Country picker: SVG flags (emoji flags do not render on Windows Chrome), short fixed list.
function CountryPicker({ value, countryCode, onChange }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const btnRef = useRef(null)
  const boxRef = useRef(null)
  const listRef = useRef(null)

  const selected = COUNTRIES.find((c) => c.code === countryCode) || COUNTRIES.find((c) => c.dial === value) || COUNTRIES[0]

  useEffect(() => {
    if (!open) return undefined
    setActive(Math.max(0, COUNTRIES.findIndex((c) => c.code === selected.code)))
    listRef.current?.focus()
    const onDown = (e) => { if (!boxRef.current?.contains(e.target)) setOpen(false) }
    document.addEventListener("mousedown", onDown)
    return () => document.removeEventListener("mousedown", onDown)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => { setOpen(false); btnRef.current?.focus() }
  const choose = (country) => { onChange(country); close() }

  function onButtonKey(e) {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); setOpen(true) }
  }
  function onListKey(e) {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(COUNTRIES.length - 1, i + 1)) }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(0, i - 1)) }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(COUNTRIES[active]) }
    else if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); close() }
  }

  const SelectedFlag = selected.Flag
  return (
    <div className="cc" ref={boxRef}>
      <button
        ref={btnRef}
        type="button"
        className="cc-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Código de país: ${selected.name} ${selected.dial}`}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onButtonKey}
      >
        <SelectedFlag className="cc-flag" />
        <span className="cc-dial-code">{selected.dial}</span>
        <span className="cc-caret" aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="cc-pop">
          <ul
            className="cc-list"
            id="cc-listbox"
            role="listbox"
            aria-label="Países"
            tabIndex={-1}
            ref={listRef}
            aria-activedescendant={`cc-opt-${COUNTRIES[active].code}`}
            onKeyDown={onListKey}
          >
            {COUNTRIES.map((c, i) => (
              <li key={c.code} id={`cc-opt-${c.code}`} role="option" aria-selected={c.code === selected.code} className={i === active ? "is-active" : undefined} onMouseEnter={() => setActive(i)} onClick={() => choose(c)}>
                <c.Flag className="cc-flag" />
                <span className="cc-name">{c.name}</span>
                <span className="cc-dial">{c.dial}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

// Horizontal day picker: scrolls, with ‹ › arrows that only show when there is more to see on that side.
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

export default function MapaDeFugas({ copy }) {
  const heroCopy = copy?.hero
  const hero = withDefaults(heroCopy, mapaDefaults.hero)
  const funnelCopy = copy?.funnel
  const funnel = withDefaults(funnelCopy, mapaDefaults.funnel)
  const casesCopy = copy?.cases
  const casesSection = withDefaults(casesCopy, mapaDefaults.cases)
  const caseItems = casesSection.items.map((item, i) => withDefaults(item, mapaDefaults.cases.items[i] || {}))
  const sheetCopy = copy?.sheet
  const sheet = withDefaults(sheetCopy, mapaDefaults.sheet)
  const [journey, setJourney] = useState('chat')
  const [marked, setMarked] = useState({ reunion: {}, chat: {}, tienda: {} })
  const [sheetOpen, setSheetOpen] = useState(false)
  const [step, setStep] = useState(1)
  const [modality, setModality] = useState('presencial')
  const [form, setForm] = useState({ nombre: '', empresa: '', ruc: '', cc: '+51', ccCountry: 'PE', telefono: '', correo: '', inversion: '', consent: false, sitio: '' })
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [lead, setLead] = useState(null)
  const [level, setLevel] = useState('')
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
  const sheetRef = useRef(null)
  // Close on backdrop only when the press STARTED on the backdrop: selecting text inside the sheet and
  // releasing outside must not close it.
  const ovDownRef = useRef(false)

  const stages = J[journey]
  const leaks = stages.filter((s) => marked[journey]?.[s.k])

  useEffect(() => {
    captureUtms()
    const q = new URLSearchParams(window.location.search).get('recorrido')
    if (['reunion', 'chat', 'tienda'].includes(q)) setJourney(q)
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
      .then((res) => res.json().catch(() => ({})).then((data) => ({ ok: res.ok, status: res.status, data })))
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

  function markStage(key, on) {
    setMarked((prev) => {
      const next = { ...prev, [journey]: { ...prev[journey] } }
      if (on) next[journey][key] = true
      else delete next[journey][key]
      return next
    })
  }

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => { if (!prev[key]) return prev; const n = { ...prev }; delete n[key]; return n })
  }

  function validateStep1() {
    const e = {}
    if (!form.nombre.trim()) e.nombre = 'Escribe tu nombre'
    if (!form.empresa.trim()) e.empresa = 'Escribe el nombre de tu empresa'
    if (!rucOk(form.ruc)) e.ruc = 'Revisa tu RUC: debe tener 11 dígitos y ser válido'
    if (form.telefono.replace(/\D/g, '').length < 6) e.telefono = 'Escribe tu número de teléfono'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.correo.trim())) e.correo = 'Escribe un correo válido'
    if (!form.inversion) e.inversion = 'Elige un rango de inversión'
    if (!form.consent) e.consent = 'Necesitamos tu autorización para contactarte'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function submitLead(e) {
    e.preventDefault()
    if (submitting) return
    if (!validateStep1()) return
    setSubmitting(true)
    const pauta = INVERSION_TO_PAUTA[form.inversion] || ''
    const payload = {
      nombre: form.nombre.trim(),
      empresa: form.empresa.trim(),
      ruc: form.ruc.replace(/\D/g, ''),
      correo: form.correo.trim().toLowerCase(),
      telefono: `${form.cc} ${form.telefono}`.trim(),
      pauta,
      lead_id: leadId,
      fugas: leaks.map((s) => s.t),
      recorrido: JOURNEY_LABELS[journey],
      variant: 'A', // A/B test of /mapa-de-fugas (variant B lives in ./b)
    }
    const u = captureUtms()
    const c = captureClickIds()
    setFormError('')
    // Waits for the server, like variant B: the lead is only counted (dataLayer) and the visitor only moves
    // on once /api/agenda/lead accepted it. Its rules (lib/agenda/validation.js) are stricter than
    // validateStep1, and /api/agenda/book would reject the same lead later anyway.
    const res = await postLead({ lead: payload, utms: u, click_ids: c, page_url: location.href, honeypot: form.sitio })
    setSubmitting(false)
    if (!res.ok) {
      const fields = res.data.error === 'invalid_lead' && Array.isArray(res.data.fields) ? res.data.fields : []
      const known = fields.filter((f) => Object.prototype.hasOwnProperty.call(SERVER_FIELD_ERRORS, f))
      if (known.length) {
        setErrors(Object.fromEntries(known.map((f) => [SERVER_FIELD_ERRORS[f][0], SERVER_FIELD_ERRORS[f][1]])))
        document.getElementById(SERVER_FIELD_ERRORS[known[0]][0])?.focus()
        return
      }
      setFormError(res.data.error === 'rate_limited'
        ? 'Hiciste varios intentos seguidos. Espera unos minutos o escríbenos por WhatsApp.'
        : 'No pudimos enviar tus datos. Revisa tu conexión e inténtalo de nuevo.')
      return
    }
    const lvl = ['nada', 'bajo'].includes(pauta) ? 'no_apto' : 'precalificado'
    setLead(payload); setUtms(u); setClickIds(c); setLevel(lvl)
    const leadEventId = eventIds(leadId).lead
    trackEvent('ab_conversion', { conversion: 'lead', level: lvl, event_id: leadEventId })
    hashedUserData(payload)
      .then((ud) => { setUserData(ud); trackEvent('form_qualified', { level: lvl, event_id: leadEventId, user_data: ud }) })
      .catch(() => trackEvent('form_qualified', { level: lvl, event_id: leadEventId }))
    if (lvl === 'no_apto') { trackEvent('form_step', { step: 0 }); setStep('x') }
    else { trackEvent('form_step', { step: 2 }); setStep(2); if (!slotsLoadedRef.current) loadSlots() }
  }

  async function confirmBook() {
    if (!selectedSlot) { setSlotError(true); return }
    if (booking) return
    setBooking(true); setBookError('')
    let res = null, data = {}
    try {
      res = await fetch('/api/agenda/book', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ start: selectedSlot.start, lead, utms, click_ids: clickIds, page_url: location.href, honeypot: form.sitio, modality }),
      })
      data = await res.json().catch(() => ({}))
    } catch { res = null }
    setBooking(false)
    if (res && res.ok && data.ok) {
      trackEvent('booking_success', {
        date: selectedDate, time: selectedSlot.time || '', level,
        event_id: eventIds(leadId).booking, ...(userData ? { user_data: userData } : {}),
      })
      trackEvent('ab_conversion', { conversion: 'booking', level, event_id: eventIds(leadId).booking })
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

  function onCaseScroll() {
    const rail = caseRailRef.current
    if (!rail) return
    const center = rail.scrollLeft + rail.clientWidth / 2
    let best = 0, dist = Infinity
    ;[...rail.children].forEach((el, i) => {
      const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - center)
      if (d < dist) { dist = d; best = i }
    })
    setCaseDot(best)
  }

  // The site header CTA links to #agendar; on this page it opens the v4 sheet (main's cta_click with data-cta).
  const openBookRef = useRef(null)
  openBookRef.current = openBook
  useEffect(() => {
    const onClick = (e) => {
      const a = e.target.closest && e.target.closest('a[href="#agendar"]')
      if (!a) return
      e.preventDefault()
      openBookRef.current?.(a.dataset.cta || 'header')
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])

  const selectedDay = days.find((d) => d.date === selectedDate)
  // All days with availability (every active person, merged); the day rail scrolls with arrows.
  const shownDays = days
  const firstName = (lead?.nombre || form.nombre || '').trim().split(/\s+/)[0] || ''
  const firstNameCap = firstName ? firstName.charAt(0).toUpperCase() + firstName.slice(1) : ''
  const doneTitle = firstNameCap ? `¡Listo, ${firstNameCap}! Te esperamos.` : '¡Listo! Te esperamos.'
  const doneDay = formatDayParts(confirmation?.date)

  return (
    <div className={`mdf-v4 ${dmMono.variable}`}>
      <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
        <filter id="to-navy" colorInterpolationFilters="sRGB">
          <feFlood floodColor="#182345" />
          <feComposite in2="SourceAlpha" operator="in" />
        </filter>
      </svg>
      <div id="inicio">
        <section className="hero">
          <div className="v4-wrap">
            <div className="hero-copy">
              <h1>
                <span className="ln" data-tina-field={tf(heroCopy, 'titleLine1')}>{hero.titleLine1}</span>
                <span className="line2"><span className="hot" data-tina-field={tf(heroCopy, 'titleLine2Before')}>{hero.titleLine2Before}</span> <mark className="hl" data-tina-field={tf(heroCopy, 'titleLine2Highlight')}>{hero.titleLine2Highlight}</mark></span>
              </h1>
              <p className="sub" data-tina-field={tf(heroCopy, 'subtitle')}>{hero.subtitle}</p>
              <div className="hero-ctas">
                <button className="v4-btn v4-btn-pri" data-cta="hero" data-open-book data-tina-field={tf(heroCopy, 'cta')} onClick={() => openBook('hero')}>{hero.cta}</button>
              </div>
            </div>

            <FunnelMapa
              journey={journey}
              marked={marked}
              copy={copy}
              onJourneyChange={setJourney}
              onMark={markStage}
              onStageView={(stage) => trackEvent('stage_tab_view', { stage })}
              onBook={(location) => openBook(location)}
            />
          </div>
        </section>

        <section className="sec">
          <div className="v4-wrap">
            <div className="sec-head">
              <span className="kick" data-tina-field={tf(casesCopy, 'kicker')}>{casesSection.kicker}</span>
              <h2 data-tina-field={tf(casesCopy, 'titleLead')}>{casesSection.titleLead} <span className="mark" data-tina-field={tf(casesCopy, 'titleAccent')}>{casesSection.titleAccent}</span></h2>
            </div>
            <div className="rail" ref={caseRailRef} onScroll={onCaseScroll}>
              {caseItems.map((c, i) => {
                const caseCopy = casesCopy?.items?.[i]
                return (
                  <article className="cs" key={i}>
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
          </div>
        </section>
      </div>

      <div className="bar">
        <button className="v4-btn v4-btn-pri v4-btn-full" data-cta="sticky" data-open-book onClick={() => openBook('sticky')}>
          {leaks.length ? funnel.bookLeaks : funnel.bookDefault}
        </button>
      </div>

      {sheetOpen && (
        <div className="ov on" role="dialog" aria-modal="true" aria-labelledby="bk-t" onPointerDown={(e) => { ovDownRef.current = e.target === e.currentTarget }} onClick={(e) => { if (ovDownRef.current && e.target === e.currentTarget) closeBook(); ovDownRef.current = false }}>
          <div className="sheet" ref={sheetRef}>
            <div className="grab" />
            <button className="x" onClick={closeBook} aria-label="Cerrar">×</button>

            {step === 1 && (
              <div data-step="1">
                <div className="prog"><i className="on" /><i /><em>1/2</em></div>
                <h3 id="bk-t" ref={sheetTitleRef} tabIndex={-1} data-tina-field={tf(sheetCopy, 'step1Title')}>{sheet.step1Title}</h3>
                <div className="f-hint" data-tina-field={leaks.length ? undefined : tf(sheetCopy, 'hintFreeBody')}><b data-tina-field={tf(sheetCopy, leaks.length ? 'hintMapPrefix' : 'hintFreeBold')}>{leaks.length ? sheet.hintMapPrefix : sheet.hintFreeBold}</b> {leaks.length ? leaks.map((s) => s.t).join(' · ') : sheet.hintFreeBody}</div>
                <form id="leadForm" noValidate onSubmit={submitLead}>
                  <div className={`fld${errors.nombre ? ' bad' : ''}`} data-field="nombre">
                    <label htmlFor="nombre" data-tina-field={tf(sheetCopy, 'nameLabel')}>{sheet.nameLabel}</label>
                    <input id="nombre" name="nombre" autoComplete="name" placeholder={sheet.namePlaceholder} value={form.nombre} onChange={(e) => setField('nombre', e.target.value)} />
                    {errors.nombre && <p className="msg">{errors.nombre}</p>}
                  </div>
                  <div className="two">
                    <div className={`fld${errors.empresa ? ' bad' : ''}`} data-field="empresa">
                      <label htmlFor="empresa" data-tina-field={tf(sheetCopy, 'companyLabel')}>{sheet.companyLabel}</label>
                      <input id="empresa" name="empresa" autoComplete="organization" placeholder={sheet.companyPlaceholder} value={form.empresa} onChange={(e) => setField('empresa', e.target.value)} />
                      {errors.empresa && <p className="msg">{errors.empresa}</p>}
                    </div>
                    <div className={`fld${errors.ruc ? ' bad' : ''}`} data-field="ruc">
                      <label htmlFor="ruc" data-tina-field={tf(sheetCopy, 'rucLabel')}>{sheet.rucLabel}</label>
                      <input id="ruc" name="ruc" inputMode="numeric" maxLength={11} placeholder={sheet.rucPlaceholder} value={form.ruc} onChange={(e) => setField('ruc', e.target.value)} onBlur={() => { const v = form.ruc.replace(/\D/g, ''); if (v && !rucOk(v)) setErrors((prev) => ({ ...prev, ruc: 'Revisa tu RUC: debe tener 11 dígitos y ser válido' })) }} />
                      {errors.ruc && <p className="msg">{errors.ruc}</p>}
                    </div>
                  </div>
                  <div className={`fld${errors.telefono ? ' bad' : ''}`} data-field="telefono">
                    <label htmlFor="telefono" data-tina-field={tf(sheetCopy, 'phoneLabel')}>{sheet.phoneLabel}</label>
                    <div className="tel">
                      <CountryPicker value={form.cc} countryCode={form.ccCountry} onChange={(c) => { setField('cc', c.dial); setField('ccCountry', c.code) }} />
                      <input id="telefono" name="telefono" type="tel" inputMode="tel" autoComplete="tel-national" placeholder={sheet.phonePlaceholder} value={form.telefono} onChange={(e) => setField('telefono', e.target.value)} />
                    </div>
                    {errors.telefono && <p className="msg">{errors.telefono}</p>}
                  </div>
                  <div className={`fld${errors.correo ? ' bad' : ''}`} data-field="correo">
                    <label htmlFor="correo" data-tina-field={tf(sheetCopy, 'emailLabel')}>{sheet.emailLabel}</label>
                    <input id="correo" name="correo" type="email" autoComplete="email" placeholder={sheet.emailPlaceholder} value={form.correo} onChange={(e) => setField('correo', e.target.value)} />
                    {errors.correo && <p className="msg">{errors.correo}</p>}
                  </div>
                  <div className={`fld${errors.inversion ? ' bad' : ''}`} data-field="inversion">
                    <label htmlFor="inversion" data-tina-field={tf(sheetCopy, 'investmentLabel')}>{sheet.investmentLabel}</label>
                    <select id="inversion" name="inversion" className={form.inversion ? undefined : 'is-placeholder'} value={form.inversion} onChange={(e) => setField('inversion', e.target.value)}>
                      <option value="" disabled>Elige un rango</option>
                      <option value="no-invierte">Todavía no invierto</option>
                      <option value="menos-500">Menos de USD 500</option>
                      <option value="500-1500">USD 500 – 1,500</option>
                      <option value="1500-5000">USD 1,500 – 5,000</option>
                      <option value="5000-15000">USD 5,000 – 15,000</option>
                      <option value="mas-15000">Más de USD 15,000</option>
                    </select>
                    {errors.inversion && <p className="msg">{errors.inversion}</p>}
                  </div>
                  <input id="sitio" name="sitio" value={form.sitio} onChange={(e) => setField('sitio', e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hp" />
                  <label className={`cons${errors.consent ? ' bad' : ''}`}>
                    <input type="checkbox" id="consent" checked={form.consent} onChange={(e) => setField('consent', e.target.checked)} />
                    <span data-tina-field={tf(sheetCopy, 'consentBefore')}>{sheet.consentBefore} <a href="https://manya.pe/terminos-y-condiciones/" target="_blank" rel="noopener" data-tina-field={tf(sheetCopy, 'consentLink')}>{sheet.consentLink}</a></span>
                    {errors.consent && <span className="msg">{errors.consent}</span>}
                  </label>
                  {formError && <p className="err on" role="alert">{formError}</p>}
                  <button id="submitBtn" className="v4-btn v4-btn-rose v4-btn-full v4-btn-step1" type="submit" disabled={submitting} aria-busy={submitting}>
                    <span data-tina-field={tf(sheetCopy, submitting ? 'submitting' : 'submitStep1')}>{submitting ? sheet.submitting : sheet.submitStep1}</span>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                </form>
              </div>
            )}

            {step === 'x' && (
              <div data-step="x">
                <h3 tabIndex={-1} data-tina-field={tf(sheetCopy, 'noFitTitle')}>{sheet.noFitTitle}</h3>
                <p className="sh-sub" data-tina-field={tf(sheetCopy, 'noFitBody')}>{sheet.noFitBody}</p>
                <div className="sheet-act"><a className="v4-btn v4-btn-gh" href="https://manya.pe" target="_blank" rel="noopener" data-tina-field={tf(sheetCopy, 'noFitButton')}>{sheet.noFitButton}</a></div>
                <button className="linkbtn" data-tina-field={tf(sheetCopy, 'noFitBack')} onClick={() => setStep(1)}>{sheet.noFitBack}</button>
              </div>
            )}

            {step === 2 && (
              <div data-step="2">
                <div className="prog"><i className="on" /><i className="on" /><em>2/2</em></div>
                <h3 tabIndex={-1} ref={sheetTitleRef} data-tina-field={tf(sheetCopy, 'step2Title')}>{sheet.step2Title}</h3>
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
                <div id="sched">
                  {slotsState === 'loading' && <p className="sh-sub" data-tina-field={tf(sheetCopy, 'slotsLoading')}>{sheet.slotsLoading}</p>}
                  {slotsState === 'error' && <p className="sh-sub" data-tina-field={tf(sheetCopy, 'slotsErrorText')}>{sheet.slotsErrorText} <button className="linkbtn blue" data-tina-field={tf(sheetCopy, 'slotsRetry')} onClick={loadSlots}>{sheet.slotsRetry}</button></p>}
                  {slotsState === 'empty' && <p className="sh-sub" data-tina-field={tf(sheetCopy, 'slotsEmpty')}>{sheet.slotsEmpty}</p>}
                  {slotsState === 'ready' && (
                    <>
                      <span className="slbl" data-tina-field={tf(sheetCopy, 'pickDay')}>{sheet.pickDay}</span>
                      <DayRail>
                        {shownDays.map((d) => (
                          <button key={d.date} className="pill" data-day={d.date} aria-pressed={selectedDate === d.date} onClick={() => {
                            // Re-clicking the already selected day must be a no-op: a re-render here can
                            // swallow the next tap on the time, leaving the form in the "elige día y hora" state.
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
                <button className="v4-btn v4-btn-pri v4-btn-full" onClick={confirmBook} disabled={booking}>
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
                <h3 id="done-t" tabIndex={-1} ref={sheetTitleRef}>{doneTitle}</h3>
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
