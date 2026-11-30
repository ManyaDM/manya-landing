'use client'
import { Fragment, useEffect, useRef, useState } from 'react'
import { DM_Mono } from 'next/font/google'
import Image from 'next/image'
import { captureClickIds, captureUtms } from '@/lib/utm'
import { eventIds, hashedUserData } from '@/lib/tracking'
import { COUNTRIES } from './countries'
import './mapa-de-fugas.css'

const dmMono = DM_Mono({ subsets: ['latin'], weight: ['400', '500'], display: 'swap', variable: '--mdf-dmmono' })

/* Analítica: mismos eventos que el main (prefijo mdf_). No se agregan eventos nuevos. */
const trackEvent = (event, data = {}) => {
  window.dataLayer = window.dataLayer || []
  window.dataLayer.push(Object.assign({ event: 'mdf_' + event }, data))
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

const JOURNEY_LABELS = { reunion: 'En reunión', chat: 'Por chat', tienda: 'Tienda online' }

const J = {
  reunion: [
    { k: 'medios', t: '¿Te ven?', q: '¿Te ven las personas que podrían comprarte?',
      lose: ['Alguien necesita lo que ofreces', 'Tu campaña llega a otro público', 'Cuando compara opciones, tu marca ni aparece'],
      win: ['Alguien necesita lo que ofreces', 'Te encuentra donde suele buscar', 'Te incluye entre sus opciones'],
      r: 'Revisamos dónde inviertes, a quién llegas y si tus campañas buscan visitas, consultas o compras.', c: 'Veamos a quién llegas' },
    { k: 'contenido', t: '¿Les interesa?', q: '¿Tu contenido le da una razón para elegirte?',
      lose: ['Se cruza con tu contenido', 'Le suena a lo mismo de siempre', 'Sigue de largo sin recordarte'],
      win: ['Se cruza con tu contenido', 'Reconoce su problema en lo que muestras', '«Eso es justo lo que necesito»'],
      r: 'Miramos qué dices, cómo lo cuentas y qué recuerda de ti alguien que recién te conoce.', c: 'Démosle fuerza a tu contenido' },
    { k: 'contacto', t: '¿Te contactan?', q: '¿Le resulta fácil pasar del interés al contacto?',
      lose: ['Le interesa lo que ofreces', 'Le pides sus datos antes de aclarar su duda', 'Se va sin dejar sus datos'],
      win: ['Le interesa lo que ofreces', 'Entiende qué ganará al conversar contigo', 'Te deja sus datos o agenda una cita'],
      r: 'Recorremos el camino que sigue para contactarte y vemos dónde duda o abandona.', c: 'Veamos qué frena el contacto' },
    { k: 'cita', t: '¿Llegan a la cita?', q: '¿Llega a la cita con las mismas ganas que tenía al escribirte?',
      lose: ['Te pide una cita para resolver una duda', 'Pasa el día esperando tu respuesta', '«Ya elegí otro proveedor»'],
      win: ['Te pide una cita para resolver una duda', 'Le respondes a tiempo y acuerdan qué van a revisar', 'Llega con sus preguntas listas'],
      r: 'Revisamos cuánto tarda la respuesta y qué recibe antes de la cita, incluso si la agendó por su cuenta.', c: 'Revisemos el camino a la cita' },
    { k: 'reunion', t: '¿La reunión avanza?', q: '¿Sale de la reunión sabiendo qué decidir?',
      lose: ['Cuenta lo que necesita', 'Solo escucha una lista de paquetes', '«Déjame pensarlo»'],
      win: ['Cuenta lo que necesita', 'Ve cómo resolverías su problema', '«¿Cuándo podemos empezar?»'],
      r: 'Revisamos qué pregunta tu equipo, quién decide y con qué acuerdo termina la reunión.', c: 'Veamos qué frena el cierre' },
    { k: 'seguimiento', t: '¿Vuelven a hablar?', q: '¿El seguimiento resuelve la duda que quedó pendiente?',
      lose: ['Aún compara tu propuesta con otra', 'Solo recibe «¿alguna novedad?»', 'Firma con el otro proveedor'],
      win: ['Aún compara tu propuesta con otra', 'Le aclaras lo que le preocupaba', 'Te pide el contrato'],
      r: 'Vemos cuándo retomas la conversación y si lo que envías le ayuda a decidir.', c: 'Afinemos tu seguimiento' },
  ],
  chat: [
    { k: 'medios', t: '¿Te ven?', q: '¿Te ven las personas que podrían comprarte?',
      lose: ['Alguien necesita lo que ofreces', 'Tu campaña llega a otro público', 'Cuando compara opciones, tu marca ni aparece'],
      win: ['Alguien necesita lo que ofreces', 'Te encuentra donde suele buscar', 'Te incluye entre sus opciones'],
      r: 'Revisamos dónde inviertes, a quién llegas y si tus campañas buscan visitas, consultas o compras.', c: 'Veamos a quién llegas' },
    { k: 'contenido', t: '¿Les interesa?', q: '¿Tu contenido le da una razón para elegirte?',
      lose: ['Se cruza con tu contenido', 'Le suena a lo mismo de siempre', 'Sigue de largo sin recordarte'],
      win: ['Se cruza con tu contenido', 'Reconoce su problema en lo que muestras', '«Eso es justo lo que necesito»'],
      r: 'Miramos qué dices, cómo lo cuentas y qué recuerda de ti alguien que recién te conoce.', c: 'Démosle fuerza a tu contenido' },
    { k: 'escriben', t: '¿Te escriben?', q: '¿Le resulta fácil hacerte la primera pregunta?',
      lose: ['Ve algo que le interesa', 'Le cuesta encontrar dónde preguntar', 'Sigue buscando por su cuenta'],
      win: ['Ve algo que le interesa', 'Puede escribirte desde lo que está viendo', 'Te pregunta por esa opción'],
      r: 'Revisamos desde dónde puede escribirte y cuántos pasos hay antes de su primera pregunta.', c: 'Facilitemos la primera consulta' },
    { k: 'responden', t: '¿Le respondes?', q: '¿Recibe una respuesta útil mientras sigue interesada?',
      lose: ['Te pregunta si llegas a su zona', 'Recibe un saludo y su duda sigue abierta', 'Escribe a otra tienda'],
      win: ['Te pregunta si llegas a su zona', 'Le confirmas cuándo llegaría su pedido', '«Perfecto, ¿cómo lo pido?»'],
      r: 'Medimos cuánto espera y si puede seguir la conversación sin repetir lo que ya explicó.', c: 'Revisemos tu primera respuesta' },
    { k: 'pedido', t: '¿Hacen el pedido?', q: '¿Tiene lo que necesita para cerrar el pedido?',
      lose: ['Ya te dijo «lo quiero»', 'Tiene que volver a preguntar cuánto paga', 'El pedido queda en el aire'],
      win: ['Ya te dijo «lo quiero»', 'Ve el total y cómo confirmar', 'Hace el pedido'],
      r: 'Leemos la conversación desde que decide comprar hasta que puede confirmar su pedido.', c: 'Veamos qué frena tus pedidos' },
    { k: 'retoman', t: '¿Retoman el chat?', q: '¿Qué le daría un motivo para volver al chat?',
      lose: ['La conversación quedó en una duda', 'Recibe una oferta que no viene al caso', 'Deja el mensaje en visto'],
      win: ['La conversación quedó en una duda', 'Retomas justo lo que preguntó', 'Vuelve a hablarte del pedido'],
      r: 'Revisamos qué conversación vale la pena retomar, cuándo y con qué respuesta.', c: 'Veamos cómo retomar tus chats' },
  ],
  tienda: [
    { k: 'medios', t: '¿Te ven?', q: '¿Te ven las personas que podrían comprarte?',
      lose: ['Alguien necesita lo que ofreces', 'Tu campaña llega a otro público', 'Cuando compara opciones, tu marca ni aparece'],
      win: ['Alguien necesita lo que ofreces', 'Te encuentra donde suele buscar', 'Te incluye entre sus opciones'],
      r: 'Revisamos dónde inviertes, a quién llegas y si tus campañas buscan visitas, consultas o compras.', c: 'Veamos a quién llegas' },
    { k: 'contenido', t: '¿Les interesa?', q: '¿Tu contenido le da una razón para elegirte?',
      lose: ['Se cruza con tu contenido', 'Le suena a lo mismo de siempre', 'Sigue de largo sin recordarte'],
      win: ['Se cruza con tu contenido', 'Reconoce su problema en lo que muestras', '«Eso es justo lo que necesito»'],
      r: 'Miramos qué dices, cómo lo cuentas y qué recuerda de ti alguien que recién te conoce.', c: 'Démosle fuerza a tu contenido' },
    { k: 'producto', t: '¿Eligen un producto?', q: '¿Encuentra lo que necesita para elegir?',
      lose: ['Dos productos le parecen parecidos', 'No queda clara la diferencia', 'Busca orientación en otra tienda'],
      win: ['Dos productos le parecen parecidos', 'Entiende cuál le sirve y por qué', 'Lo añade al carrito'],
      r: 'Revisamos qué información encuentra al comparar y qué preguntas siguen sin respuesta.', c: 'Veamos qué le falta para elegir' },
    { k: 'checkout', t: '¿Siguen al pago?', q: '¿El carrito le da confianza para continuar?',
      lose: ['Ya eligió lo que quiere comprar', 'No sabe cuánto pagará en total', 'Deja el carrito'],
      win: ['Ya eligió lo que quiere comprar', 'Ve el total y cuándo llega el pedido', 'Continúa al pago'],
      r: 'Revisamos qué descubre recién en el carrito y qué le falta saber antes de pagar.', c: 'Veamos por qué dejan el carrito' },
    { k: 'pago', t: '¿Logran pagar?', q: '¿Puede terminar la compra con confianza?',
      lose: ['Está a punto de pagar', 'No sabe si el cobro pasó', 'No se arriesga a pagar dos veces'],
      win: ['Está a punto de pagar', 'Entiende qué pasó y cómo continuar', 'Completa la compra'],
      r: 'Revisamos qué ocurre al momento de pagar y qué ve cuando algo falla.', c: 'Veamos dónde se traba el pago' },
    { k: 'recompra', t: '¿Regresan?', q: '¿Tiene una buena razón para volver?',
      lose: ['Ya conoce tu tienda', 'Recibe ofertas que no le interesan', 'Piensa en otra tienda la próxima vez'],
      win: ['Ya conoce tu tienda', 'Recibe ayuda relacionada con lo que buscaba', 'Vuelve cuando necesita comprar'],
      r: 'Vemos qué recibe si deja un carrito y cómo lo atiendes después de su primera compra.', c: 'Veamos qué le haría volver' },
  ],
}

const CASES = [
  { tag: 'Fuga en ¿Te ven?', num: '5.4×', lbl: 'más oportunidades de venta', txt: 'Storange tocó techo con Google Ads. Movimos la demanda a Meta + WhatsApp: +62% de clientes nuevos desde el segundo mes.', per: '8 meses · 2025–2026', logo: { src: '/mapa-de-fugas/logo-storange.png', width: 1000, height: 148, alt: 'Storange' } },
  { tag: 'Fuga en ¿Te contactan?', num: '−61.8%', lbl: 'de costo por lead', txt: 'ROVCAL venía de una agencia sin métricas. Ordenamos landings, formularios y trazabilidad: 13 propiedades vendidas.', per: '15 meses · 2025–2026', logo: { src: '/mapa-de-fugas/logo-rovcal.webp', width: 337, height: 116, alt: 'ROVCAL', navy: true } },
  { tag: 'Fuga en ¿Llegan a la cita?', num: '−51.5%', lbl: 'de costo por asistente', txt: 'Colegio Bertolt Brecht no sabía qué pasaba con cada lead en sus 3 sedes. Con CRM y confirmación automática, +80% de asistentes.', per: '3 meses · 2025', logo: { src: '/mapa-de-fugas/logo-bertolt-brecht.png', width: 140, height: 46, alt: 'Colegio Bertolt Brecht', large: true } },
  { tag: 'Fuga en ¿La reunión avanza?', num: '+139%', lbl: 'en ventas generadas', txt: 'SAM Taller venía de dos agencias. No era generar leads: era cerrarlos. El ROAS pasó de 4.98× a 9.48×.', per: 'Q1 · 2026', logo: { src: '/mapa-de-fugas/logo-sam.svg', width: 500, height: 500, alt: 'SAM Taller' } },
]

const INVERSION_TO_PAUTA = {
  'no-invierte': 'nada',
  'menos-500': 'bajo',
  '500-1500': '500',
  '1500-5000': '1000',
  '5000-15000': '2000',
  'mas-15000': '5000',
}

const OFFICE_ADDRESS = 'Manya · Av. Almirante Miguel Grau 629, Of. 406, Barranco, Lima'
const MAPS_URL = 'https://www.google.com/maps/search/?api=1&query=Manya%20Av.%20Almte.%20Miguel%20Grau%20629%2C%20Barranco%2015063&query_place_id=ChIJkX1mMB7IBZERVCPHlimm4zo'

const IC_P = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="8" r="3.6"/><path d="M4.8 20a7.2 7.2 0 0 1 14.4 0"/></svg>'
const IC_MID = {
  reunion: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a7.5 7.5 0 0 1-10.9 6.7L4 20l1.3-4.2A7.5 7.5 0 1 1 20 12z"/></svg>',
  tienda: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h2.2l2.3 10.4a1.6 1.6 0 0 0 1.6 1.3h7.6a1.6 1.6 0 0 0 1.6-1.2L20 7.5H6"/><circle cx="10" cy="19.4" r="1.2"/><circle cx="17" cy="19.4" r="1.2"/></svg>',
}

function formatDay(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ''))
  if (!m) return ymd || ''
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0)
  return new Intl.DateTimeFormat('es-PE', { weekday: 'short', day: 'numeric', month: 'short' }).format(d).replace(/\.$/, '')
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

