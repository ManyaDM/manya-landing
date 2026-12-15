'use client'
import { useEffect, useRef, useState } from 'react'
import { COUNTRIES } from '../mapa-de-fugas/countries'
import { CARGO_OPTIONS } from '@/lib/agenda/validation'
import { TC_NECESIDAD_OPTIONS } from './options'
import { tf } from '@/components/tina-copy'

// Step 1 of the traceability booking flow, shared by the hero card and (later) the agenda sheet.
// Same field layout as Desarrollo Web: name, company email, WhatsApp, company, role, what to order,
// terms and newsletter. `idPrefix` keeps element ids unique when both copies are mounted.

function CountryPicker({ idPrefix, value, countryCode, onChange }) {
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
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => { setOpen(false); btnRef.current?.focus() }
  const choose = (country) => { onChange(country); close() }

  function onButtonKey(e) {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); setOpen(true) }
  }
  function onListKey(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(COUNTRIES.length - 1, i + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(COUNTRIES[active]) }
    else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); close() }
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
            id={`${idPrefix}-cc-listbox`}
            role="listbox"
            aria-label="Países"
            tabIndex={-1}
            ref={listRef}
            aria-activedescendant={`${idPrefix}-cc-opt-${COUNTRIES[active].code}`}
            onKeyDown={onListKey}
          >
            {COUNTRIES.map((c, i) => (
              <li key={c.code} id={`${idPrefix}-cc-opt-${c.code}`} role="option" aria-selected={c.code === selected.code} className={i === active ? 'is-active' : undefined} onMouseEnter={() => setActive(i)} onClick={() => choose(c)}>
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

export default function LeadForm({ idPrefix, form, errors, setField, onSubmit, submitting, formError, notice, sheet, sheetCopy, onFirstFocus }) {
  const id = (name) => `${idPrefix}-${name}`
  const select = (name, label, placeholder, options) => (
    <div className={`fld${errors[name] ? ' bad' : ''}`} data-field={name}>
      <label htmlFor={id(name)} data-tina-field={tf(sheetCopy, `${name}Label`)}>{label}</label>
      <select id={id(name)} name={name} value={form[name]} className={form[name] ? undefined : 'is-placeholder'} onChange={(e) => setField(name, e.target.value)}>
        <option value="">{placeholder}</option>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
      {errors[name] && <p className="msg">{errors[name]}</p>}
    </div>
  )
  return (
    <form id={id('leadForm')} noValidate onSubmit={onSubmit} onFocus={onFirstFocus}>
      <div className="two">
        <div className={`fld${errors.nombre ? ' bad' : ''}`} data-field="nombre">
          <label htmlFor={id('nombre')} data-tina-field={tf(sheetCopy, 'nameLabel')}>{sheet.nameLabel}</label>
          <input id={id('nombre')} name="nombre" autoComplete="name" placeholder={sheet.namePlaceholder} value={form.nombre} onChange={(e) => setField('nombre', e.target.value)} />
          {errors.nombre && <p className="msg">{errors.nombre}</p>}
        </div>
        <div className={`fld${errors.correo ? ' bad' : ''}`} data-field="correo">
          <label htmlFor={id('correo')} data-tina-field={tf(sheetCopy, 'emailLabel')}>{sheet.emailLabel}</label>
          <input id={id('correo')} name="correo" type="email" autoComplete="email" placeholder={sheet.emailPlaceholder} value={form.correo} onChange={(e) => setField('correo', e.target.value)} />
          {errors.correo && <p className="msg">{errors.correo}</p>}
        </div>
      </div>
      <div className="two">
        <div className={`fld${errors.telefono ? ' bad' : ''}`} data-field="telefono">
          <label htmlFor={id('telefono')} data-tina-field={tf(sheetCopy, 'phoneLabel')}>{sheet.phoneLabel}</label>
          <div className="tel">
            <CountryPicker idPrefix={idPrefix} value={form.cc} countryCode={form.ccCountry} onChange={(c) => { setField('cc', c.dial); setField('ccCountry', c.code) }} />
            <input id={id('telefono')} name="telefono" type="tel" inputMode="tel" autoComplete="tel-national" placeholder={sheet.phonePlaceholder} value={form.telefono} onChange={(e) => setField('telefono', e.target.value)} />
          </div>
          {errors.telefono && <p className="msg">{errors.telefono}</p>}
        </div>
        <div className={`fld${errors.empresa ? ' bad' : ''}`} data-field="empresa">
          <label htmlFor={id('empresa')} data-tina-field={tf(sheetCopy, 'companyLabel')}>{sheet.companyLabel}</label>
          <input id={id('empresa')} name="empresa" autoComplete="organization" placeholder={sheet.companyPlaceholder} value={form.empresa} onChange={(e) => setField('empresa', e.target.value)} />
          {errors.empresa && <p className="msg">{errors.empresa}</p>}
        </div>
      </div>
      <div className="two">
        {select('cargo', sheet.cargoLabel, sheet.selectPlaceholder, CARGO_OPTIONS)}
        {select('necesidad', sheet.necesidadLabel, sheet.selectPlaceholder, TC_NECESIDAD_OPTIONS)}
      </div>
      <input id={id('sitio')} name="sitio" value={form.sitio} onChange={(e) => setField('sitio', e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hp" />
      <label className={`cons${errors.consent ? ' bad' : ''}`}>
        <input type="checkbox" id={id('consent')} checked={form.consent} onChange={(e) => setField('consent', e.target.checked)} />
        <span data-tina-field={tf(sheetCopy, 'consentBefore')}>{String(sheet.consentBefore).trimEnd()} <a href="https://manya.pe/terminos-y-condiciones/" target="_blank" rel="noopener" data-tina-field={tf(sheetCopy, 'consentLink')}>{sheet.consentLink}</a></span>
        {errors.consent && <span className="msg">{errors.consent}</span>}
      </label>
      <label className="cons">
        <input type="checkbox" id={id('bitacora')} checked={form.bitacora} onChange={(e) => setField('bitacora', e.target.checked)} />
        <span data-tina-field={tf(sheetCopy, 'bitacoraBefore')}>{String(sheet.bitacoraBefore).trimEnd()} <a href="https://manya.pe/politica-de-consentimiento-bitacora-manya/" target="_blank" rel="noopener" data-tina-field={tf(sheetCopy, 'bitacoraLink')}>{sheet.bitacoraLink}</a></span>
      </label>
      {formError && <p className="err on" role="alert">{formError}</p>}
      {notice && <p className="tc-note" role="status">{notice}</p>}
      <button id={id('submitBtn')} className="v4-btn v4-btn-submit v4-btn-full v4-btn-step1" type="submit" disabled={submitting} aria-busy={submitting}>
        <span data-tina-field={tf(sheetCopy, submitting ? 'submitting' : 'submitStep1')}>{submitting ? sheet.submitting : sheet.submitStep1}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </form>
  )
}
