'use client'
import { useEffect, useRef, useState } from 'react'
import LeadForm from './LeadForm'
import ProcessStory from './ProcessStory'
import { playHeroEntrance } from './heroEntrance'
import { tf, withDefaults } from '@/components/tina-copy'
import defaults from '@/content/trazabilidad-comercial.json'
import './trazabilidad.css'
import './trazabilidad-sections.css'
import './trazabilidad-effects.css'

// Conversion is intentionally not wired yet: the SERVICES entry, the Make lead/booking types and the
// tc_* dataLayer prefix need explicit approval. Until then the form validates locally and never sends
// data (no fetch, no events). Flip this constant only after those approvals.
const FORM_ENABLED = false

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

export default function TrazabilidadComercial({ copy }) {
  const heroCopy = copy?.hero
  const hero = withDefaults(heroCopy, defaults.hero)
  const formCardCopy = copy?.formCard
  const formCard = withDefaults(formCardCopy, defaults.formCard)
  const deliverablesCopy = copy?.deliverables
  const deliverables = withDefaults(deliverablesCopy, defaults.deliverables)
  const deliverableItems = (deliverables.items || defaults.deliverables.items).map((item, i) => withDefaults(item, defaults.deliverables.items[i] || {}))
  const processCopy = copy?.process
  const process = withDefaults(processCopy, defaults.process)
  const processItems = (process.items || defaults.process.items).map((item, i) => withDefaults(item, defaults.process.items[i] || {}))
  const finalCopy = copy?.finalCta
  const finalCta = withDefaults(finalCopy, defaults.finalCta)
  const sheetCopy = copy?.sheet
  const sheet = withDefaults(sheetCopy, defaults.sheet)

  const [form, setForm] = useState({ nombre: '', empresa: '', cc: '+51', ccCountry: 'PE', telefono: '', correo: '', cargo: '', necesidad: '', consent: false, bitacora: false, sitio: '' })
  const [errors, setErrors] = useState({})
  const [notice, setNotice] = useState('')
  const cardRef = useRef(null)

  // The hero h1 enters line by line, once (heroEntrance.js; the rest of the hero enters by CSS)
  useEffect(() => playHeroEntrance(document.querySelector('.tc-page .tc-hero h1')), [])

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => { if (!prev[key]) return prev; const n = { ...prev }; delete n[key]; return n })
    setNotice('')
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

  function submitLead(e) {
    e.preventDefault()
    if (!validateStep1()) return
    if (!FORM_ENABLED) {
      // Never submits while conversion is pending: real leads reach Make, Supabase and Google Calendar.
      setNotice(sheet.formPending)
      return
    }
    // TODO(conversion): after approval, POST /api/agenda/lead (service: 'trazabilidad-comercial') and
    // open the booking sheet (modality + slots + confirmation), following Desarrollo Web's flow.
  }

  // Hero CTA: the form already sits in the hero card, so take the visitor straight to it
  function goToForm() {
    const input = document.getElementById('tch-nombre')
    if (!input) return
    const smooth = window.matchMedia('(prefers-reduced-motion: no-preference)').matches
    cardRef.current?.scrollIntoView({ block: 'center', behavior: smooth ? 'smooth' : 'auto' })
    input.focus({ preventScroll: true })
  }

  return (
    <div className="tc-page">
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
            </div>

            <div className="tc-form-card" id="contacto" ref={cardRef} aria-labelledby="tch-title">
              <h2 className="tc-form-title" id="tch-title"><span className="tc-type" data-tina-field={tf(formCardCopy, 'title')}>{formCard.title}</span></h2>
              <p className="tc-form-lead" data-tina-field={tf(formCardCopy, 'lead')}>{formCard.lead}</p>
              <LeadForm
                idPrefix="tch"
                form={form}
                errors={errors}
                setField={setField}
                onSubmit={submitLead}
                submitting={false}
                formError=""
                notice={notice}
                sheet={sheet}
                sheetCopy={sheetCopy}
              />
            </div>
          </div>
        </section>
      </div>

      <section className="tc-light tc-deliverables" id="que-incluye">
        <div className="v4-wrap">
          <div className="tc-head">
            <span className="kick" data-tina-field={tf(deliverablesCopy, 'kicker')}>{deliverables.kicker}</span>
            <h2 className="tc-h2" data-tina-field={tf(deliverablesCopy, 'titleLead')}>{deliverables.titleLead} <span className="mark" data-tina-field={tf(deliverablesCopy, 'titleAccent')}>{deliverables.titleAccent}</span></h2>
            <p className="tc-lead" data-tina-field={tf(deliverablesCopy, 'lead')}>{deliverables.lead}</p>
          </div>
          <div className="tc-deliverables-grid">
            {deliverableItems.map((item, i) => {
              const itemCopy = deliverablesCopy?.items?.[i]
              return (
                <article className="tc-deliverable" key={i}>
                  <span className="tc-deliverable-ic" data-tina-field={tf(itemCopy, 'icon')}><DeliverableIcon name={item.icon} /></span>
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

      <ProcessStory copy={process} tina={processCopy} items={processItems} itemsCopy={processCopy?.items} />

      {/* TODO: real case from Manya — add the cases section only with approved real cases (figures, clients and logos must be real). */}
      {/* TODO: real case from Manya — add testimonials only with a real approved quote, name, role and photo. */}

      <section className="tc-final">
        <div className="v4-wrap tc-final-inner">
          <div className="tc-final-copy">
            <h2 className="tc-h2" data-tina-field={tf(finalCopy, 'titleLead')}>{finalCta.titleLead} <span className="mark" data-tina-field={tf(finalCopy, 'titleAccent')}>{finalCta.titleAccent}</span></h2>
            <p className="tc-lead" data-tina-field={tf(finalCopy, 'body')}>{finalCta.body}</p>
            <button className="v4-btn v4-btn-pri" data-tina-field={tf(finalCopy, 'button')} onClick={goToForm}>{finalCta.button}</button>
          </div>
        </div>
      </section>
    </div>
  )
}
