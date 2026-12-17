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
import { PORTFOLIO } from './portfolio'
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
  const [form, setForm] = useState({ nombre: '', empresa: '', cc: '+51', ccCountry: 'PE', telefono: '', correo: '', cargo: '', necesidad: '', consent: false, bitacora: false, sitio: '' })
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [lead, setLead] = useState(null)
  const [caseDot, setCaseDot] = useState(0)
  // Rail on phones: lazy images beyond the edge only start loading once swiped into view, so the
  // next two cards are requested ahead of the one being looked at.
  const [pfLoadUpTo, setPfLoadUpTo] = useState(2)
  const [leadId] = useState(() => newId())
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
    // The portfolio is observed as one block: on phones it is a sideways rail, and cards beyond the
    // edge never count as visible, so they would only fade in once already swiped into view.
    const els = document.querySelectorAll('.dw-page .dw-build-card, .dw-page .dw-build-item, .dw-page .dw-buyer-card, .dw-page .pf-grid')
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        const t = entry.target
        if (t.classList.contains('pf-grid')) t.querySelectorAll('.pf-card').forEach((card) => card.classList.add('in'))
        else t.classList.add('in')
        io.unobserve(t)
      })
    }, { threshold: 0.18 })
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    // Lock the root, not body: html carries scrollbar-gutter: stable, so the page keeps its width
    document.documentElement.style.overflow = sheetOpen ? 'hidden' : ''
    if (sheetOpen) setTimeout(() => sheetTitleRef.current?.focus(), 60)
    return () => { document.documentElement.style.overflow = '' }
  }, [sheetOpen, step])

  useEffect(() => {
    if (!sheetOpen) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setSheetOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [sheetOpen])

  function openBook(location) {
    trackEvent('cta_click', { location })
    trackEvent('form_step', { step: 1 })
    setSheetOpen(true)
    setStep(1)
    setErrors({})
    setFormError('')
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
    setLead(payload)
    const leadEventId = eventIds(leadId, 'desarrollo-web').lead
    hashedUserData(payload)
      .then((ud) => trackEvent('form_qualified', { level: 'precalificado', event_id: leadEventId, user_data: ud }))
      .catch(() => trackEvent('form_qualified', { level: 'precalificado', event_id: leadEventId }))
    // No slot picker: like manya.pe/desarrollo-web, the team writes on WhatsApp to set up the call
    trackEvent('form_step', { step: 2 })
    setStep(2)
    setSheetOpen(true)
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

  const firstName = (lead?.nombre || form.nombre || '').trim().split(/\s+/)[0] || ''
  const firstNameCap = firstName ? firstName.charAt(0).toUpperCase() + firstName.slice(1) : ''
  const doneTitle = firstNameCap ? `¡Listo, ${firstNameCap}! Recibimos tus datos.` : '¡Listo! Recibimos tus datos.'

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

      <section className="dw-dark dw-cases" id="casos">
        <div className="v4-wrap">
          <div className="dw-head">
            <span className="kick" data-tina-field={tf(casesCopy, 'kicker')}>{casesSection.kicker}</span>
            <h2 className="dw-h2" data-tina-field={tf(casesCopy, 'titleLead')}>{casesSection.titleLead} <span className="mark" data-tina-field={tf(casesCopy, 'titleAccent')}>{casesSection.titleAccent}</span></h2>
            <p className="dw-lead" data-tina-field={tf(casesCopy, 'lead')}>{casesSection.lead}</p>
          </div>
          <ul className="pf-grid" ref={caseRailRef} onScroll={(e) => { const i = centredCard(e.currentTarget); setCaseDot(i); setPfLoadUpTo((n) => Math.max(n, i + 2)) }}>
            {PORTFOLIO.map((site, i) => (
              <li className="pf-card" key={site.id} style={{ '--i': i }}>
                <a className="pf-link" href={site.url} target="_blank" rel="noopener" aria-label={`${site.name} (abre el sitio en otra pestaña)`}>
                  <span className="pf-shot">
                    <Image src={site.shot} alt="" width={1440} height={900} loading={i <= pfLoadUpTo ? 'eager' : 'lazy'} sizes="(min-width: 1200px) 330px, (min-width: 640px) 45vw, 84vw" />
                  </span>
                  <span className="pf-meta">
                    <span className="pf-name">
                      <Image className="pf-icon" src={site.icon} alt="" width={40} height={40} />
                      <span>{site.name}</span>
                    </span>
                    <svg className="pf-ext" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h6v6" /><path d="M10 14 21 3" /><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /></svg>
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <div className="dots pf-dots">
            {PORTFOLIO.map((site, i) => (
              <button key={site.id} className="dot" aria-current={caseDot === i} aria-label={`Ver ${site.name}`} onClick={() => caseRailRef.current?.children[i]?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })} />
            ))}
          </div>
          <p className="foot-note" data-tina-field={tf(casesCopy, 'footNote')}>{casesSection.footNote} <a href="https://manya.pe/presentacion" target="_blank" rel="noopener" data-tina-field={tf(casesCopy, 'footLink')}>{casesSection.footLink}</a></p>
          <div className="dw-case-cta">
            <button className="v4-btn v4-btn-pri" data-tina-field={tf(finalCopy, 'button')} onClick={() => openBook('cases')}>{finalCta.button}</button>
          </div>
        </div>
      </section>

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
              <div data-step="2" className="done-step">
                <div className="done-ic" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none"><path d="M5 12.5l4.2 4.2L19 7" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </div>
                <h3 id="dw-bk-t" tabIndex={-1} ref={sheetTitleRef}>{doneTitle}</h3>
                <p className="done-close" data-tina-field={tf(sheetCopy, 'doneClose')}>{sheet.doneClose}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