export default function MapaDeFugas() {
  const [journey, setJourney] = useState('chat')
  const [openStage, setOpenStage] = useState(null)
  const [view, setView] = useState('lose')
  const [marked, setMarked] = useState({ reunion: {}, chat: {}, tienda: {} })
  const [sheetOpen, setSheetOpen] = useState(false)
  const [step, setStep] = useState(1)
  const [modality, setModality] = useState('presencial')
  const [form, setForm] = useState({ nombre: '', empresa: '', ruc: '', cc: '+51', ccCountry: 'PE', telefono: '', correo: '', inversion: '', consent: false, sitio: '' })
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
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
    setBookError('')
    setSlotError(false)
    if (!slotsLoadedRef.current) loadSlots()
  }

  function closeBook() { setSheetOpen(false) }

  function toggleStage(i) {
    if (openStage === i) { setOpenStage(null); return }
    setOpenStage(i)
    setView('lose')
    trackEvent('stage_tab_view', { stage: stages[i].k })
  }

  function markStage(key, label, on) {
    setMarked((prev) => {
      const next = { ...prev, [journey]: { ...prev[journey] } }
      if (on) next[journey][key] = label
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
    if (form.telefono.replace(/\D/g, '').length < 6) e.telefono = 'Escribe tu número de WhatsApp'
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
    }
    const u = captureUtms()
    const c = captureClickIds()
    const lvl = ['nada', 'bajo'].includes(pauta) ? 'no_apto' : 'precalificado'
    setLead(payload); setUtms(u); setClickIds(c); setLevel(lvl)
    const leadEventId = eventIds(leadId).lead
    hashedUserData(payload)
      .then((ud) => { setUserData(ud); trackEvent('form_qualified', { level: lvl, event_id: leadEventId, user_data: ud }) })
      .catch(() => trackEvent('form_qualified', { level: lvl, event_id: leadEventId }))
    fetch('/api/agenda/lead', {
      method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lead: payload, utms: u, click_ids: c, page_url: location.href, honeypot: form.sitio }),
    }).catch(() => { /* el registro no bloquea la agenda */ })
    if (lvl === 'no_apto') { trackEvent('form_step', { step: 0 }); setStep('x') }
    else { trackEvent('form_step', { step: 2 }); setStep(2); if (!slotsLoadedRef.current) loadSlots() }
    setSubmitting(false)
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
              <span className="chip hide-sm">Prediagnóstico gratis · 30 min</span>
              <h1>
                <span className="ln">Inviertes en marketing.</span>
                <span className="line2"><span className="hot">Esperabas más</span> <mark className="hl">ventas.</mark></span>
              </h1>
              <p className="sub">En 30 minutos revisamos cómo te encuentran tus clientes, dónde se frenan y qué conviene comprobar primero.</p>
              <div className="hero-ctas">
                <button className="v4-btn v4-btn-pri" data-cta="hero" data-open-book onClick={() => openBook('hero')}>Agendar prediagnóstico gratis</button>
                <a
                  className="text-link hide-sm"
                  href="#embudo"
                  onClick={(e) => {
                    // Scroll to the funnel and blink its border so the eye lands on it.
                    const el = document.getElementById('embudo')
                    if (!el) return
                    e.preventDefault()
                    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
                    el.classList.remove('flash')
                    void el.offsetWidth // restart the animation on repeated clicks
                    el.classList.add('flash')
                  }}
                >Ver el embudo →</a>
              </div>
              <ul className="trust hide-sm" aria-label="Credenciales de Manya">
                <li><b>+16</b><span>años</span></li>
                <li className="hide-sm"><b>Kommo</b><span>partner certificado</span></li>
              </ul>
            </div>

            <div className="fn-wrap" id="embudo" onAnimationEnd={(e) => { if (e.animationName === 'mdf-flash') e.currentTarget.classList.remove('flash') }}>
              <div className="fn-top">
                <span className="fn-lbl">¿Cómo te compran?</span>
                <span className={`count${leaks.length ? ' on' : ''}`}>{leaks.length ? `${leaks.length} ${leaks.length === 1 ? 'fuga' : 'fugas'}` : ''}</span>
              </div>
              <div className="tabs" role="group" aria-label="Tipo de recorrido">
                {Object.keys(JOURNEY_LABELS).map((j) => (
                  <button key={j} className="tab" data-j={j} aria-pressed={journey === j} onClick={() => { setJourney(j); setOpenStage(null) }}>
                    <span className="tab-ico" dangerouslySetInnerHTML={{ __html: IC_MID[j] }} />
                    {JOURNEY_LABELS[j]}
                  </button>
                ))}
              </div>
              <p className="fn-hint">Toca una etapa para ver dónde se pierde la venta.</p>
              <div className="funnel" id="funnel" role="group" aria-label="Etapas del recorrido">
                {stages.map((s, i) => {
                  const isOpen = openStage === i
                  const mine = Boolean(marked[journey]?.[s.k])
                  return (
                    <Fragment key={s.k}>
                      <button
                        className="stage"
                        style={{ '--i': i }}
                        data-i={i}
                        data-stage={s.k}
                        data-mine={mine ? '1' : '0'}
                        data-open={isOpen ? '1' : undefined}
                        data-view={isOpen ? view : undefined}
                        aria-expanded={isOpen}
                        aria-label={`Etapa ${i + 1} de 6: ${s.t}`}
                        onClick={() => toggleStage(i)}
                      >
                        <span className="sh"><span className="n">{i + 1}</span>{s.t}
                          <span className="plus" aria-hidden="true">{isOpen ? '−' : mine ? <i className="pdot" /> : '+'}</span>
                        </span>
                        <span className="drop" />
                      </button>
                      {isOpen && (
                        <div className="panel on">
                          <div className="panel-in">
                            <div className="panel-c" data-v={view}>
                              <p className="pq">{s.q}</p>
                              <div className="tabs2" role="tablist" aria-label="Qué ocurre en esta etapa">
                                <button className="tab2" data-v="lose" role="tab" aria-selected={view === 'lose'} onClick={() => setView('lose')}><span className="ck" aria-hidden="true">✕</span>Así se pierde</button>
                                <button className="tab2" data-v="win" role="tab" aria-selected={view === 'win'} onClick={() => setView('win')}><span className="ck" aria-hidden="true">✓</span>Así avanza</button>
                              </div>
                              <div className="jrny" data-v={view} role="tabpanel">
                                {s[view].map((t, j) => (
                                  <div className="node" key={j}>
                                    <span className="ic" dangerouslySetInnerHTML={{ __html: (j === 1 ? IC_MID[journey] : IC_P) + (j === 2 ? `<span class="bdg">${view === 'lose' ? '✕' : '✓'}</span>` : '') }} />
                                    <span className="tx">{t}</span>
                                  </div>
                                ))}
                              </div>
                              <p className="rev" role="note"><span><b>Qué revisamos:</b> {s.r}</span></p>
                              <div className="panel-act">
                                <label className="mine"><input type="checkbox" checked={mine} onChange={(e) => markStage(s.k, s.t, e.target.checked)} /><span>Esta se parece a mi caso</span></label>
                                <button className="scta" onClick={() => { markStage(s.k, s.t, true); openBook('fuga') }}>{s.c} →</button>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </Fragment>
                  )
                })}
              </div>
            </div>
          </div>
        </section>

        <section className="sec">
          <div className="v4-wrap">
            <div className="sec-head">
              <span className="kick">Casos</span>
              <h2>Esto pasa cuando se arreglan <span className="mark">las fugas</span></h2>
            </div>
            <div className="rail" ref={caseRailRef} onScroll={onCaseScroll}>
              {CASES.map((c, i) => (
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
                        />
                      ) : (
                        <span className="cs-wordmark">{c.wordmark}</span>
                      )}
                    </div>
                    <p className="cs-tag">Fuga en <span className="cs-stage">{c.tag.replace("Fuga en ", "")}</span></p>
                  </header>
                  <div className="cs-num">{c.num}</div>
                  <p className="cs-lbl">{c.lbl}</p>
                  <p className="cs-txt">{c.txt}</p>
                  <span className="cs-per">{c.per}</span>
                </article>
              ))}
            </div>
            <div className="dots">
              {CASES.map((_, i) => (
                <button key={i} className="dot" aria-current={caseDot === i} aria-label={`Caso ${i + 1}`} onClick={() => caseRailRef.current?.children[i]?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })} />
              ))}
            </div>
            <p className="foot-note">Resultados de corregir fugas. El prediagnóstico dice cuál te toca a ti. <a href="https://manya.pe/presentacion" target="_blank" rel="noopener">Ver más casos →</a></p>
          </div>
        </section>
      </div>

      <div className="bar">
        <button className="v4-btn v4-btn-pri v4-btn-full" data-cta="sticky" data-open-book onClick={() => openBook('sticky')}>
          {leaks.length ? `Revisar ${leaks.length === 1 ? 'mi fuga' : 'mis ' + leaks.length + ' fugas'} · gratis` : 'Agendar prediagnóstico gratis'}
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
                <h3 id="bk-t" ref={sheetTitleRef} tabIndex={-1}>Cuéntanos de tu negocio</h3>
                <div className="f-hint"><b>{leaks.length ? 'Llegas con tu mapa:' : 'Sin costo.'}</b> {leaks.length ? leaks.map((s) => s.t).join(' · ') : 'No es una llamada de ventas: sales con tu orden de ataque, contrates o no.'}</div>
                <form id="leadForm" noValidate onSubmit={submitLead}>
                  <div className={`fld${errors.nombre ? ' bad' : ''}`} data-field="nombre">
                    <label htmlFor="nombre">Tu nombre</label>
                    <input id="nombre" name="nombre" autoComplete="name" placeholder="Nombre y apellido" value={form.nombre} onChange={(e) => setField('nombre', e.target.value)} />
                    {errors.nombre && <p className="msg">{errors.nombre}</p>}
                  </div>
                  <div className="two">
                    <div className={`fld${errors.empresa ? ' bad' : ''}`} data-field="empresa">
                      <label htmlFor="empresa">Empresa</label>
                      <input id="empresa" name="empresa" autoComplete="organization" placeholder="Nombre" value={form.empresa} onChange={(e) => setField('empresa', e.target.value)} />
                      {errors.empresa && <p className="msg">{errors.empresa}</p>}
                    </div>
                    <div className={`fld${errors.ruc ? ' bad' : ''}`} data-field="ruc">
                      <label htmlFor="ruc">RUC</label>
                      <input id="ruc" name="ruc" inputMode="numeric" maxLength={11} placeholder="20123456789" value={form.ruc} onChange={(e) => setField('ruc', e.target.value)} onBlur={() => { const v = form.ruc.replace(/\D/g, ''); if (v && !rucOk(v)) setErrors((prev) => ({ ...prev, ruc: 'Revisa tu RUC: debe tener 11 dígitos y ser válido' })) }} />
                      {errors.ruc && <p className="msg">{errors.ruc}</p>}
                    </div>
                  </div>
                  <div className={`fld${errors.telefono ? ' bad' : ''}`} data-field="telefono">
                    <label htmlFor="telefono">WhatsApp</label>
                    <div className="tel">
                      <CountryPicker value={form.cc} countryCode={form.ccCountry} onChange={(c) => { setField('cc', c.dial); setField('ccCountry', c.code) }} />
                      <input id="telefono" name="telefono" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="999 000 000" value={form.telefono} onChange={(e) => setField('telefono', e.target.value)} />
                    </div>
                    {errors.telefono && <p className="msg">{errors.telefono}</p>}
                  </div>
                  <div className={`fld${errors.correo ? ' bad' : ''}`} data-field="correo">
                    <label htmlFor="correo">Correo</label>
                    <input id="correo" name="correo" type="email" autoComplete="email" placeholder="nombre@empresa.com" value={form.correo} onChange={(e) => setField('correo', e.target.value)} />
                    {errors.correo && <p className="msg">{errors.correo}</p>}
                  </div>
                  <div className={`fld${errors.inversion ? ' bad' : ''}`} data-field="inversion">
                    <label htmlFor="inversion">Inversión mensual en pauta</label>
                    <select id="inversion" name="inversion" value={form.inversion} onChange={(e) => setField('inversion', e.target.value)}>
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
                    <span>Acepto que Manya me contacte por esta solicitud. <a href="https://manya.pe/terminos-y-condiciones/" target="_blank" rel="noopener">Privacidad</a>{errors.consent && <span className="msg">{errors.consent}</span>}</span>
                  </label>
                  <button id="submitBtn" className="v4-btn v4-btn-pri v4-btn-full" type="submit" disabled={submitting}>Continuar</button>
                </form>
              </div>
            )}

            {step === 'x' && (
              <div data-step="x">
                <h3 tabIndex={-1}>Todavía no es tu momento</h3>
                <p className="sh-sub">El Mapa de Fugas mide un recorrido que ya está en marcha. Sin pauta corriendo no hay fugas que medir, y te cobraríamos por algo que no te va a servir. Cuando tengas campañas activas, vuelve y lo vemos.</p>
                <div className="sheet-act"><a className="v4-btn v4-btn-gh" href="https://manya.pe" target="_blank" rel="noopener">Ver qué más hace Manya</a></div>
                <button className="linkbtn" onClick={() => setStep(1)}>← Corregir mi respuesta</button>
              </div>
            )}

            {step === 2 && (
              <div data-step="2">
                <div className="prog"><i className="on" /><i className="on" /><em>2/2</em></div>
                <h3 tabIndex={-1} ref={sheetTitleRef}>Elige cómo y cuándo nos vemos</h3>
                <div className="modes">
                  <button className="mode" data-m="presencial" aria-pressed={modality === 'presencial'} onClick={() => setModality('presencial')}>
                    <em>Recomendado</em><span className="rd" /><b>Presencial</b><span className="d">En Barranco</span>
                  </button>
                  <button className="mode" data-m="virtual" aria-pressed={modality === 'virtual'} onClick={() => setModality('virtual')}>
                    <span className="rd" /><b>Virtual</b><span className="d">Por Meet</span>
                  </button>
                </div>
                <div className="nudge on">
                  <b>¿Nos conocemos en Barranco?</b>
                  <p>En persona podemos dibujar juntos el recorrido de una venta que se enfrió. Así conoces al equipo y ves cómo trabaja con un caso tuyo.</p>
                </div>
                {modality === 'presencial' && (
                  <div className="place">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" style={{ flex: 'none' }}><path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11z" stroke="#2396FE" strokeWidth="2" strokeLinejoin="round" /><circle cx="12" cy="10" r="2.6" stroke="#2396FE" strokeWidth="2" /></svg>
                    <div><b>Av. Almirante Miguel Grau 629, Of. 406</b><br />Barranco, Lima<br /><a href={MAPS_URL} target="_blank" rel="noopener">Ver en Google Maps →</a></div>
                  </div>
                )}
                <div id="sched">
                  {slotsState === 'loading' && <p className="sh-sub">Cargando horarios…</p>}
                  {slotsState === 'error' && <p className="sh-sub">No pudimos cargar los horarios. <button className="linkbtn blue" onClick={loadSlots}>Reintentar</button></p>}
                  {slotsState === 'empty' && <p className="sh-sub">No hay horarios disponibles por ahora. Escríbenos por WhatsApp.</p>}
                  {slotsState === 'ready' && (
                    <>
                      <span className="slbl">Elige un día</span>
                      <DayRail>
                        {shownDays.map((d) => (
                          <button key={d.date} className="pill" data-day={d.date} aria-pressed={selectedDate === d.date} onClick={() => { setSelectedDate(d.date); setSelectedSlot(null); setSlotError(false) }}>
                            {formatDay(d.date)}
                          </button>
                        ))}
                      </DayRail>
                      <span className="slbl">Elige una hora · Lima</span>
                      <div className="pills">
                        {(selectedDay?.slots || []).map((s) => (
                          <button key={s.start} className="pill" data-time={s.time} aria-pressed={selectedSlot?.start === s.start} onClick={() => { setSelectedSlot(s); setSlotError(false); trackEvent('slot_selected', { date: selectedDate, time: s.time || '' }) }}>
                            {s.time}
                          </button>
                        ))}
                      </div>
                      {slotError && <p className="err on">Elige un día y una hora.</p>}
                    </>
                  )}
                </div>
                {bookError && <p className="err on">{bookError}</p>}
                <button className="v4-btn v4-btn-pri v4-btn-full" onClick={confirmBook} disabled={booking}>
                  {booking ? 'Agendando…' : modality === 'presencial' ? 'Confirmar reunión presencial' : 'Confirmar reunión por Meet'}
                </button>
                <button className="linkbtn" onClick={() => setStep(1)}>← Volver</button>
              </div>
            )}

            {step === 3 && (
              <div data-step="3" className="ctr">
                <div className="ok-ic"><svg width="28" height="28" viewBox="0 0 24 24" fill="none"><path d="M5 12.5l4.2 4.2L19 7" stroke="#2396FE" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg></div>
                <h3 id="done-t" tabIndex={-1} ref={sheetTitleRef}>{confirmation?.modality === 'presencial' ? 'Listo, te esperamos' : 'Listo, nos vemos'}</h3>
                <p className="sh-sub">Te confirmamos por WhatsApp.</p>
                <div className="recap">
                  <div><b>{confirmation?.modality === 'presencial' ? 'Presencial en Barranco' : 'Virtual por Meet'}</b></div>
                  <div>{formatDay(confirmation?.date)} · {confirmation?.time} h</div>
                  {confirmation?.modality === 'presencial' && <div style={{ color: 'var(--cadet-600)' }}>{OFFICE_ADDRESS}</div>}
                  {confirmation?.modality === 'virtual' && confirmation?.meet_link && <div><a href={confirmation.meet_link} target="_blank" rel="noopener">Abrir el link de Meet</a></div>}
                  {leaks.length > 0 && <div style={{ color: 'var(--cadet-600)' }}>Fugas: {leaks.map((s) => s.t).join(' · ')}</div>}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
